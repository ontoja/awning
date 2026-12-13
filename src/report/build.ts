import { readFile, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import type { AuditResult, Lang } from "../core/types.ts"
import { loadConfig } from "../seo/profile.ts"
import { listAudits, readAudit } from "./history.ts"
import { renderReport } from "./html.ts"
import { exportPdf } from "./pdf.ts"
import type { PdfOutcome } from "./pdf.ts"

export type BuildReportOptions = {
  dir: string
  lang?: Lang
  before?: string | AuditResult | null
  after?: string | AuditResult | null
  changes?: string[]
  instructions?: string[]
  nextSteps?: string[]
  out?: string
  pdf?: boolean
}

export type BuildReportOutcome =
  | { ok: true; html: string; path: string; pdf: PdfOutcome | null; before: AuditResult | null; after: AuditResult }
  | { ok: false; message: string }

async function lines(path: string): Promise<string[]> {
  try {
    return (await readFile(path, "utf8"))
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
      .filter((l) => l && !l.startsWith("#"))
  } catch {
    return []
  }
}

const load = async (value: string | AuditResult | null | undefined, dir: string) => (typeof value === "string" ? readAudit(resolve(dir, value)) : value ?? null)

export async function buildReport(opts: BuildReportOptions): Promise<BuildReportOutcome> {
  const dir = resolve(opts.dir)
  const config = await loadConfig(dir)
  const cfg = config?.ok ? config.config : null
  let after: AuditResult | null
  let before: AuditResult | null
  try {
    after = await load(opts.after, dir)
    before = await load(opts.before, dir)
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) }
  }
  if (!after || opts.before === undefined) {
    const history = await listAudits(dir)
    if (!after) after = history.at(-1)?.result ?? null
    if (opts.before === undefined && history.length > 1 && history[0].result.fetchedAt !== after?.fetchedAt) before = history[0].result
  }
  if (!after) return { ok: false, message: "No audit to report on. Run: awning audit <url> --save (once before your work and once after), or awning report <url>." }
  const changes = opts.changes ?? (await lines(join(dir, ".awning", "changes.md")))
  const instructions = opts.instructions ?? (await lines(join(dir, ".awning", "instructions.md")))
  const nextSteps = opts.nextSteps ?? (await lines(join(dir, ".awning", "next-steps.md")))
  const lang = opts.lang ?? cfg?.lang ?? after.lang
  const html = renderReport({ lang, before, after, business: cfg?.business?.name, site: cfg?.site, changes, instructions, nextSteps, freelancer: cfg?.freelancer ?? null })
  const path = resolve(dir, opts.out ?? "awning-report.html")
  await writeFile(path, html)
  const pdf = opts.pdf ? await exportPdf(html, path.replace(/\.html?$/i, "") + ".pdf") : null
  return { ok: true, html, path, pdf, before, after }
}
