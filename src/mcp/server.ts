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
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildBriefForm } from "../brief/form.ts"
import { importBrief, validateBrief } from "../brief/import.ts"
import { buildSitePlan, sitePlanToMarkdown } from "../brief/plan.ts"
import { loadBrief, saveBrief, saveSitePlan } from "../brief/store.ts"
import { briefSchema, sitePlanSchema } from "../brief/types.ts"
import { saveAudit } from "../report/history.ts"
import { buildReport } from "../report/build.ts"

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
      inputSchema: {
        ...auditInput,
        format: z.enum(["markdown", "json"]).optional().describe("markdown (default, compact) or json (full result)"),
        verbose: z.boolean().optional().describe("Also list passed and info checks"),
        saveTo: z.string().optional().describe("Absolute path of the client project. Saves the result in .awning/audits for the before and after report."),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url, lang, allowLocal, browser, format, verbose, saveTo }) => {
      const out = await runAudit(url, { lang: lang ?? "en", allowLocal: allowLocal ?? false, browser: browser ?? false })
      if (!out.ok) return failure(`Audit failed (${out.reason}): ${out.message}`)
      const saved = saveTo ? `\n\nSaved to ${await saveAudit(resolve(saveTo), out.result)}` : ""
      return text((format === "json" ? JSON.stringify(out.result, null, 2) : auditToMarkdown(out.result, verbose ?? false)) + saved)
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

  server.registerTool(
    "create_brief_form",
    {
      title: "Create a client questionnaire",
      description:
        "Write a single offline HTML questionnaire to send to the client. Common questions plus questions for the client's industry. The client sends back a .json file or pasted text, which import_brief reads. Uses the freelancer branding from awning.config.json when present.",
      inputSchema: {
        projectDir: z.string().describe("Absolute path of the folder to write the form into, usually the client project"),
        lang: auditInput.lang,
        businessName: z.string().optional(),
        businessType: z.string().optional().describe("For example hair salon, plumber, fryzjer. Picks the industry questions."),
        fileName: z.string().optional().describe("Default: brief-form.html"),
      },
    },
    async ({ projectDir, lang, businessName, businessType, fileName }) => {
      const dir = resolve(projectDir)
      const config = await loadConfig(dir)
      const cfg = config?.ok ? config.config : null
      const { html } = buildBriefForm({ lang: lang ?? cfg?.lang ?? "en", businessName: businessName ?? cfg?.business?.name, businessType: businessType ?? cfg?.business?.type, freelancer: cfg?.freelancer ?? null })
      const path = join(dir, (fileName ?? "brief-form.html").replace(/[\\/]/g, "_"))
      await writeFile(path, html)
      return text(`Wrote ${path}. Send it to the client by email. It works offline and saves answers in the browser as they type.`)
    },
  )

  server.registerTool(
    "import_brief",
    {
      title: "Import or save a brief",
      description:
        "Save a brief to .awning/brief.json. Pass text with the client's questionnaire export (the .json file content or the pasted answers), or pass brief: a brief you built from an interview, pasted notes or the client's existing site. Returns the brief and the fields still missing.",
      inputSchema: {
        projectDir: z.string().describe("Absolute path to the client project"),
        text: z.string().optional().describe("Questionnaire export: file content or pasted answers"),
        brief: briefSchema.optional().describe("A brief built by Claude. source is interview, notes or site."),
      },
    },
    async ({ projectDir, text: input, brief }) => {
      const outcome = brief ? validateBrief(brief) : input ? importBrief(input) : { ok: false as const, errors: ["Pass text or brief."] }
      if (!outcome.ok) return failure(outcome.errors.join("\n"))
      const path = await saveBrief(resolve(projectDir), outcome.brief)
      return text(JSON.stringify({ saved: path, missing: outcome.brief.missing, brief: outcome.brief }, null, 2))
    },
  )

  server.registerTool(
    "build_site_plan",
    {
      title: "Build a site plan skeleton",
      description:
        "Build a site plan from the brief in .awning/brief.json: pages chosen for the industry and goals, sections with their purpose, SEO titles and descriptions, materials to collect and open questions. The copy fields are empty: write a draft for every section in the brief's language and tone, then call save_site_plan.",
      inputSchema: { projectDir: z.string().describe("Absolute path to the client project") },
      annotations: { readOnlyHint: true },
    },
    async ({ projectDir }) => {
      const brief = await loadBrief(resolve(projectDir))
      if (!brief) return failure("No valid .awning/brief.json. Call import_brief first.")
      return text(JSON.stringify({ brief, plan: buildSitePlan(brief) }, null, 2))
    },
  )

  server.registerTool(
    "save_site_plan",
    {
      title: "Save the site plan",
      description: "Validate and save the site plan, with the copy drafts filled in, to .awning/site-plan.json and .awning/site-plan.md.",
      inputSchema: { projectDir: z.string().describe("Absolute path to the client project"), plan: sitePlanSchema },
    },
    async ({ projectDir, plan }) => {
      const paths = await saveSitePlan(resolve(projectDir), plan)
      const empty = plan.pages.flatMap((p) => p.sections.filter((s) => !s.copy?.trim()).map((s) => `${p.slug}#${s.id}`))
      return text(`Saved ${paths.markdown} and ${paths.json}.${empty.length ? ` Sections without copy: ${empty.join(", ")}.` : ""}\n\n${sitePlanToMarkdown(plan).slice(0, 1500)}`)
    },
  )

  server.registerTool(
    "render_report",
    {
      title: "Render the client handover report",
      description:
        "Write a single-file HTML handover report for the client (and a PDF when Playwright is installed): score before and after from the audits in .awning/audits, what was done, what is worth doing next, a launch checklist, care instructions and the freelancer's branding from awning.config.json. Write changes, instructions and nextSteps in plain language for a business owner, in the report's language.",
      inputSchema: {
        projectDir: z.string().describe("Absolute path to the client project"),
        lang: auditInput.lang,
        changes: z.array(z.string()).optional().describe("What was done, one item each, for the client"),
        instructions: z.array(z.string()).optional().describe("How the client looks after the site: editing content, renewals, who to call"),
        nextSteps: z.array(z.string()).optional(),
        before: z.string().optional().describe("Audit JSON path for before (default: oldest saved)"),
        after: z.string().optional().describe("Audit JSON path for after (default: newest saved)"),
        pdf: z.boolean().optional(),
      },
    },
    async ({ projectDir, lang, changes, instructions, nextSteps, before, after, pdf }) => {
      const outcome = await buildReport({ dir: projectDir, lang, changes, instructions, nextSteps, before, after, pdf: pdf ?? false })
      if (!outcome.ok) return failure(outcome.message)
      const score = outcome.before ? `${outcome.before.score} → ${outcome.after.score}` : `${outcome.after.score}`
      const pdfLine = outcome.pdf ? (outcome.pdf.ok ? `\nPDF: ${outcome.pdf.path}` : `\nPDF not created: ${outcome.pdf.message}`) : ""
      return text(`Report: ${outcome.path} (score ${score}).${pdfLine}${outcome.before ? "" : "\nNo earlier audit was saved, so the report shows the current score only."}`)
    },
  )

  return server
}

export async function startStdioServer(): Promise<void> {
  await createServer().connect(new StdioServerTransport())
}
