import { readFile, writeFile } from "node:fs/promises"
import { shown } from "./paths.ts"
import { resolve } from "node:path"
import type { Lang } from "../core/types.ts"
import { loadConfig } from "../seo/profile.ts"
import { buildBriefForm } from "../brief/form.ts"
import { importBrief } from "../brief/import.ts"
import { buildSitePlan, sitePlanToMarkdown } from "../brief/plan.ts"
import { loadBrief, saveBrief, saveSitePlan } from "../brief/store.ts"

export type BriefArgs = { project: string; lang: Lang; json: boolean; name?: string; type?: string; out?: string }

const out = (text: string) => process.stdout.write(text.endsWith("\n") ? text : `${text}\n`)
const fail = (text: string, code = 2): never => {
  process.stderr.write(`awning: ${text}\n`)
  process.exit(code)
}

async function readInput(source: string): Promise<string> {
  if (source === "-") {
    const chunks: Buffer[] = []
    for await (const chunk of process.stdin) chunks.push(chunk as Buffer)
    return Buffer.concat(chunks).toString("utf8")
  }
  return readFile(source, "utf8")
}

export async function briefCommand(sub: string | undefined, target: string | undefined, args: BriefArgs) {
  const dir = resolve(args.project)
  if (sub === "form") {
    const config = await loadConfig(dir)
    const cfg = config?.ok ? config.config : null
    const { html } = buildBriefForm({
      lang: args.lang,
      businessName: args.name ?? cfg?.business?.name,
      businessType: args.type ?? cfg?.business?.type,
      freelancer: cfg?.freelancer ?? null,
    })
    const path = resolve(args.out ?? `brief-form${args.name ? `-${args.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : ""}.html`)
    await writeFile(path, html)
    return out(`Created ${shown(path)}. Send it to the client: it works offline, and the client sends back a .json file or pasted text for "awning brief import".`)
  }
  if (sub === "import") {
    if (!target) fail('missing file. Example: awning brief import answers.json (use "-" to read pasted text from stdin)')
    const outcome = importBrief(await readInput(target!))
    if (!outcome.ok) fail(outcome.errors.join("\n"))
    if (!outcome.ok) return
    const path = await saveBrief(dir, outcome.brief)
    if (args.json) return out(JSON.stringify(outcome.brief, null, 2))
    out(`Saved ${shown(path)}.`)
    if (outcome.brief.missing.length) out(`Still missing: ${outcome.brief.missing.join(", ")}.`)
    return out('Next: "awning brief plan" for the site plan, or ask Claude to write the copy with the awning-brief skill.')
  }
  if (sub === "plan") {
    const brief = await loadBrief(dir)
    if (!brief) fail("no valid .awning/brief.json. Import one first: awning brief import answers.json")
    const plan = buildSitePlan(brief!)
    const paths = await saveSitePlan(dir, plan)
    if (args.json) return out(JSON.stringify(plan, null, 2))
    out(sitePlanToMarkdown(plan))
    return out(`Saved ${shown(paths.markdown)} and ${shown(paths.json)}. The copy is empty: the awning-brief skill in Claude Code writes the drafts.`)
  }
  fail(`unknown brief command "${sub ?? ""}". Use: form, import, plan`)
}
