import { resolve } from "node:path"
import { shown } from "./paths.ts"
import type { Lang } from "../core/types.ts"
import { runAudit } from "../core/run.ts"
import { buildReport } from "../report/build.ts"
import { saveAudit } from "../report/history.ts"

export type ReportArgs = { project: string; lang: Lang; langSet: boolean; allowLocal: boolean; browser: boolean; before?: string; after?: string; out?: string; pdf: boolean }

export async function reportCommand(url: string | undefined, args: ReportArgs) {
  const dir = resolve(args.project)
  let after = args.after
  if (url) {
    const audit = await runAudit(url, { lang: args.lang, allowLocal: args.allowLocal, browser: args.browser })
    if (!audit.ok) {
      process.stderr.write(`awning: ${audit.message}\n`)
      process.exit(3)
    }
    after = await saveAudit(dir, audit.result)
    process.stdout.write(`Audited ${audit.result.url}: ${audit.result.score}/100, saved to ${shown(after!)}\n`)
  }
  const outcome = await buildReport({ dir, lang: args.langSet ? args.lang : undefined, before: args.before, after, out: args.out, pdf: args.pdf })
  if (!outcome.ok) {
    process.stderr.write(`awning: ${outcome.message}\n`)
    process.exit(2)
  }
  const score = outcome.before ? `${outcome.before.score} → ${outcome.after.score}` : `${outcome.after.score}`
  process.stdout.write(`Created ${shown(outcome.path)} (score ${score}).\n`)
  if (outcome.pdf?.ok) process.stdout.write(`Created ${shown(outcome.pdf.path)}.\n`)
  else if (outcome.pdf) process.stderr.write(`awning: PDF not created. ${outcome.pdf.message}\n`)
  if (!outcome.before) process.stdout.write("Tip: save an audit before your work (awning audit <url> --save) to show before and after.\n")
}
