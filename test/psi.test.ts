import { test } from "node:test"
import assert from "node:assert/strict"
import { runAudit } from "../src/core/run.ts"
import { runPsi } from "../src/psi/client.ts"

const PSI_BODY = {
  lighthouseResult: {
    categories: { performance: { score: 0.42 } },
    audits: { "largest-contentful-paint": { numericValue: 5230 }, "cumulative-layout-shift": { numericValue: 0.27 }, "total-blocking-time": { numericValue: 610 } },
  },
  loadingExperience: { overall_category: "SLOW", metrics: { INTERACTION_TO_NEXT_PAINT: { percentile: 340 } } },
}

function site(psi: { status: number; body: unknown }, seen: string[]) {
  return (async (url: string) => {
    seen.push(url)
    if (url.startsWith("https://www.googleapis.com/pagespeedonline/")) return new Response(JSON.stringify(psi.body), { status: psi.status, headers: { "content-type": "application/json" } })
    if (url === "https://shop.test.dev/") return new Response("<html><head><title>Shop</title></head><body><h1>Shop</h1></body></html>", { status: 200, headers: { "content-type": "text/html" } })
    return new Response("no", { status: 404 })
  }) as unknown as typeof fetch
}

test("PageSpeed Insights results are summarized", async () => {
  const seen: string[] = []
  const out = await runPsi("https://shop.test.dev/", "KEY", site({ status: 200, body: PSI_BODY }, seen))
  assert.deepEqual(out, { ok: true, performance: 42, lcpMs: 5230, cls: 0.27, tbtMs: 610, fieldInpMs: 340, fieldLcpMs: null, fieldCategory: "SLOW" })
  const url = new URL(seen[0])
  assert.equal(url.searchParams.get("strategy"), "mobile")
  assert.equal(url.searchParams.get("url"), "https://shop.test.dev/")
  const bad = await runPsi("https://shop.test.dev/", "KEY", site({ status: 400, body: { error: { message: "API key not valid" } } }, []))
  assert.deepEqual(bad, { ok: false, message: "API key not valid" })
})

test("the pagespeed check is informational without a key and scored with one", async () => {
  const off = await runAudit("shop.test.dev", { fetch: site({ status: 200, body: PSI_BODY }, []), psiKey: null })
  assert.ok(off.ok)
  if (!off.ok) return
  const offCheck = off.result.checks.find((c) => c.id === "pagespeed")!
  assert.equal(offCheck.status, "info")
  assert.match(offCheck.finding, /AWNING_PSI_KEY/)
  const seen: string[] = []
  const on = await runAudit("shop.test.dev", { fetch: site({ status: 200, body: PSI_BODY }, seen), psiKey: "KEY", lang: "pl" })
  assert.ok(on.ok)
  if (!on.ok) return
  const check = on.result.checks.find((c) => c.id === "pagespeed")!
  assert.equal(check.status, "fail")
  assert.match(check.finding, /42\/100/)
  assert.match(check.finding, /5\.2 s/)
  assert.match(check.finding, /340 ms/)
  assert.ok(check.fix)
  assert.ok(on.result.categories.find((c) => c.id === "speed")!.score < off.result.categories.find((c) => c.id === "speed")!.score)
})
