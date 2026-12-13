import { resolve } from "node:path"
import { shown } from "./paths.ts"
import type { Lang } from "../core/types.ts"
import { fetchPage } from "../core/run.ts"
import { detectFramework } from "../frameworks/detect.ts"
import { CONFIG_FILE, loadConfig, saveConfig } from "../seo/profile.ts"
import type { AwningConfig, BusinessProfile } from "../seo/profile.ts"
import { profileFromFacts, readPageFacts } from "../seo/page.ts"
import { generateLocalBusinessSchema, missingForSchema } from "../seo/schema.ts"
import { schemaSnippet, sitemapSnippets } from "../seo/snippets.ts"
import { checkNap, napToMarkdown } from "../seo/nap.ts"
import { gbpChecklist } from "../seo/gbp.ts"

export type SeoArgs = { project: string; lang: Lang; json: boolean; allowLocal: boolean; force: boolean; paths: string[] }

const out = (text: string) => process.stdout.write(text.endsWith("\n") ? text : `${text}\n`)
const err = (text: string) => process.stderr.write(`awning: ${text}\n`)

async function business(dir: string, required: boolean): Promise<BusinessProfile | null> {
  const loaded = await loadConfig(dir)
  if (!loaded) {
    if (required) {
      err(`no ${CONFIG_FILE} in ${dir}. Create it with: awning init <url>`)
      process.exit(2)
    }
    return null
  }
  if (!loaded.ok) {
    err(`${loaded.path} is invalid:\n  ${loaded.errors.join("\n  ")}`)
    process.exit(2)
  }
  if (!loaded.config.business) {
    if (required) {
      err(`${loaded.path} has no "business" section`)
      process.exit(2)
    }
    return null
  }
  return loaded.config.business
}

async function page(url: string, args: SeoArgs) {
  const res = await fetchPage(url, { lang: args.lang, allowLocal: args.allowLocal })
  if (!res.ok) {
    err(res.message)
    process.exit(3)
  }
  return readPageFacts(res.html, res.url)
}

export async function initCommand(url: string | undefined, args: SeoArgs) {
  const dir = resolve(args.project)
  const existing = await loadConfig(dir)
  if (existing && !args.force) {
    err(`${existing.path} already exists. Use --force to overwrite it.`)
    process.exit(2)
  }
  let profile: BusinessProfile = { name: "", type: "", phone: "", email: "", address: { street: "", city: "", postalCode: "", country: args.lang === "pl" ? "PL" : "" } }
  if (url) {
    const facts = await page(url, args)
    const found = profileFromFacts(facts)
    profile = { ...profile, ...found, address: { ...profile.address, ...found.address } }
  }
  const config: AwningConfig = { lang: args.lang, ...(url ? { site: profile.url ?? url } : {}), business: profile }
  const path = await saveConfig(dir, config)
  const empty = Object.entries({ name: profile.name, type: profile.type, phone: profile.phone, street: profile.address?.street, city: profile.address?.city, postalCode: profile.address?.postalCode, country: profile.address?.country })
    .filter(([, v]) => !v)
    .map(([k]) => k)
  out(`Created ${shown(path)}${url ? ` with details found on ${url}` : ""}.`)
  if (empty.length) out(`Fill in: ${empty.join(", ")}.`)
  if (!profile.hours) out(`Add opening hours, for example "hours": { "mo": ["09:00-17:00"], "sa": ["10:00-14:00"], "su": [] } (an empty list means closed).`)
}

export async function seoCommand(sub: string | undefined, target: string | undefined, args: SeoArgs) {
  const dir = resolve(args.project)
  if (sub === "schema") {
    const profile = await business(dir, true)
    const schema = generateLocalBusinessSchema(profile!)
    if (args.json) return out(JSON.stringify(schema, null, 2))
    const { framework, label } = await detectFramework(dir)
    const snippet = schemaSnippet(schema, framework)
    out(`# ${snippet.file}${framework === "unknown" ? "" : ` (${label})`}\n\n${snippet.code}\n${snippet.note}`)
    const missing = missingForSchema(profile!)
    if (missing.length) err(`add these to ${CONFIG_FILE} for richer results: ${missing.join(", ")}`)
    return
  }
  if (sub === "check") {
    if (!target) return err("missing URL. Example: awning seo check example.com")
    const [facts, profile] = await Promise.all([page(target, args), business(dir, false)])
    const report = checkNap(facts, profile)
    out(args.json ? JSON.stringify(report, null, 2) : napToMarkdown(report, args.lang))
    if (!report.consistent) process.exitCode = 1
    return
  }
  if (sub === "sitemap") {
    const profile = await business(dir, false)
    const site = target ?? profile?.url
    if (!site) return err("missing site URL. Example: awning seo sitemap https://example.com --paths /about,/contact")
    const { framework, label } = await detectFramework(dir)
    const files = sitemapSnippets(site.startsWith("http") ? site : `https://${site}`, args.paths, framework)
    if (args.json) return out(JSON.stringify(files, null, 2))
    return out(files.map((f) => `# ${f.file}${framework === "unknown" ? "" : ` (${label})`}\n\n${f.code}\n${f.note}`).join("\n\n"))
  }
  if (sub === "gbp") return out(gbpChecklist(args.lang, await business(dir, false)))
  err(`unknown seo command "${sub ?? ""}". Use: schema, check, sitemap, gbp`)
  process.exit(2)
}
