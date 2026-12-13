#!/usr/bin/env node
import { parseArgs } from "node:util"
import { runAudit } from "../core/run.ts"
import { isLang, LANGS } from "../i18n/index.ts"
import { VERSION } from "../version.ts"
import { renderAudit } from "./render.ts"
import { detectFramework } from "../frameworks/detect.ts"
import { buildFixPlan, planToMarkdown } from "../frameworks/plan.ts"
import { resolve } from "node:path"
import { initCommand, seoCommand } from "./seo.ts"
import { briefCommand } from "./brief.ts"
import { reportCommand } from "./report.ts"
import { saveAudit } from "../report/history.ts"

const HELP = `awning ${VERSION}

Usage
  awning audit <url> [options]       Audit a site
  awning fix-plan <url> [options]    Turn the audit into a fix plan for the site's framework
  awning init [url]                  Create awning.config.json, filled in from the site when a URL is given
  awning seo schema                  LocalBusiness JSON-LD from awning.config.json, ready for the framework
  awning seo check <url>             Check that name, address and phone match everywhere (NAP)
  awning seo sitemap [url]           Sitemap and robots.txt for the framework (--paths /about,/contact)
  awning seo gbp                     Google Business Profile checklist
  awning brief form                  Questionnaire for the client, one offline HTML file (--name, --type, --out)
  awning brief import <file|->       Read the client's answers (.json file or pasted text) into .awning/brief.json
  awning brief plan                  Site plan from the brief: pages, sections, SEO titles, materials to collect
  awning report [url]                Handover report for the client (HTML, --pdf), before and after from saved audits
  awning mcp                         Start the MCP server on stdio

Options
  --lang <en|pl>       Language of findings and fixes (default: en)
  --json               Print the full result as JSON
  --verbose            Also list checks that passed
  --fail-under <n>     Exit with code 1 when the score is below n (for CI)
  --allow-local        Allow localhost, private IPs and ports (local dev servers)
  --browser            Also scan accessibility in a real browser (needs playwright and axe-core)
  --save               Save the result as JSON in .awning/audits
  --save-dir <dir>     Save the result as JSON in another folder
  --project <dir>      Source folder of the site (default: current folder)
  --paths <list>       Comma-separated page paths for seo sitemap
  --force              Overwrite an existing awning.config.json
  --name <name>        Business name for brief form
  --type <type>        Business type for brief form, for example "hair salon" or "fryzjer"
  --out <file>         Output file for brief form and report
  --before <file>      Audit JSON to use as "before" in the report (default: oldest in .awning/audits)
  --after <file>       Audit JSON to use as "after" in the report (default: newest, or a fresh audit of [url])
  --pdf                Also export the report as PDF (needs playwright)
  --no-color           Disable colours
  -v, --version        Print the version
  -h, --help           Print this help

Examples
  awning audit example.com
  awning audit localhost:3000 --allow-local
  awning audit example.com --lang pl --save
  awning fix-plan localhost:3000 --allow-local --project .
  awning init https://client-site.com && awning seo schema
`

function fail(message: string): never {
  process.stderr.write(`awning: ${message}\n`)
  process.exit(2)
}

async function main(argv: string[]) {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        lang: { type: "string" },
        json: { type: "boolean" },
        verbose: { type: "boolean" },
        "fail-under": { type: "string" },
        "allow-local": { type: "boolean" },
        browser: { type: "boolean" },
        save: { type: "boolean" },
        "save-dir": { type: "string" },
        "no-color": { type: "boolean" },
        project: { type: "string" },
        paths: { type: "string" },
        force: { type: "boolean" },
        name: { type: "string" },
        type: { type: "string" },
        out: { type: "string" },
        before: { type: "string" },
        after: { type: "string" },
        pdf: { type: "boolean" },
        version: { type: "boolean", short: "v" },
        help: { type: "boolean", short: "h" },
      },
    })
  } catch (err) {
    fail(`${err instanceof Error ? err.message : String(err)}\nRun "awning --help" for usage.`)
  }
  const { values, positionals } = parsed
  if (values.version) return void process.stdout.write(`${VERSION}\n`)
  const [command, target] = positionals
  if (values.help || !command) return void process.stdout.write(HELP)
  if (command === "mcp") {
    const { startStdioServer } = await import("../mcp/server.ts")
    return startStdioServer()
  }
  const lang = values.lang ?? process.env.AWNING_LANG ?? "en"
  if (!isLang(lang)) fail(`unsupported language "${lang}". Use one of: ${LANGS.join(", ")}`)
  const seoArgs = {
    project: values.project ?? ".",
    lang,
    json: values.json ?? false,
    allowLocal: values["allow-local"] ?? false,
    force: values.force ?? false,
    paths: (values.paths ?? "").split(",").map((p) => p.trim()).filter(Boolean),
  }
  if (command === "init") return initCommand(target, seoArgs)
  if (command === "seo") return seoCommand(target, positionals[2], seoArgs)
  if (command === "report")
    return reportCommand(target, { project: seoArgs.project, lang, langSet: values.lang !== undefined || process.env.AWNING_LANG !== undefined, allowLocal: seoArgs.allowLocal, browser: values.browser ?? false, before: values.before, after: values.after, out: values.out, pdf: values.pdf ?? false })
  if (command === "brief") return briefCommand(target, positionals[2], { project: seoArgs.project, lang, json: seoArgs.json, name: values.name, type: values.type, out: values.out })
  if (command !== "audit" && command !== "fix-plan") fail(`unknown command "${command}". Run "awning --help" for usage.`)
  if (!target) fail(`missing URL. Example: awning ${command} example.com`)
  let failUnder: number | null = null
  if (values["fail-under"] !== undefined) {
    failUnder = Number(values["fail-under"])
    if (!Number.isFinite(failUnder) || failUnder < 0 || failUnder > 100) fail("--fail-under needs a number from 0 to 100")
  }

  const color = !values["no-color"] && !values.json && !process.env.NO_COLOR && process.stdout.isTTY === true
  const auditing = runAudit(target, { lang, allowLocal: values["allow-local"] ?? false, browser: values.browser ?? false })

  if (command === "fix-plan") {
    const [out, detection] = await Promise.all([auditing, detectFramework(resolve(values.project ?? "."))])
    if (!out.ok) {
      process.stderr.write(`awning: ${out.message}\n`)
      process.exit(3)
    }
    const plan = buildFixPlan(out.result, detection)
    if (values.json) process.stdout.write(`${JSON.stringify({ ...plan, files: detection.files }, null, 2)}\n`)
    else process.stdout.write(`${planToMarkdown(plan)}\n`)
    return
  }

  const out = await auditing

  if (!out.ok) {
    if (values.json) process.stdout.write(`${JSON.stringify(out, null, 2)}\n`)
    else process.stderr.write(`awning: ${out.message}\n`)
    process.exit(3)
  }

  let savedTo: string | null = null
  if (values.save || values["save-dir"]) savedTo = await saveAudit(resolve(values.project ?? "."), out.result, values["save-dir"] ? resolve(values["save-dir"]) : undefined)

  if (values.json) process.stdout.write(`${JSON.stringify(out.result, null, 2)}\n`)
  else process.stdout.write(renderAudit(out.result, { color, verbose: values.verbose ?? false, savedTo }))

  if (failUnder !== null && out.result.score < failUnder) process.exit(1)
}

main(process.argv.slice(2)).catch((err) => fail(err instanceof Error ? err.message : String(err)))
