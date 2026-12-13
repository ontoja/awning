import { test } from "node:test"
import assert from "node:assert/strict"
import { runAudit } from "../src/core/run.ts"

test("a site under a subpath probes http and finds its sitemap in its own folder", async () => {
  const seen: string[] = []
  const fetch = (async (url: string) => {
    seen.push(url)
    if (url === "https://user.github.io/project/") return new Response("<!doctype html><html lang='en'><head><title>Project</title></head><body><h1>Project</h1></body></html>", { status: 200, headers: { "content-type": "text/html" } })
    if (url === "http://user.github.io/project/") return new Response(null, { status: 301, headers: { location: "https://user.github.io/project/" } })
    if (url === "https://user.github.io/project/sitemap.xml") return new Response("<?xml version='1.0'?><urlset xmlns='http://www.sitemaps.org/schemas/sitemap/0.9'><url><loc>https://user.github.io/project/</loc></url></urlset>", { status: 200, headers: { "content-type": "application/xml" } })
    return new Response("not found", { status: 404 })
  }) as unknown as typeof globalThis.fetch
  const out = await runAudit("https://user.github.io/project/", { fetch, psiKey: null })
  assert.ok(out.ok)
  if (!out.ok) return
  assert.ok(seen.includes("http://user.github.io/project/"))
  assert.ok(!seen.includes("http://user.github.io/"))
  assert.equal(out.result.checks.find((c) => c.id === "http-redirect")!.status, "pass")
  assert.equal(out.result.checks.find((c) => c.id === "sitemap")!.status, "pass")
})

test("a software product page skips local business contact checks", async () => {
  const body = `<!doctype html><html lang="en"><head><title>Tool</title><script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication","name":"Tool"}</script></head><body><h1>Tool</h1><p>${"An open source tool for developers. ".repeat(12)}</p><a href="https://github.com/acme/tool/issues">Contact</a> <a href="https://github.com/acme/tool">GitHub</a></body></html>`
  const fetch = (async (url: string) =>
    url === "https://tool.example.com/" ? new Response(body, { status: 200, headers: { "content-type": "text/html" } }) : new Response("no", { status: 404 })) as unknown as typeof globalThis.fetch
  const out = await runAudit("tool.example.com", { fetch, psiKey: null, lang: "pl" })
  assert.ok(out.ok)
  if (!out.ok) return
  const status = (id: string) => out.result.checks.find((c) => c.id === id)!.status
  for (const id of ["phone", "address", "hours", "map"]) assert.equal(status(id), "info", id)
  assert.equal(status("local-business"), "pass")
  assert.equal(status("email-or-form"), "pass")
  assert.equal(status("social"), "pass")
  assert.match(out.result.checks.find((c) => c.id === "phone")!.finding, /Nie dotyczy/)
})

test("a subpage under a project path finds the sitemap in a parent folder", async () => {
  const fetch = (async (url: string) => {
    if (url === "https://user.github.io/project/docs/") return new Response("<!doctype html><html lang='en'><head><title>Docs</title></head><body><h1>Docs</h1></body></html>", { status: 200, headers: { "content-type": "text/html" } })
    if (url === "https://user.github.io/project/sitemap.xml") return new Response("<?xml version='1.0'?><urlset xmlns='http://www.sitemaps.org/schemas/sitemap/0.9'></urlset>", { status: 200, headers: { "content-type": "application/xml" } })
    return new Response("not found", { status: 404 })
  }) as unknown as typeof globalThis.fetch
  const out = await runAudit("https://user.github.io/project/docs/", { fetch, psiKey: null })
  assert.ok(out.ok)
  if (out.ok) assert.equal(out.result.checks.find((c) => c.id === "sitemap")!.status, "pass")
})
