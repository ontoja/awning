import { resolve } from "node:path"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { z } from "zod"
import { runAudit } from "../core/run.ts"
import type { AuditResult } from "../core/types.ts"
import { detectFramework } from "../frameworks/detect.ts"
import { buildFixPlan, planToMarkdown } from "../frameworks/plan.ts"
import { VERSION } from "../version.ts"
import { fetchPage } from "../core/run.ts"
import { businessSchema, loadConfig } from "../seo/profile.ts"
import type { BusinessProfile } from "../seo/profile.ts"
import { profileFromFacts, readPageFacts } from "../seo/page.ts"
import { generateLocalBusinessSchema, missingForSchema } from "../seo/schema.ts"
import { schemaSnippet, sitemapSnippets } from "../seo/snippets.ts"
import { checkNap, napToMarkdown } from "../seo/nap.ts"
import { gbpChecklist } from "../seo/gbp.ts"

async function profileFor(business: BusinessProfile | undefined, projectDir: string | undefined): Promise<{ ok: true; profile: BusinessProfile | null } | { ok: false; message: string }> {
  if (business) return { ok: true, profile: business }
  if (!projectDir) return { ok: true, profile: null }
  const loaded = await loadConfig(resolve(projectDir))
  if (!loaded) return { ok: true, profile: null }
  if (!loaded.ok) return { ok: false, message: `${loaded.path} is invalid: ${loaded.errors.join("; ")}` }
  return { ok: true, profile: loaded.config.business ?? null }
}

const text = (value: string) => ({ content: [{ type: "text" as const, text: value }] })
const failure = (value: string) => ({ content: [{ type: "text" as const, text: value }], isError: true })

export function auditToMarkdown(result: AuditResult, verbose = false): string {
  const lines = [`# Audit of ${result.url}`, "", `Score ${result.score}/100 (${result.grade}). ${result.summary}`, ""]
  lines.push(result.categories.map((c) => `${c.label} ${c.score}`).join(" · "))
  for (const status of verbose ? (["fail", "warn", "pass", "info"] as const) : (["fail", "warn"] as const)) {
    const checks = result.checks.filter((c) => c.status === status)
    if (!checks.length) continue
    lines.push("", `## ${status}`)
    for (const c of checks) lines.push(`- **${c.title}** (\`${c.id}\`, ${c.category}): ${c.finding}${c.fix ? ` Fix: ${c.fix}` : ""}`)
  }
  const tech = [result.tech.generator, result.tech.builder].filter(Boolean)
  if (tech.length) lines.push("", `Detected: ${tech.join(", ")}`)
  return lines.join("\n")
}

const auditInput = {
  url: z.string().describe("Site address, for example example.com or https://example.com/page"),
  lang: z.enum(["en", "pl"]).optional().describe("Language of findings and fixes. Default en."),
  allowLocal: z.boolean().optional().describe("Allow localhost, private IPs and ports, for a local dev server"),
  browser: z.boolean().optional().describe("Also scan accessibility in headless Chromium with axe-core. Needs playwright and axe-core installed."),
}

export function createServer(): McpServer {
  const server = new McpServer({ name: "awning", version: VERSION })

  server.registerTool(
    "audit_site",
    {
      title: "Audit a website",
      description:
        "Audit a small business website the way a customer and Google see it: security, mobile, speed, SEO, contact details, privacy (GDPR) and accessibility. Returns the score and every failed or warned check with a plain-language fix.",
      inputSchema: { ...auditInput, format: z.enum(["markdown", "json"]).optional().describe("markdown (default, compact) or json (full result)"), verbose: z.boolean().optional().describe("Also list passed and info checks") },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url, lang, allowLocal, browser, format, verbose }) => {
      const out = await runAudit(url, { lang: lang ?? "en", allowLocal: allowLocal ?? false, browser: browser ?? false })
      if (!out.ok) return failure(`Audit failed (${out.reason}): ${out.message}`)
      return text(format === "json" ? JSON.stringify(out.result, null, 2) : auditToMarkdown(out.result, verbose ?? false))
    },
  )

  server.registerTool(
    "detect_framework",
    {
      title: "Detect the site's framework",
      description: "Detect whether a project folder is Next.js (App or Pages Router), Astro, static HTML or a WordPress theme, and list the key files to edit.",
      inputSchema: { projectDir: z.string().describe("Absolute path to the project folder") },
      annotations: { readOnlyHint: true },
    },
    async ({ projectDir }) => text(JSON.stringify(await detectFramework(resolve(projectDir)), null, 2)),
  )

  server.registerTool(
    "get_fix_plan",
    {
      title: "Get a fix plan",
      description:
        "Audit a site and turn the findings into a fix plan for its framework, grouped into code, content and hosting changes and ordered by severity. Show the plan to the user and get approval before changing any code.",
      inputSchema: { ...auditInput, projectDir: z.string().optional().describe("Absolute path to the site's source code, used to pick framework-specific instructions") },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url, lang, allowLocal, browser, projectDir }) => {
      const [out, detection] = await Promise.all([
        runAudit(url, { lang: lang ?? "en", allowLocal: allowLocal ?? false, browser: browser ?? false }),
        projectDir ? detectFramework(resolve(projectDir)) : Promise.resolve(null),
      ])
      if (!out.ok) return failure(`Audit failed (${out.reason}): ${out.message}`)
      const plan = buildFixPlan(out.result, detection)
      const files = detection?.files.length ? `\n\nKey files: ${detection.files.join(", ")}` : ""
      return text(planToMarkdown(plan) + files)
    },
  )

  const sourceInput = {
    business: businessSchema.optional().describe("Business profile. Omit it to read the business section of awning.config.json in projectDir."),
    projectDir: z.string().optional().describe("Absolute path to the site's source code, used to read awning.config.json and detect the framework"),
  }

  server.registerTool(
    "extract_business_profile",
    {
      title: "Extract a business profile from a site",
      description:
        "Read a live site and return the business details it shows (name, schema.org type, phone, email, structured address, opening hours) as a profile for the business section of awning.config.json. Ask the user to confirm and complete it before saving.",
      inputSchema: { url: auditInput.url, allowLocal: auditInput.allowLocal },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url, allowLocal }) => {
      const page = await fetchPage(url, { allowLocal: allowLocal ?? false })
      if (!page.ok) return failure(`Could not read the site (${page.reason}): ${page.message}`)
      const facts = readPageFacts(page.html, page.url)
      return text(JSON.stringify({ profile: profileFromFacts(facts), alsoOnPage: { phones: facts.phones, emails: facts.emails, address: facts.address } }, null, 2))
    },
  )

  server.registerTool(
    "generate_local_business_schema",
    {
      title: "Generate LocalBusiness JSON-LD",
      description:
        "Generate schema.org LocalBusiness JSON-LD with the most specific subtype (HairSalon, AutoRepair, Dentist and so on) and a ready-to-paste snippet for the site's framework, with the file to put it in.",
      inputSchema: sourceInput,
      annotations: { readOnlyHint: true },
    },
    async ({ business, projectDir }) => {
      const source = await profileFor(business, projectDir)
      if (!source.ok) return failure(source.message)
      if (!source.profile) return failure("No business profile. Pass business, or create awning.config.json in projectDir (awning init).")
      const schema = generateLocalBusinessSchema(source.profile)
      const detection = projectDir ? await detectFramework(resolve(projectDir)) : null
      const snippet = schemaSnippet(schema, detection?.framework ?? "html")
      const missing = missingForSchema(source.profile)
      return text(
        [`File: ${snippet.file}${detection ? ` (${detection.label})` : ""}`, "", "```", snippet.code.trimEnd(), "```", "", snippet.note, missing.length ? `\nMissing for richer results: ${missing.join(", ")}` : ""].join("\n"),
      )
    },
  )

  server.registerTool(
    "check_nap",
    {
      title: "Check NAP consistency",
      description:
        "Check that the business name, address and phone (NAP), email and opening hours match between the business profile, the visible page and the page's schema.org data. Without a profile it compares the page with its own schema.org data.",
      inputSchema: { url: auditInput.url, lang: auditInput.lang, allowLocal: auditInput.allowLocal, ...sourceInput, format: z.enum(["markdown", "json"]).optional() },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url, lang, allowLocal, business, projectDir, format }) => {
      const source = await profileFor(business, projectDir)
      if (!source.ok) return failure(source.message)
      const page = await fetchPage(url, { lang: lang ?? "en", allowLocal: allowLocal ?? false })
      if (!page.ok) return failure(`Could not read the site (${page.reason}): ${page.message}`)
      const report = checkNap(readPageFacts(page.html, page.url), source.profile)
      return text(format === "json" ? JSON.stringify(report, null, 2) : napToMarkdown(report, lang ?? "en"))
    },
  )

  server.registerTool(
    "get_sitemap_files",
    {
      title: "Get sitemap and robots.txt files",
      description: "Return sitemap and robots.txt files the native way for the framework: app/sitemap.ts in Next.js, @astrojs/sitemap in Astro, static files for HTML, built-in sitemap for WordPress.",
      inputSchema: { siteUrl: z.string().describe("Public site address, for example https://example.com"), paths: z.array(z.string()).optional().describe("Page paths such as /about"), projectDir: sourceInput.projectDir },
      annotations: { readOnlyHint: true },
    },
    async ({ siteUrl, paths, projectDir }) => {
      const detection = projectDir ? await detectFramework(resolve(projectDir)) : null
      const files = sitemapSnippets(siteUrl.startsWith("http") ? siteUrl : `https://${siteUrl}`, paths ?? [], detection?.framework ?? "html")
      return text(files.map((f) => `File: ${f.file}\n\n\`\`\`\n${f.code.trimEnd()}\n\`\`\`\n\n${f.note}`).join("\n\n"))
    },
  )

  server.registerTool(
    "get_gbp_checklist",
    {
      title: "Google Business Profile checklist",
      description: "Return a checklist for setting up or improving the client's Google Business Profile, with the exact NAP details to use. There is no Google API access: the client or freelancer does these steps by hand.",
      inputSchema: { lang: auditInput.lang, ...sourceInput },
      annotations: { readOnlyHint: true },
    },
    async ({ lang, business, projectDir }) => {
      const source = await profileFor(business, projectDir)
      if (!source.ok) return failure(source.message)
      return text(gbpChecklist(lang ?? "en", source.profile))
    },
  )

  return server
}

export async function startStdioServer(): Promise<void> {
  await createServer().connect(new StdioServerTransport())
}
