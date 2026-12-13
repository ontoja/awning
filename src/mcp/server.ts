import { resolve } from "node:path"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { z } from "zod"
import { runAudit } from "../core/run.ts"
import type { AuditResult } from "../core/types.ts"
import { detectFramework } from "../frameworks/detect.ts"
import { buildFixPlan, planToMarkdown } from "../frameworks/plan.ts"
import { VERSION } from "../version.ts"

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

  return server
}

export async function startStdioServer(): Promise<void> {
  await createServer().connect(new StdioServerTransport())
}
