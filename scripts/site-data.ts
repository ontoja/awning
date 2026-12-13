import { writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { runAudit } from "../src/core/run.ts"
import { en } from "../src/i18n/en.ts"

export const SITE_DATA = fileURLToPath(new URL("../site/src/data/checks.json", import.meta.url))

const page = `<!doctype html><html lang="en"><head><title>Example</title></head><body><h1>Example</h1></body></html>`

function fixText(id: string) {
  const fixes = en.checks[id]?.fix ?? {}
  const order = ["missing", "add", "show", ...Object.keys(fixes)]
  for (const fn of order.map((key) => fixes[key]).filter(Boolean)) {
    try {
      const text = String(fn({} as never))
      if (text && !/undefined|NaN|\[object/.test(text)) return text
    } catch {}
  }
  return ""
}

export async function siteData() {
  const fetch = (async (url: string) =>
    url === "https://example.com/" ? new Response(page, { status: 200, headers: { "content-type": "text/html" } }) : new Response("no", { status: 404 })) as unknown as typeof globalThis.fetch
  const out = await runAudit("example.com", { fetch, psiKey: null })
  if (!out.ok) throw new Error("audit failed")
  const categories = out.result.categories.map((c) => ({
    id: c.id,
    label: c.label,
    checks: out.result.checks
      .filter((check) => check.category === c.id)
      .map((check) => ({ id: check.id, title: en.checks[check.id]?.title ?? check.id, weight: check.weight, fix: fixText(check.id) })),
  }))
  return `${JSON.stringify({ total: out.result.checks.length, categories }, null, 2)}\n`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(SITE_DATA, await siteData())
