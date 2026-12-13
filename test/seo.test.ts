import { test } from "node:test"
import assert from "node:assert/strict"
import { resolveBusinessType } from "../src/seo/types.ts"
import { generateLocalBusinessSchema, internationalPhone, missingForSchema } from "../src/seo/schema.ts"
import { parseConfig } from "../src/seo/profile.ts"
import type { BusinessProfile } from "../src/seo/profile.ts"
import { profileFromFacts, readPageFacts } from "../src/seo/page.ts"
import { checkNap, napToMarkdown } from "../src/seo/nap.ts"
import { schemaSnippet, sitemapSnippets } from "../src/seo/snippets.ts"
import { gbpChecklist } from "../src/seo/gbp.ts"

const SALON: BusinessProfile = {
  name: "Studio Fryzur Anna",
  type: "fryzjer",
  url: "https://studio-anna.pl",
  phone: "512 345 678",
  email: "kontakt@studio-anna.pl",
  address: { street: "ul. Długa 12", city: "Kraków", postalCode: "31-147", country: "PL" },
  hours: { mo: ["09:00-17:00"], tu: ["09:00-17:00"], we: ["09:00-17:00"], th: ["09:00-17:00"], fr: ["09:00-17:00"], sa: ["10:00-14:00"], su: [] },
  services: ["Strzyżenie", "Koloryzacja"],
}

test("business types resolve from schema names, English and Polish words", () => {
  const cases: [string | undefined, string][] = [
    ["fryzjer", "HairSalon"],
    ["Barber shop", "HairSalon"],
    ["mechanik samochodowy", "AutoRepair"],
    ["Dentist", "Dentist"],
    ["HairSalon", "HairSalon"],
    ["hair salon", "HairSalon"],
    ["pizzeria", "Restaurant"],
    ["cocktail bar", "BarOrPub"],
    ["spanish tutor", "ProfessionalService"],
    ["biuro rachunkowe", "AccountingService"],
    ["", "LocalBusiness"],
    [undefined, "LocalBusiness"],
    ["something unusual", "LocalBusiness"],
  ]
  for (const [input, expected] of cases) assert.equal(resolveBusinessType(input), expected, String(input))
})

test("LocalBusiness JSON-LD uses the subtype, international phone and grouped hours", () => {
  const schema = generateLocalBusinessSchema(SALON) as Record<string, any>
  assert.equal(schema["@type"], "HairSalon")
  assert.equal(schema.telephone, "+48512345678")
  assert.equal(schema["@id"], "https://studio-anna.pl/#business")
  assert.equal(schema.address.postalCode, "31-147")
  assert.equal(schema.openingHoursSpecification.length, 2)
  assert.deepEqual(schema.openingHoursSpecification[0].dayOfWeek, ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"])
  assert.equal(schema.hasOfferCatalog.itemListElement.length, 2)
  assert.deepEqual(missingForSchema(SALON), ["image", "geo"])
  const late = generateLocalBusinessSchema({ name: "Bar", hours: { fr: ["18:00-24:00"] } }) as Record<string, any>
  assert.equal(late.openingHoursSpecification[0].closes, "23:59")
  assert.equal(internationalPhone("(212) 555-0187", "US"), "+12125550187")
  assert.equal(internationalPhone("020 7946 0958", "GB"), "+442079460958")
})

test("config validation reports readable errors", () => {
  assert.equal(parseConfig({ lang: "pl", business: SALON }).ok, true)
  const bad = parseConfig({ business: { name: "X", hours: { mo: ["9-5"] }, address: { street: "a", city: "b", postalCode: "c", country: "Poland" } } })
  assert.equal(bad.ok, false)
  if (!bad.ok) {
    assert.ok(bad.errors.some((e) => e.startsWith("business.hours.mo.0")))
    assert.ok(bad.errors.some((e) => e.startsWith("business.address.country")))
  }
})

const ld = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`
const pageHtml = (body: string, head = "") =>
  `<!doctype html><html lang="pl"><head><title>Fryzjer Kraków | Studio Fryzur Anna</title>${head}</head><body>${body}</body></html>`
const FOOTER = `<footer><p>Studio Fryzur Anna</p><p>ul. Długa 12, 31-147 Kraków</p><p>Tel. <a href="tel:+48512345678">512 345 678</a></p><a href="mailto:kontakt@studio-anna.pl">kontakt@studio-anna.pl</a></footer>`

test("NAP check passes when page, JSON-LD and profile agree", () => {
  const html = pageHtml(FOOTER, ld(generateLocalBusinessSchema(SALON)))
  const report = checkNap(readPageFacts(html, "https://studio-anna.pl/"), SALON)
  assert.equal(report.reference, "config")
  assert.deepEqual(report.items.filter((i) => i.status !== "match"), [])
  assert.equal(report.consistent, true)
  assert.match(napToMarkdown(report, "pl"), /są spójne/)
})

test("NAP check finds a different phone, a missing address and stale JSON-LD", () => {
  const stale = { "@context": "https://schema.org", "@type": "HairSalon", name: "Studio Anna", telephone: "+48 600 100 200", address: { "@type": "PostalAddress", streetAddress: "ul. Krótka 3", addressLocality: "Kraków", postalCode: "31-001" } }
  const html = pageHtml(`<p>Studio Fryzur Anna</p><p>Zadzwoń: 600 100 200</p>`, ld(stale))
  const report = checkNap(readPageFacts(html, "https://studio-anna.pl/"), SALON)
  const get = (field: string, where: string) => report.items.find((i) => i.field === field && i.where === where)
  assert.equal(get("phone", "page")?.status, "mismatch")
  assert.equal(get("phone", "page")?.found, "600100200")
  assert.equal(get("phone", "jsonld")?.status, "mismatch")
  assert.equal(get("address", "page")?.status, "missing")
  assert.equal(get("address", "jsonld")?.status, "mismatch")
  assert.equal(get("name", "jsonld")?.status, "mismatch")
  assert.equal(get("hours", "jsonld")?.status, "missing")
  assert.equal(report.consistent, false)
  assert.match(napToMarkdown(report, "en"), /Phone, visible page: differs/)
})

test("without a profile the page is compared with its own JSON-LD", () => {
  const html = pageHtml(FOOTER, ld({ "@graph": [{ "@type": "WebSite", name: "x" }, { "@type": ["HairSalon"], name: "Studio Fryzur Anna", telephone: "+48 512 345 678", address: { streetAddress: "Długa 12", postalCode: "31-147", addressLocality: "Kraków" } }] }))
  const report = checkNap(readPageFacts(html, "https://studio-anna.pl/"), null)
  assert.equal(report.reference, "jsonld")
  assert.equal(report.consistent, true)
  const none = checkNap(readPageFacts(pageHtml("<p>Hi</p>"), "https://x.test/"), null)
  assert.equal(none.reference, "none")
  assert.equal(none.items.length, 0)
})

test("a profile is extracted from the page and its JSON-LD", () => {
  const data = {
    "@context": "https://schema.org",
    "@type": "AutoRepair",
    name: "Joe's Garage",
    telephone: "+1 212 555 0187",
    address: { streetAddress: "12 Main Street", addressLocality: "Springfield", postalCode: "62701", addressRegion: "IL", addressCountry: "US" },
    openingHoursSpecification: [{ dayOfWeek: ["https://schema.org/Monday", "Tuesday"], opens: "8:00", closes: "18:00" }],
    openingHours: ["Sa 09:00-13:00"],
  }
  const profile = profileFromFacts(readPageFacts(pageHtml("<p>Call us</p>", ld(data)), "https://joes.example/services"))
  assert.equal(profile.name, "Joe's Garage")
  assert.equal(profile.type, "AutoRepair")
  assert.equal(profile.url, "https://joes.example/")
  assert.deepEqual(profile.address, { street: "12 Main Street", city: "Springfield", postalCode: "62701", country: "US", region: "IL" })
  assert.deepEqual(profile.hours, { mo: ["08:00-18:00"], tu: ["08:00-18:00"], sa: ["09:00-13:00"] })
  const plain = profileFromFacts(readPageFacts(pageHtml(FOOTER), "https://studio-anna.pl/"))
  assert.equal(plain.name, "Studio Fryzur Anna")
  assert.equal(plain.phone, "+48512345678")
  assert.equal(plain.email, "kontakt@studio-anna.pl")
})

test("snippets fit the framework and escape closing tags", () => {
  const schema = generateLocalBusinessSchema({ ...SALON, description: "</script><script>alert(1)</script>" })
  const html = schemaSnippet(schema, "html").code
  assert.ok(!html.includes("</script><script>"))
  assert.match(schemaSnippet(schema, "next-app").code, /dangerouslySetInnerHTML/)
  assert.match(schemaSnippet(schema, "astro").code, /set:html/)
  assert.match(schemaSnippet(schema, "wordpress").code, /JSON_HEX_TAG/)
  const next = sitemapSnippets("https://studio-anna.pl/", ["/cennik", "kontakt"], "next-app")
  assert.deepEqual(next.map((f) => f.file), ["app/sitemap.ts", "app/robots.ts"])
  assert.match(next[0].code, /"\/cennik"/)
  assert.match(next[0].code, /"\/kontakt"/)
  const plain = sitemapSnippets("https://studio-anna.pl", ["/a&b"], "html")
  assert.match(plain[0].code, /<loc>https:\/\/studio-anna\.pl\/a&amp;b<\/loc>/)
  assert.match(plain[1].code, /Sitemap: https:\/\/studio-anna\.pl\/sitemap\.xml/)
})

test("GBP checklist is localized and lists the exact NAP", () => {
  const pl = gbpChecklist("pl", SALON)
  assert.match(pl, /Profilu Firmy w Google/)
  assert.match(pl, /ul\. Długa 12, 31-147 Kraków/)
  assert.match(pl, /\+48512345678/)
  assert.match(gbpChecklist("en"), /Primary category/)
})
