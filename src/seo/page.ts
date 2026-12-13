import { parseHtml, tagsOf } from "../core/parse.ts"
import type { Doc } from "../core/parse.ts"
import { collectSignals, isLocalType, phoneDigits } from "../core/signals.ts"
import { DAYS } from "./profile.ts"
import type { BusinessAddress, BusinessHours, BusinessProfile, Day } from "./profile.ts"
import { internationalPhone } from "./schema.ts"

export type LdBusiness = {
  type: string
  name: string | null
  telephone: string | null
  email: string | null
  address: Partial<BusinessAddress> | null
  hours: BusinessHours | null
  url: string | null
}

const DAY_NAMES: Record<string, Day> = {
  monday: "mo",
  tuesday: "tu",
  wednesday: "we",
  thursday: "th",
  friday: "fr",
  saturday: "sa",
  sunday: "su",
  mo: "mo",
  tu: "tu",
  we: "we",
  th: "th",
  fr: "fr",
  sa: "sa",
  su: "su",
}

const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null)

function dayOf(value: unknown): Day | null {
  const raw = str(value)
  if (!raw) return null
  return DAY_NAMES[raw.replace(/^https?:\/\/schema\.org\//i, "").toLowerCase()] ?? null
}

const time = (value: unknown) => {
  const raw = str(value)
  const match = raw && /^(\d{1,2}):(\d{2})/.exec(raw)
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : null
}

function readHours(record: Record<string, unknown>): BusinessHours | null {
  const hours: BusinessHours = {}
  let found = false
  const specs = record.openingHoursSpecification
  for (const spec of Array.isArray(specs) ? specs : specs ? [specs] : []) {
    if (!spec || typeof spec !== "object") continue
    const s = spec as Record<string, unknown>
    const opens = time(s.opens)
    const closes = time(s.closes)
    const days = (Array.isArray(s.dayOfWeek) ? s.dayOfWeek : [s.dayOfWeek]).map(dayOf).filter((d): d is Day => d !== null)
    for (const day of days) {
      found = true
      hours[day] ??= []
      if (opens && closes && !(opens === "00:00" && closes === "00:00")) hours[day].push(`${opens}-${closes === "00:00" ? "24:00" : closes}`)
    }
  }
  const text = record.openingHours
  for (const entry of Array.isArray(text) ? text : text ? [text] : []) {
    const raw = str(entry)
    const match = raw && /^([A-Za-z]{2})(?:-([A-Za-z]{2}))?(?:,([A-Za-z,]+))? (\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(raw)
    if (!match) continue
    const from = DAYS.indexOf(match[1].toLowerCase() as Day)
    const to = match[2] ? DAYS.indexOf(match[2].toLowerCase() as Day) : from
    if (from < 0 || to < 0) continue
    for (let i = from; i <= to; i++) {
      found = true
      ;(hours[DAYS[i]] ??= []).push(`${match[4]}-${match[5]}`)
    }
  }
  return found ? hours : null
}

function readAddress(value: unknown): Partial<BusinessAddress> | null {
  if (typeof value === "string") return value.trim() ? { street: value.trim() } : null
  if (!value || typeof value !== "object") return null
  const a = value as Record<string, unknown>
  const country = a.addressCountry
  const out: Partial<BusinessAddress> = {}
  const street = str(a.streetAddress)
  const city = str(a.addressLocality)
  const postalCode = str(a.postalCode)
  const region = str(a.addressRegion)
  const code = str(typeof country === "object" && country ? (country as Record<string, unknown>).name : country)
  if (street) out.street = street
  if (city) out.city = city
  if (postalCode) out.postalCode = postalCode
  if (region) out.region = region
  if (code) out.country = code.length === 2 ? code.toUpperCase() : code
  return Object.keys(out).length ? out : null
}

function collectNodes(node: unknown, out: Record<string, unknown>[], depth: number) {
  if (depth > 8 || !node || typeof node !== "object") return
  if (Array.isArray(node)) {
    for (const item of node.slice(0, 50)) collectNodes(item, out, depth + 1)
    return
  }
  const record = node as Record<string, unknown>
  out.push(record)
  for (const key of ["@graph", "mainEntity", "publisher", "provider", "author", "itemReviewed"]) if (record[key]) collectNodes(record[key], out, depth + 1)
}

export function readLdBusiness(doc: Doc): LdBusiness | null {
  const nodes: Record<string, unknown>[] = []
  for (const script of tagsOf(doc, "script")) {
    if ((script.attrs.type ?? "").trim().toLowerCase() !== "application/ld+json") continue
    try {
      collectNodes(JSON.parse(script.text.trim()), nodes, 0)
    } catch {
      continue
    }
  }
  for (const record of nodes) {
    const types = (Array.isArray(record["@type"]) ? record["@type"] : [record["@type"]]).filter((t): t is string => typeof t === "string")
    const type = types.find(isLocalType) ?? (types.includes("Organization") && record.address ? "Organization" : null)
    if (!type) continue
    return {
      type,
      name: str(record.name),
      telephone: str(record.telephone),
      email: str(record.email)?.replace(/^mailto:/i, "") ?? null,
      address: readAddress(record.address),
      hours: readHours(record),
      url: str(record.url),
    }
  }
  return null
}

const SEPARATORS = /\s+[|–—·•:-]\s+/

function pickBrand(parts: string[], host: string): string | null {
  const squashed = (value: string) => value.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "")
  const label = host.replace(/^www\./, "").split(".")[0]
  const tokens = label.split(/[^a-z0-9]+/).filter((t) => t.length >= 3)
  const whole = label.replace(/[^a-z0-9]/g, "")
  let best: string | null = null
  let bestScore = 0
  for (const part of parts) {
    const flat = squashed(part)
    const score = (flat.includes(whole) && whole.length >= 3 ? 10 : 0) + tokens.filter((t) => flat.includes(t)).length
    if (score > bestScore) {
      best = part
      bestScore = score
    }
  }
  return best ?? parts[parts.length - 1] ?? null
}

function guessName(doc: Doc, host: string): string | null {
  const meta = (key: string) => tagsOf(doc, "meta").find((m) => (m.attrs.property ?? m.attrs.name ?? "").toLowerCase() === key)?.attrs.content?.trim() || null
  const siteName = meta("og:site_name") ?? meta("application-name")
  if (siteName) return siteName
  const title = tagsOf(doc, "title")[0]?.text.trim()
  if (!title) return null
  const parts = title.split(SEPARATORS).map((p) => p.trim()).filter(Boolean)
  return parts.length > 1 ? pickBrand(parts, host) : parts[0] ?? null
}

export type PageFacts = {
  url: string
  name: string | null
  title: string | null
  text: string
  phones: string[]
  telLinks: string[]
  emails: string[]
  address: string | null
  ld: LdBusiness | null
}

export function readPageFacts(html: string, url: string, now = Date.now()): PageFacts {
  const doc = parseHtml(html)
  const signals = collectSignals(doc, new URL(url), new Headers(), now)
  return {
    url,
    name: guessName(doc, new URL(url).hostname),
    title: tagsOf(doc, "title")[0]?.text.trim() || null,
    text: doc.text,
    phones: [...new Set(signals.phoneNumbers)],
    telLinks: [...new Set(signals.telLinks.map((t) => phoneDigits(t) ?? t.replace(/[^\d+]/g, "")))],
    emails: signals.emails,
    address: signals.address,
    ld: readLdBusiness(doc),
  }
}

export function profileFromFacts(facts: PageFacts): BusinessProfile {
  const ld = facts.ld
  const profile: BusinessProfile = { name: ld?.name ?? facts.name ?? "" }
  if (ld?.type && ld.type !== "Organization") profile.type = ld.type
  try {
    profile.url = new URL("/", facts.url).href
  } catch {}
  const phone = ld?.telephone ?? facts.telLinks[0] ?? facts.phones[0]
  if (phone) profile.phone = internationalPhone(phone, ld?.address?.country)
  const email = ld?.email ?? facts.emails[0]
  if (email) profile.email = email
  const a = ld?.address
  if (a?.street || a?.postalCode) {
    const { country, ...rest } = a
    profile.address = country && country.length === 2 ? { ...rest, country } : rest
  }
  if (ld?.hours) profile.hours = ld.hours
  return profile
}
