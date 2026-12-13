import { test } from "node:test"
import assert from "node:assert/strict"
import { runAudit } from "../src/core/run.ts"
import { findAddress, findHours, findPhones, phoneDigits, telHref } from "../src/core/signals.ts"
import { fold } from "../src/core/format.ts"
import { en } from "../src/i18n/en.ts"
import { pl } from "../src/i18n/pl.ts"
import { localize } from "../src/i18n/index.ts"

const NOW = Date.parse("2026-12-13T10:00:00Z")

function fakeFetch(routes: Record<string, () => Response>) {
  let clock = NOW
  const calls: string[] = []
  const fetch = async (url: string) => {
    calls.push(url)
    clock += 100
    const handler = routes[url]
    return handler ? handler() : new Response("missing", { status: 404, headers: { "content-type": "text/html" } })
  }
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls, now: () => clock }
}

const html = (body: string, headers: Record<string, string> = {}) => () =>
  new Response(body, { status: 200, headers: { "content-type": "text/html; charset=utf-8", ...headers } })

const PLUMBER = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Create Next App</title></head>
<body><h1>Joe's Plumbing</h1>
<p>Call us: (555) 123-4567. Visit 120 Main Street, Springfield, IL 62701. Opening hours: Mon–Fri 8am–6pm.
We fix leaks fast and our friendly team serves the whole county with care, for homes and for small businesses alike.</p>
<img src="/a.jpg"><img src="/b.jpg"><img src="/c.png">
<form><input type="email" name="email"><textarea name="msg"></textarea></form>
<footer>© 2021 Joe's Plumbing</footer></body></html>`

const byId = (checks: { id: string }[], id: string) => checks.find((c) => c.id === id) as any

test("every check has the same finding and fix variants in every language", () => {
  assert.deepEqual(Object.keys(pl.checks).sort(), Object.keys(en.checks).sort())
  for (const id of Object.keys(en.checks)) {
    assert.deepEqual(Object.keys(pl.checks[id].finding).sort(), Object.keys(en.checks[id].finding).sort(), `${id} findings`)
    assert.deepEqual(Object.keys(pl.checks[id].fix).sort(), Object.keys(en.checks[id].fix).sort(), `${id} fixes`)
  }
  assert.deepEqual(Object.keys(pl.failures).sort(), Object.keys(en.failures).sort())
})

test("an English audit has English text and international contact details", async () => {
  const f = fakeFetch({ "https://joes-plumbing.com/": html(PLUMBER) })
  const out = await runAudit("joes-plumbing.com", { fetch: f.fetch, now: f.now })
  assert.ok(out.ok)
  const r = out.result
  assert.equal(r.lang, "en")
  assert.equal(r.categories[0].label, "Security")
  assert.ok(r.checks.every((c) => !/[ąćęłńśźż]/i.test(`${c.title} ${c.finding} ${c.fix ?? ""}`)), "no Polish text")
  assert.equal(byId(r.checks, "phone").status, "pass")
  assert.equal(byId(r.checks, "tel-link").status, "fail")
  assert.match(byId(r.checks, "tel-link").fix, /tel:5551234567/)
  assert.equal(byId(r.checks, "address").status, "pass")
  assert.match(byId(r.checks, "address").finding, /120 Main Street, Springfield, IL 62701/)
  assert.equal(byId(r.checks, "hours").status, "pass")
  assert.equal(byId(r.checks, "title").status, "warn")
  assert.equal(byId(r.checks, "lang").status, "pass")
  assert.equal(byId(r.checks, "privacy-policy").variant, "collects")
  assert.match(byId(r.checks, "privacy-policy").finding, /collects data through a form/)
})

test("a result can be re-rendered in another language", async () => {
  const f = fakeFetch({ "https://joes-plumbing.com/": html(PLUMBER) })
  const out = await runAudit("joes-plumbing.com", { fetch: f.fetch, now: f.now })
  assert.ok(out.ok)
  const polish = localize(out.result, "pl")
  assert.equal(polish.lang, "pl")
  assert.equal(polish.score, out.result.score)
  assert.equal(polish.categories[0].label, "Bezpieczeństwo")
  assert.equal(byId(polish.checks, "copyright").finding, "Przy informacji o prawach autorskich (©) widnieje rok 2021. Odwiedzający mogą pomyśleć, że strona jest porzucona.")
  assert.deepEqual(localize(polish, "en").checks, out.result.checks)
})

test("international phone numbers", () => {
  assert.deepEqual(findPhones("Call us: (555) 123-4567"), ["(555) 123-4567"])
  assert.deepEqual(findPhones("Phone 555-123-4567 today"), ["555-123-4567"])
  assert.equal(findPhones("Tel: +44 20 7946 0958").length, 1)
  assert.equal(findPhones("Call 020 7946 0958").length, 1)
  assert.equal(findPhones("Tel. +49 30 1234567").length, 1)
  assert.equal(findPhones("VAT: 123-456-7890").length, 0)
  assert.equal(findPhones("Order 5551234567 shipped").length, 0)
  assert.equal(phoneDigits("+44 20 7946 0958"), "+442079460958")
  assert.equal(phoneDigits("+48 500 600 700"), "500600700")
  assert.equal(telHref("500600700"), "+48500600700")
  assert.equal(telHref("+442079460958"), "+442079460958")
})

test("international addresses", () => {
  assert.equal(findAddress("Visit 120 Main Street, Springfield, IL 62701 today"), "120 Main Street, Springfield, IL 62701")
  assert.equal(findAddress("Find us at 10 Downing Street, London SW1A 2AA"), "10 Downing Street, London SW1A 2AA")
  assert.equal(findAddress("Adresse: Hauptstraße 5, 10115 Berlin"), "Hauptstraße 5, 10115 Berlin")
  assert.equal(findAddress("Adres: ul. Długa 5, 30-001 Kraków"), "ul. Długa 5, 30-001 Kraków")
  assert.equal(findAddress("We have 5 great reasons to choose us"), null)
})

test("international opening hours", () => {
  assert.ok(findHours(fold("Opening hours: Mon-Fri 9am-5pm")))
  assert.ok(findHours(fold("Business hours: Monday to Friday 9:00 - 17:00")))
  assert.ok(findHours(fold("Open 24 hours, 7 days a week")))
  assert.ok(findHours(fold("Öffnungszeiten: Mo–Fr 08:00–18:00")))
  assert.ok(!findHours(fold("We offer 3 - 5 packages for every budget")))
})

test("local dev servers are audited only with allowLocal", async () => {
  const page = PLUMBER.replace("Create Next App", "Joe's Plumbing – Springfield plumber")
  const f = fakeFetch({ "http://localhost:3000/": html(page) })
  const blocked = await runAudit("localhost:3000", { fetch: f.fetch, now: f.now })
  assert.ok(!blocked.ok && blocked.reason === "blocked")
  assert.equal(f.calls.length, 0)
  const out = await runAudit("localhost:3000", { fetch: f.fetch, now: f.now, allowLocal: true })
  assert.ok(out.ok)
  assert.equal(out.result.local, true)
  assert.equal(out.result.url, "http://localhost:3000/")
  for (const id of ["https", "http-redirect", "mixed-content", "hsts"]) assert.equal(byId(out.result.checks, id).status, "info", id)
  assert.equal(byId(out.result.checks, "https").finding, en.common.local)
  assert.ok(!f.calls.some((u) => u.startsWith("https://")), "no https attempt for a local server")
})
