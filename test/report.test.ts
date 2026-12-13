import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runAudit } from "../src/core/run.ts"
import { renderReport } from "../src/report/html.ts"
import { launchChecklist } from "../src/report/checklist.ts"
import { buildReport } from "../src/report/build.ts"
import { listAudits, saveAudit } from "../src/report/history.ts"

async function audit(body: string, at: string) {
  let clock = Date.parse(at)
  const fetch = (async (url: string) => {
    clock += 40
    if (url === "https://salon.test.dev/") return new Response(body, { status: 200, headers: { "content-type": "text/html", "strict-transport-security": "max-age=31536000" } })
    return new Response("no", { status: 404 })
  }) as unknown as typeof globalThis.fetch
  const out = await runAudit("salon.test.dev", { fetch, now: () => clock })
  assert.ok(out.ok)
  return out.result
}

const BAD = "<html><head><title>Home</title></head><body><p>Hi</p></body></html>"
const GOOD = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Hair Salon in Leeds – Anna's Studio</title><meta name="description" content="Haircuts and colour in central Leeds. Book online or call 0113 496 0000."><link rel="icon" href="/favicon.png"><link rel="canonical" href="https://salon.test.dev/"></head><body><h1>Anna's Studio</h1><p>Call <a href="tel:+441134960000">0113 496 0000</a>, 12 Park Row, Leeds LS1 5HD. Open Mon–Fri 9:00–17:00.</p><a href="/privacy">Privacy policy</a></body></html>`

test("report shows before and after, escapes content and localizes", async () => {
  const before = await audit(BAD, "2026-11-01T10:00:00Z")
  const after = await audit(GOOD, "2026-12-01T10:00:00Z")
  assert.ok(after.score > before.score)
  const html = renderReport({ lang: "pl", before, after, business: "Anna <b>Studio</b>", changes: ["Telefon jako przycisk <script>"], freelancer: { name: "Adam", email: "adam@example.com", color: "#222222" } })
  assert.match(html, /Raport z oddania strony/)
  assert.match(html, new RegExp(`>${before.score}<`))
  assert.match(html, new RegExp(`\\+${after.score - before.score} pkt`))
  assert.ok(!html.includes("<script>"))
  assert.ok(html.includes("Anna &lt;b&gt;Studio&lt;/b&gt;"))
  assert.match(html, /Bezpieczeństwo/)
  assert.match(html, /--accent:#222222/)
  assert.match(html, /mailto:adam@example\.com/)
  const en = renderReport({ lang: "en", after })
  assert.match(en, /Website handover/)
  assert.ok(!en.includes("What was done"))
})

test("launch checklist marks audit results and leaves manual items to confirm", async () => {
  const items = launchChecklist(await audit(BAD, "2026-11-01T10:00:00Z"), "en")
  const byId = new Map(items.map((i) => [i.id, i.status]))
  assert.equal(byId.get("mobile"), "todo")
  assert.equal(byId.get("search-console"), "check")
  assert.ok(items.length >= 14)
})

test("report uses the oldest and newest saved audits and the changes file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "awning-report-"))
  try {
    await saveAudit(dir, await audit(GOOD, "2026-12-01T10:00:00Z"))
    await saveAudit(dir, await audit(BAD, "2026-11-01T10:00:00Z"))
    assert.equal((await listAudits(dir)).length, 2)
    await mkdir(join(dir, ".awning"), { recursive: true })
    await writeFile(join(dir, ".awning", "changes.md"), "# Changes\n- Added a tap-to-call button\n- Wrote a page description\n")
    await writeFile(join(dir, "awning.config.json"), JSON.stringify({ lang: "en", business: { name: "Anna's Studio" }, freelancer: { name: "Adam" } }))
    const out = await buildReport({ dir })
    assert.ok(out.ok)
    if (!out.ok) return
    assert.equal(out.before?.fetchedAt.slice(0, 10), "2026-11-01")
    assert.equal(out.after.fetchedAt.slice(0, 10), "2026-12-01")
    const html = await readFile(out.path, "utf8")
    assert.match(html, /Added a tap-to-call button/)
    assert.match(html, /Anna&#39;s Studio|Anna's Studio/)
    assert.match(html, /Prepared by Adam/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("report explains what to do when there is no audit", async () => {
  const dir = await mkdtemp(join(tmpdir(), "awning-report-"))
  try {
    const out = await buildReport({ dir })
    assert.equal(out.ok, false)
    if (!out.ok) assert.match(out.message, /--save/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
