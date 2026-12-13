import { writeFile } from "node:fs/promises"
import { loadLauncher } from "../browser/axe.ts"
import type { Browser } from "../browser/axe.ts"

export type PdfOutcome = { ok: true; path: string } | { ok: false; reason: "missing" | "error"; message: string }

export async function exportPdf(html: string, path: string): Promise<PdfOutcome> {
  const launcher = await loadLauncher()
  if (!launcher) return { ok: false, reason: "missing", message: "Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium. Or open the HTML report and use Print → Save as PDF." }
  let browser: Browser | null = null
  try {
    browser = await launcher.chromium.launch({ headless: true })
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: "load" })
    const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true })
    await writeFile(path, pdf)
    return { ok: true, path }
  } catch (err) {
    const message = err instanceof Error ? err.message.split("\n")[0] : String(err)
    return { ok: false, reason: /Executable doesn't exist/i.test(message) ? "missing" : "error", message }
  } finally {
    await browser?.close().catch(() => {})
  }
}
