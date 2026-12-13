import { test } from "node:test"
import assert from "node:assert/strict"
import { runAudit } from "../src/core/run.ts"

const NOW = Date.parse("2026-12-13T10:00:00Z")

async function audit(body: string, opts: Parameters<typeof runAudit>[1] = {}) {
  let clock = NOW
  const fetch = (async (url: string) => {
    clock += 50
    if (url === "https://a11y.test.dev/") return new Response(body, { status: 200, headers: { "content-type": "text/html" } })
    return new Response("missing", { status: 404, headers: { "content-type": "text/html" } })
  }) as unknown as typeof globalThis.fetch
  const out = await runAudit("a11y.test.dev", { fetch, now: () => clock, ...opts })
  assert.ok(out.ok)
  return out.result
}

const check = (r: Awaited<ReturnType<typeof audit>>, id: string) => {
  const found = r.checks.find((c) => c.id === id)
  assert.ok(found, id)
  return found
}

const PAGE = (inner: string) => `<!doctype html><html lang="en"><head><title>Accessible page test</title></head><body>${inner}</body></html>`

test("labelled form fields pass in every labelling style", async () => {
  const r = await audit(
    PAGE(`<form>
      <label for="n">Name</label><input id="n" type="text">
      <label>Email <input type="email"></label>
      <textarea aria-label="Message"></textarea>
      <select title="Service"><option>Cut</option></select>
      <input type="hidden" name="token"><input type="submit" value="Send">
    </form>`),
  )
  assert.equal(check(r, "form-labels").status, "pass")
  assert.equal(check(r, "form-labels").params.total, 4)
})

test("placeholder-only fields fail", async () => {
  const r = await audit(PAGE(`<form><input type="text" placeholder="Name"><input type="email" placeholder="Email"><label for="m">Msg</label><textarea id="m"></textarea></form>`))
  const c = check(r, "form-labels")
  assert.equal(c.status, "fail")
  assert.equal(c.params.missing, 2)
  assert.equal(c.params.placeholderOnly, 2)
  assert.ok(c.fix?.includes("<label"))
})

test("skipped heading levels warn", async () => {
  assert.equal(check(await audit(PAGE("<h1>A</h1><h2>B</h2><h3>C</h3><h2>D</h2>")), "heading-order").status, "pass")
  const c = check(await audit(PAGE("<h1>A</h1><h4>B</h4>")), "heading-order")
  assert.equal(c.status, "warn")
  assert.deepEqual([c.params.from, c.params.to], [1, 4])
  assert.equal(check(await audit(PAGE("<h1>Only</h1>")), "heading-order").status, "info")
})

test("links and buttons need an accessible name", async () => {
  const good = await audit(
    PAGE(`<a href="/a">About</a><a href="/fb" aria-label="Facebook"><svg></svg></a><a href="/c"><img src="c.png" alt="Contact"></a>
      <a href="/i"><svg><title>Instagram</title></svg></a><button>Menu</button><button aria-label="Close"><svg></svg></button><button><img src="x.png" alt="Search"></button>`),
  )
  assert.equal(check(good, "link-names").status, "pass")
  assert.equal(check(good, "button-names").status, "pass")
  const bad = await audit(PAGE(`<a href="https://fb.com/x"><svg></svg></a><a href="/y"><img src="y.png"></a><a href="/z"></a><button><svg></svg></button>`))
  assert.equal(check(bad, "link-names").status, "fail")
  assert.equal(check(bad, "link-names").params.count, 3)
  assert.equal(check(bad, "link-names").params.example, "https://fb.com/x")
  assert.equal(check(bad, "button-names").status, "warn")
})

test("iframes need a title", async () => {
  assert.equal(check(await audit(PAGE(`<iframe src="https://maps.google.com/x" title="Map"></iframe>`)), "iframe-title").status, "pass")
  assert.equal(check(await audit(PAGE(`<iframe src="https://maps.google.com/x"></iframe>`)), "iframe-title").status, "warn")
  assert.equal(check(await audit(PAGE(`<iframe src="x" width="0" height="0"></iframe>`)), "iframe-title").status, "info")
})

test("browser scan is info without --browser and scored with it", async () => {
  const off = await audit(PAGE("<h1>Hi</h1>"))
  assert.equal(check(off, "browser-scan").status, "info")
  assert.match(check(off, "browser-scan").finding, /--browser/)
  const clean = await audit(PAGE("<h1>Hi</h1>"), { browser: async () => ({ ok: true, violations: [] }) })
  assert.equal(check(clean, "browser-scan").status, "pass")
  const issues = await audit(PAGE("<h1>Hi</h1>"), {
    lang: "pl",
    browser: async () => ({
      ok: true,
      violations: [
        { id: "color-contrast", impact: "serious", help: "Elements must meet minimum color contrast ratio thresholds", nodes: 4 },
        { id: "region", impact: "moderate", help: "All page content should be contained by landmarks", nodes: 1 },
      ],
    }),
  })
  const c = check(issues, "browser-scan")
  assert.equal(c.status, "fail")
  assert.match(c.finding, /4 elementy ze zbyt słabym kontrastem/)
  const missing = await audit(PAGE("<h1>Hi</h1>"), { browser: async () => ({ ok: false, reason: "missing", message: "" }) })
  assert.equal(check(missing, "browser-scan").status, "info")
  assert.match(check(missing, "browser-scan").finding, /npx playwright install chromium/)
})
