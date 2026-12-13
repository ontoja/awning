import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import type { AxeSummary, AxeViolation } from "../core/checks.ts"

export type Browser = { newPage: () => Promise<Page>; close: () => Promise<void> }
export type Page = {
  goto: (url: string, opts: object) => Promise<unknown>
  setContent: (html: string, opts?: object) => Promise<void>
  pdf: (opts: object) => Promise<Buffer>
  addScriptTag: (opts: { content: string }) => Promise<unknown>
  evaluate: <T>(fn: () => Promise<T>) => Promise<T>
}
type Launcher = { chromium: { launch: (opts?: object) => Promise<Browser> } }

const dynamicImport = (name: string) => import(name) as Promise<Launcher>

export async function loadLauncher(): Promise<Launcher | null> {
  for (const name of ["playwright", "playwright-core"]) {
    try {
      return await dynamicImport(name)
    } catch {
      continue
    }
  }
  return null
}

async function loadAxeSource(): Promise<string | null> {
  try {
    const require = createRequire(import.meta.url)
    return await readFile(require.resolve("axe-core/axe.min.js"), "utf8")
  } catch {
    try {
      const require = createRequire(`${process.cwd()}/`)
      return await readFile(require.resolve("axe-core/axe.min.js"), "utf8")
    } catch {
      return null
    }
  }
}

export async function runAxe(url: string, timeoutMs = 30_000): Promise<AxeSummary> {
  const [launcher, source] = await Promise.all([loadLauncher(), loadAxeSource()])
  if (!launcher || !source) return { ok: false, reason: "missing", message: "" }
  let browser: Browser | null = null
  try {
    browser = await launcher.chromium.launch({ headless: true })
    const page = await browser.newPage()
    await page.goto(url, { waitUntil: "load", timeout: timeoutMs })
    await page.addScriptTag({ content: source })
    const violations = await page.evaluate(async () => {
      const axe = (globalThis as unknown as { axe: { run: (opts: object) => Promise<{ violations: { id: string; impact: string | null; help: string; nodes: unknown[] }[] }> } }).axe
      const res = await axe.run({ resultTypes: ["violations"] })
      return res.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length }))
    })
    const order = { critical: 0, serious: 1, moderate: 2, minor: 3 } as Record<string, number>
    return {
      ok: true,
      violations: (violations as AxeViolation[]).sort((a, b) => (order[a.impact ?? "minor"] ?? 4) - (order[b.impact ?? "minor"] ?? 4) || b.nodes - a.nodes),
    }
  } catch (err) {
    const message = err instanceof Error ? err.message.split("\n")[0] : String(err)
    if (/Executable doesn't exist|browserType\.launch/i.test(message)) return { ok: false, reason: "missing", message }
    return { ok: false, reason: "error", message }
  } finally {
    await browser?.close().catch(() => {})
  }
}
