import { phoneDigits, telHref } from "../core/signals.ts"
import { DAYS } from "./profile.ts"
import type { BusinessHours, BusinessProfile, Day } from "./profile.ts"
import { resolveBusinessType } from "./types.ts"

const DAY_NAME: Record<Day, string> = { mo: "Monday", tu: "Tuesday", we: "Wednesday", th: "Thursday", fr: "Friday", sa: "Saturday", su: "Sunday" }

export function openingHoursSpecification(hours: BusinessHours) {
  const groups = new Map<string, Day[]>()
  for (const day of DAYS) {
    for (const range of hours[day] ?? []) {
      const list = groups.get(range)
      if (list) list.push(day)
      else groups.set(range, [day])
    }
  }
  return [...groups].map(([range, days]) => {
    const [opens, closes] = range.split("-")
    return { "@type": "OpeningHoursSpecification", dayOfWeek: days.map((d) => DAY_NAME[d]), opens, closes: closes === "24:00" ? "23:59" : closes }
  })
}

export function internationalPhone(raw: string, country?: string): string {
  const digits = phoneDigits(raw)
  if (!digits) return raw.trim()
  if (digits.startsWith("+")) return digits
  if (country === "PL" || (!country && digits.length === 9)) return telHref(digits)
  if ((country === "US" || country === "CA") && digits.length === 10) return `+1${digits}`
  if (country === "US" && digits.length === 11 && digits.startsWith("1")) return `+${digits}`
  if (country === "GB" && digits.startsWith("0")) return `+44${digits.slice(1)}`
  return digits
}

export type LocalBusinessSchema = Record<string, unknown> & { "@context": "https://schema.org"; "@type": string; name: string }

export function generateLocalBusinessSchema(profile: BusinessProfile): LocalBusinessSchema {
  const type = resolveBusinessType(profile.type)
  const schema: LocalBusinessSchema = { "@context": "https://schema.org", "@type": type, name: profile.name }
  if (profile.url) schema["@id"] = `${profile.url.replace(/\/?$/, "/")}#business`
  if (profile.description) schema.description = profile.description
  if (profile.url) schema.url = profile.url
  if (profile.phone) schema.telephone = internationalPhone(profile.phone, profile.address?.country)
  if (profile.email) schema.email = profile.email
  if (profile.logo) schema.logo = profile.logo
  if (profile.image ?? profile.logo) schema.image = profile.image ?? profile.logo
  if (profile.priceRange) schema.priceRange = profile.priceRange
  const a = profile.address
  if (a && (a.street || a.city || a.postalCode)) {
    schema.address = {
      "@type": "PostalAddress",
      ...(a.street ? { streetAddress: a.street } : {}),
      ...(a.city ? { addressLocality: a.city } : {}),
      ...(a.postalCode ? { postalCode: a.postalCode } : {}),
      ...(a.region ? { addressRegion: a.region } : {}),
      ...(a.country ? { addressCountry: a.country } : {}),
    }
  }
  if (profile.geo) schema.geo = { "@type": "GeoCoordinates", latitude: profile.geo.lat, longitude: profile.geo.lng }
  if (profile.hours) {
    const spec = openingHoursSpecification(profile.hours)
    if (spec.length) schema.openingHoursSpecification = spec
  }
  if (profile.mapUrl) schema.hasMap = profile.mapUrl
  if (profile.areaServed?.length) schema.areaServed = profile.areaServed.length === 1 ? profile.areaServed[0] : profile.areaServed
  if (profile.services?.length) {
    schema.hasOfferCatalog = {
      "@type": "OfferCatalog",
      name: "Services",
      itemListElement: profile.services.map((name) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name } })),
    }
  }
  if (profile.social?.length) schema.sameAs = profile.social
  return schema
}

export function missingForSchema(profile: BusinessProfile): string[] {
  const missing: string[] = []
  const a = profile.address
  if (!a?.street || !a.city || !a.postalCode) missing.push("address")
  else if (!a.country) missing.push("address.country")
  if (!profile.phone) missing.push("phone")
  if (!profile.hours || !Object.keys(profile.hours).length) missing.push("hours")
  if (!profile.url) missing.push("url")
  if (!profile.type || resolveBusinessType(profile.type) === "LocalBusiness") missing.push("type")
  if (!profile.image && !profile.logo) missing.push("image")
  if (!profile.geo) missing.push("geo")
  return missing
}
