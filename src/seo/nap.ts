import { fold } from "../core/format.ts"
import { phoneDigits } from "../core/signals.ts"
import type { Lang } from "../core/types.ts"
import type { PageFacts } from "./page.ts"
import { DAYS } from "./profile.ts"
import type { BusinessAddress, BusinessHours, BusinessProfile } from "./profile.ts"

export type NapField = "name" | "phone" | "address" | "email" | "hours"
export type NapWhere = "page" | "jsonld"
export type NapStatus = "match" | "mismatch" | "missing"
export type NapItem = { field: NapField; where: NapWhere; status: NapStatus; expected: string; found: string | null }
export type NapReport = { url: string; reference: "config" | "jsonld" | "none"; items: NapItem[]; consistent: boolean; jsonld: boolean }

const LEGAL = /\b(sp\.? ?z ?o\.? ?o\.?|s\.? ?a\.?|sp\.? ?k\.?|s\.? ?c\.?|sp\.? ?j\.?|ltd\.?|llc|inc\.?|gmbh|co\.?|limited|plc)\s*$/
const clean = (value: string) => fold(value).replace(/[^a-z0-9@.+]+/g, " ").trim()
const nameKey = (value: string) => clean(fold(value).replace(LEGAL, ""))
const phoneCore = (raw: string) => {
  const digits = (phoneDigits(raw) ?? raw).replace(/\D/g, "")
  return digits.length > 9 ? digits.slice(-9) : digits
}
const STREET_PREFIX = /\b(ul|ulica|al|aleja|aleje|os|osiedle|pl|plac|street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd|strasse|str)\b\.?/g
const streetTokens = (street: string) => (fold(street).replace(STREET_PREFIX, " ").match(/[a-z0-9]+/g) ?? []).filter((t) => t.length >= 3 || /\d/.test(t))
const squash = (value: string) => fold(value).replace(/[^a-z0-9]+/g, "")

function addressLine(a: Partial<BusinessAddress>): string {
  return [a.street, [a.postalCode, a.city].filter(Boolean).join(" "), a.country].filter(Boolean).join(", ")
}

function hoursLine(hours: BusinessHours): string {
  return DAYS.filter((d) => hours[d]).map((d) => `${d} ${hours[d]!.length ? hours[d]!.join(",") : "closed"}`).join("; ")
}

function sameHours(a: BusinessHours, b: BusinessHours): boolean {
  return DAYS.every((d) => [...(a[d] ?? [])].sort().join() === [...(b[d] ?? [])].sort().join())
}

function addressOnPage(a: Partial<BusinessAddress>, text: string): "full" | "partial" | "none" {
  const flat = squash(text)
  const folded = ` ${clean(text)} `
  const postal = a.postalCode ? flat.includes(squash(a.postalCode)) : false
  const tokens = a.street ? streetTokens(a.street) : []
  const street = tokens.length > 0 && tokens.every((t) => folded.includes(` ${t} `) || folded.includes(` ${t}`))
  if ((postal || !a.postalCode) && (street || !a.street)) return postal || street ? "full" : "none"
  return postal || street ? "partial" : "none"
}

function addressesEqual(a: Partial<BusinessAddress>, b: Partial<BusinessAddress>): boolean {
  if (a.postalCode && b.postalCode && squash(a.postalCode) !== squash(b.postalCode)) return false
  if (a.city && b.city && squash(a.city) !== squash(b.city)) return false
  if (a.street && b.street) {
    const x = streetTokens(a.street).join(" ")
    const y = streetTokens(b.street).join(" ")
    if (x !== y && !x.includes(y) && !y.includes(x)) return false
  }
  return !!(a.street || a.postalCode) && !!(b.street || b.postalCode)
}

type Reference = { name?: string; phone?: string; email?: string; address?: Partial<BusinessAddress>; hours?: BusinessHours }

export function checkNap(facts: PageFacts, profile?: BusinessProfile | null): NapReport {
  const ld = facts.ld
  const reference: NapReport["reference"] = profile ? "config" : ld ? "jsonld" : "none"
  const ref: Reference = profile
    ? { name: profile.name, phone: profile.phone, email: profile.email, address: profile.address, hours: profile.hours }
    : ld
      ? { name: ld.name ?? undefined, phone: ld.telephone ?? undefined, email: ld.email ?? undefined, address: ld.address ?? undefined }
      : {}
  const items: NapItem[] = []
  const add = (field: NapField, where: NapWhere, status: NapStatus, expected: string, found: string | null) => items.push({ field, where, status, expected, found })
  const pageText = `${facts.title ?? ""} ${facts.text}`

  if (ref.name) {
    const key = nameKey(ref.name)
    add("name", "page", ` ${clean(pageText)} `.includes(` ${key} `) || clean(pageText).includes(key) ? "match" : "missing", ref.name, null)
    if (profile) {
      if (!ld?.name) add("name", "jsonld", "missing", ref.name, null)
      else {
        const found = nameKey(ld.name)
        add("name", "jsonld", found === key || found.includes(key) || key.includes(found) ? "match" : "mismatch", ref.name, ld.name)
      }
    }
  }

  if (ref.phone) {
    const core = phoneCore(ref.phone)
    const onPage = [...facts.telLinks, ...facts.phones]
    const hit = onPage.find((p) => phoneCore(p) === core)
    add("phone", "page", hit ? "match" : onPage.length ? "mismatch" : "missing", ref.phone, hit ?? onPage[0] ?? null)
    if (profile) {
      if (!ld?.telephone) add("phone", "jsonld", "missing", ref.phone, null)
      else add("phone", "jsonld", phoneCore(ld.telephone) === core ? "match" : "mismatch", ref.phone, ld.telephone)
    }
  }

  if (ref.address && (ref.address.street || ref.address.postalCode)) {
    const expected = addressLine(ref.address)
    const onPage = addressOnPage(ref.address, pageText)
    add("address", "page", onPage === "full" ? "match" : onPage === "partial" || facts.address ? "mismatch" : "missing", expected, onPage === "full" ? null : facts.address)
    if (profile) {
      if (!ld?.address) add("address", "jsonld", "missing", expected, null)
      else add("address", "jsonld", addressesEqual(ref.address, ld.address) ? "match" : "mismatch", expected, addressLine(ld.address))
    }
  }

  if (ref.email) {
    const email = ref.email.toLowerCase()
    const found = facts.emails.map((e) => e.toLowerCase())
    add("email", "page", found.includes(email) ? "match" : found.length ? "mismatch" : "missing", ref.email, found.includes(email) ? null : found[0] ?? null)
    if (profile && ld?.email) add("email", "jsonld", ld.email.toLowerCase() === email ? "match" : "mismatch", ref.email, ld.email)
  }

  if (profile?.hours && Object.keys(profile.hours).length && ld) {
    if (!ld.hours) add("hours", "jsonld", "missing", hoursLine(profile.hours), null)
    else add("hours", "jsonld", sameHours(profile.hours, ld.hours) ? "match" : "mismatch", hoursLine(profile.hours), hoursLine(ld.hours))
  }

  return { url: facts.url, reference, items, consistent: items.every((i) => i.status === "match"), jsonld: !!ld }
}

const TEXT = {
  en: {
    title: "NAP consistency",
    reference: { config: "Compared with the business profile in awning.config.json.", jsonld: "No business profile given, so the page is compared with its own schema.org data.", none: "No business profile and no schema.org business data, so there is nothing to compare with. Run awning init to create awning.config.json." },
    field: { name: "Name", phone: "Phone", address: "Address", email: "Email", hours: "Opening hours" },
    where: { page: "visible page", jsonld: "schema.org data" },
    status: { match: "matches", mismatch: "differs", missing: "missing" },
    expected: "expected",
    found: "found",
    ok: "Name, address and phone are consistent.",
    bad: "Fix the differences: Google trusts a business more when its name, address and phone are written the same way everywhere, including the Google Business Profile and directories.",
    noLd: "The page has no schema.org business data. Generate it with awning seo schema.",
  },
  pl: {
    title: "Spójność NAP (nazwa, adres, telefon)",
    reference: { config: "Porównanie z profilem firmy z awning.config.json.", jsonld: "Brak profilu firmy, więc strona jest porównana z własnymi danymi schema.org.", none: "Brak profilu firmy i danych schema.org, więc nie ma z czym porównać. Uruchom awning init, żeby utworzyć awning.config.json." },
    field: { name: "Nazwa", phone: "Telefon", address: "Adres", email: "E-mail", hours: "Godziny otwarcia" },
    where: { page: "treść strony", jsonld: "dane schema.org" },
    status: { match: "zgodne", mismatch: "inne", missing: "brak" },
    expected: "powinno być",
    found: "znalezione",
    ok: "Nazwa, adres i telefon są spójne.",
    bad: "Warto ujednolicić różnice: Google bardziej ufa firmie, której nazwa, adres i telefon są zapisane wszędzie tak samo, także w Profilu Firmy w Google i katalogach.",
    noLd: "Strona nie ma danych firmy w schema.org. Można je wygenerować komendą awning seo schema.",
  },
} as const

export function napToMarkdown(report: NapReport, lang: Lang = "en"): string {
  const t = TEXT[lang]
  const lines = [`# ${t.title}: ${report.url}`, "", t.reference[report.reference]]
  if (report.items.length) {
    lines.push("")
    for (const item of report.items) {
      const mark = item.status === "match" ? "✓" : item.status === "mismatch" ? "✗" : "–"
      const detail = item.status === "match" ? "" : ` (${t.expected}: ${item.expected}${item.found ? `; ${t.found}: ${item.found}` : ""})`
      lines.push(`- ${mark} ${t.field[item.field]}, ${t.where[item.where]}: ${t.status[item.status]}${detail}`)
    }
    lines.push("", report.consistent ? t.ok : t.bad)
  }
  if (!report.jsonld && report.reference !== "none") lines.push("", t.noLd)
  return lines.join("\n")
}
