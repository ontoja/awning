#!/usr/bin/env node
import { parseArgs } from "node:util"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { runAudit } from "../core/run.ts"
import { isLang, LANGS } from "../i18n/index.ts"
import { VERSION } from "../version.ts"
import { renderAudit } from "./render.ts"

const HELP = `awning ${VERSION}

Usage
  awning audit <url> [options]

Options
  --lang <en|pl>       Language of findings and fixes (default: en)
  --json               Print the full result as JSON
  --verbose            Also list checks that passed
  --fail-under <n>     Exit with code 1 when the score is below n (for CI)
  --allow-local        Allow localhost, private IPs and ports (local dev servers)
  --browser            Also scan accessibility in a real browser (needs playwright and axe-core)
  --save               Save the result as JSON in .awning/audits
  --save-dir <dir>     Save the result as JSON in another folder
  --no-color           Disable colours
  -v, --version        Print the version
  -h, --help           Print this help

Examples
  npx awning audit example.com
  npx awning audit localhost:3000 --allow-local
  npx awning audit example.com --lang pl --save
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
  if (command !== "audit") fail(`unknown command "${command}". Run "awning --help" for usage.`)
  if (!target) fail(`missing URL. Example: awning audit example.com`)

  const lang = values.lang ?? process.env.AWNING_LANG ?? "en"
  if (!isLang(lang)) fail(`unsupported language "${lang}". Use one of: ${LANGS.join(", ")}`)
  let failUnder: number | null = null
  if (values["fail-under"] !== undefined) {
    failUnder = Number(values["fail-under"])
    if (!Number.isFinite(failUnder) || failUnder < 0 || failUnder > 100) fail("--fail-under needs a number from 0 to 100")
  }

  const color = !values["no-color"] && !values.json && !process.env.NO_COLOR && process.stdout.isTTY === true
  const out = await runAudit(target, { lang, allowLocal: values["allow-local"] ?? false, browser: values.browser ?? false })

  if (!out.ok) {
    if (values.json) process.stdout.write(`${JSON.stringify(out, null, 2)}\n`)
    else process.stderr.write(`awning: ${out.message}\n`)
    process.exit(3)
  }

  let savedTo: string | null = null
  if (values.save || values["save-dir"]) {
    const dir = values["save-dir"] ?? join(".awning", "audits")
    await mkdir(dir, { recursive: true })
    const stamp = out.result.fetchedAt.replace(/[:.]/g, "-")
    savedTo = join(dir, `${stamp}_${out.result.host.replace(/[^a-z0-9.-]/gi, "_")}.json`)
    await writeFile(savedTo, `${JSON.stringify(out.result, null, 2)}\n`)
  }

  if (values.json) process.stdout.write(`${JSON.stringify(out.result, null, 2)}\n`)
  else process.stdout.write(renderAudit(out.result, { color, verbose: values.verbose ?? false, savedTo }))

  if (failUnder !== null && out.result.score < failUnder) process.exit(1)
}

main(process.argv.slice(2)).catch((err) => fail(err instanceof Error ? err.message : String(err)))
