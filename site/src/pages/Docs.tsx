import { useEffect, useState, type ReactNode } from "react"
import { CodeBlock, PageHeader } from "../components/layout.tsx"
import { CopyPromptButton, INSTALL_PROMPT } from "../components/ui.tsx"
import { ISSUES, REPO, to } from "../site.ts"

const sections = [
  ["quick-start", "Quick start"],
  ["claude-code", "Claude Code plugin"],
  ["mcp", "MCP server"],
  ["ai", "Install with AI"],
  ["audit", "Audit a site"],
  ["browser", "Browser scan and PageSpeed"],
  ["ci", "Use it in CI"],
  ["fix", "Fix plan"],
  ["local-seo", "Local SEO"],
  ["brief", "Brief and site plan"],
  ["report", "Handover report"],
  ["files", "Project files"],
  ["library", "Use it as a library"],
  ["privacy", "Privacy and requirements"],
] as const

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line pt-12 pb-4 first:border-t-0 first:pt-0">
      <h2 className="text-3xl font-semibold tracking-[-0.035em] sm:text-[34px]">{title}</h2>
      <div className="mt-5 space-y-4 text-[16.5px] leading-relaxed text-dim [&_strong]:font-medium [&_strong]:text-paper">{children}</div>
    </section>
  )
}

function C({ children }: { children: ReactNode }) {
  return <code className="rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.88em] text-paper/90">{children}</code>
}

function Table({ head, rows }: { head: [string, string]; rows: [ReactNode, ReactNode][] }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-[14px] border border-line">
      <table className="w-full min-w-[520px] text-left text-[15px]">
        <thead className="bg-white/[0.03] text-paper">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">{head[0]}</th>
            <th scope="col" className="px-4 py-3 font-medium">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b], i) => (
            <tr key={i} className="border-t border-line align-top">
              <td className="px-4 py-3 whitespace-nowrap">{a}</td>
              <td className="px-4 py-3">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function useActive() {
  const [active, setActive] = useState<string>(sections[0][0])
  useEffect(() => {
    const seen = new Map<string, boolean>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting)
        const first = sections.find(([id]) => seen.get(id))
        if (first) setActive(first[0])
      },
      { rootMargin: "-80px 0px -60% 0px" },
    )
    for (const [id] of sections) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [])
  return active
}

export default function Docs() {
  const active = useActive()
  return (
    <>
      <PageHeader eyebrow="Documentation" title="Everything Awning can do." lead="Install it, audit a site, fix what it finds and hand the client a report. Every command, option and file, on one page." />
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 lg:grid-cols-[220px_1fr] lg:gap-16 sm:py-20">
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24">
            <p className="font-mono text-xs tracking-wide text-white/60">On this page</p>
            <ul className="mt-4 space-y-1 border-l border-line text-sm">
              {sections.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} aria-current={active === id ? "location" : undefined} className="-ml-px block border-l border-transparent py-1 pl-4 text-dim transition hover:text-paper aria-[current=location]:border-paper aria-[current=location]:text-paper">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <article className="min-w-0 max-w-3xl space-y-8">
          <Section id="quick-start" title="Quick start">
            <p>Awning needs <strong>Node.js 22.18 or newer</strong>. Run an audit without installing anything:</p>
            <CodeBlock code="npx @awninghq/cli audit example.com" />
            <p>Or install it once and use the short <C>awning</C> command everywhere:</p>
            <CodeBlock code={"npm i -g @awninghq/cli\nawning audit example.com"} />
            <p>Findings come in English by default. Add <C>--lang pl</C> for Polish.</p>
          </Section>

          <Section id="claude-code" title="Claude Code plugin">
            <p>The plugin adds five skills and the MCP server to Claude Code. In Claude Code, run:</p>
            <CodeBlock code={"/plugin marketplace add ontoja/awning\n/plugin install awning@awning"} />
            <p>Then ask in plain words, for example “audit my client's site”, “fix what the audit found”, “set up local SEO”, “plan a site from these call notes” or “make the handover report”.</p>
            <Table
              head={["Skill", "What it does"]}
              rows={[
                [<C>awning-audit</C>, "Audits a site and explains the results."],
                [<C>awning-fix</C>, "Detects the framework, shows a fix plan grouped into code, content and hosting work, edits code only after you approve, then re-audits your dev server."],
                [<C>awning-local-seo</C>, "Builds the business profile, adds schema.org LocalBusiness data, fixes name, address and phone mismatches, sets up the sitemap and a Google Business Profile checklist."],
                [<C>awning-brief</C>, "Sends the client a questionnaire or interviews you, then builds a site plan with pages, SEO titles and copy drafts."],
                [<C>awning-handoff</C>, "Writes a branded before-and-after report for the client, as HTML and PDF."],
              ]}
            />
          </Section>

          <Section id="mcp" title="MCP server">
            <p>The same tools work in Cursor, Claude Desktop, Windsurf, VS Code and any other MCP client. Add this to the client's MCP configuration:</p>
            <CodeBlock label="mcp.json" code={'{\n  "mcpServers": {\n    "awning": { "command": "npx", "args": ["-y", "@awninghq/cli", "mcp"] }\n  }\n}'} />
            <p>
              13 tools: <C>audit_site</C>, <C>get_fix_plan</C>, <C>detect_framework</C>, <C>extract_business_profile</C>, <C>generate_local_business_schema</C>, <C>check_nap</C>, <C>get_sitemap_files</C>, <C>get_gbp_checklist</C>, <C>create_brief_form</C>, <C>import_brief</C>, <C>build_site_plan</C>, <C>save_site_plan</C> and <C>render_report</C>.
            </p>
          </Section>

          <Section id="ai" title="Install with AI">
            <p>Paste this prompt into Claude Code, Cursor or any agent that can run commands. It checks Node, installs the plugin or the MCP server, runs a first audit and asks before changing anything outside its own configuration.</p>
            <CopyPromptButton className="mt-2" />
            <pre tabIndex={0} aria-label="Install prompt" className="mt-4 max-h-80 overflow-auto rounded-[14px] border border-white/[0.07] bg-black/50 p-5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-paper/80 [overflow-wrap:anywhere]">{INSTALL_PROMPT}</pre>
          </Section>

          <Section id="audit" title="Audit a site">
            <p>
              The audit runs <a href={to("/checks/")} className="text-paper underline decoration-white/30 underline-offset-4 hover:decoration-white">46 checks in seven areas</a> using only the page's HTML and headers. It needs no browser and no API key, and it scores the site from 0 to 100.
            </p>
            <CodeBlock code={"awning audit example.com\nawning audit localhost:3000 --allow-local\nawning audit example.com --lang pl --save"} />
            <Table
              head={["Option", "What it does"]}
              rows={[
                [<C>--lang &lt;en|pl&gt;</C>, "Language of findings and fixes."],
                [<C>--json</C>, "Full result as JSON."],
                [<C>--verbose</C>, "Also list checks that passed."],
                [<C>--fail-under &lt;n&gt;</C>, "Exit with code 1 when the score is below n, for CI."],
                [<C>--allow-local</C>, "Audit localhost, private IPs and ports."],
                [<C>--browser</C>, "Also scan accessibility and colour contrast in headless Chromium with axe-core."],
                [<C>--project &lt;dir&gt;</C>, "Source folder for fix-plan (default: current folder)."],
                [<C>--save</C>, "Save the result to .awning/audits."],
              ]}
            />
          </Section>

          <Section id="browser" title="Browser scan and PageSpeed">
            <p>The browser scan runs axe-core in headless Chromium and adds colour contrast and other checks that need a rendered page. It needs two optional packages:</p>
            <CodeBlock code={"npm i -D playwright axe-core\nnpx playwright install chromium"} />
            <p>
              For Google's Lighthouse score and Core Web Vitals, set a free{" "}
              <a href="https://developers.google.com/speed/docs/insights/v5/get-started" className="text-paper underline decoration-white/30 underline-offset-4 hover:decoration-white">PageSpeed Insights API key</a> as <C>AWNING_PSI_KEY</C>. The audit then adds a PageSpeed check to the speed score.
            </p>
            <CodeBlock code="AWNING_PSI_KEY=your-key awning audit example.com" />
          </Section>

          <Section id="ci" title="Use it in CI">
            <p>Fail a build when a staging site drops below a score:</p>
            <CodeBlock label=".github/workflows/audit.yml" code={"- run: npx @awninghq/cli audit https://staging.client-site.com --fail-under 80"} />
          </Section>

          <Section id="fix" title="Fix plan">
            <p>
              <C>fix-plan</C> audits a site and matches every finding to the framework in your project folder: <strong>Next.js, Astro, static HTML or WordPress</strong>. The plan is split into code changes, content the client has to send and hosting settings.
            </p>
            <CodeBlock code="awning fix-plan localhost:3000 --allow-local --project ." />
            <p>In Claude Code, the <C>awning-fix</C> skill applies the plan after you approve it, saves an audit before and after, and writes the list of changes for the report.</p>
          </Section>

          <Section id="local-seo" title="Local SEO">
            <p>Start with the business profile. This creates <C>awning.config.json</C> with what the site already shows:</p>
            <CodeBlock code="awning init https://client-site.com" />
            <p>Fill in what is missing (type, address, phone, opening hours), then:</p>
            <Table
              head={["Command", "What it does"]}
              rows={[
                [<C>awning seo schema</C>, "schema.org LocalBusiness JSON-LD with the most specific type (HairSalon, AutoRepair, Dentist…), as a snippet for Next.js, Astro, HTML or a WordPress child theme."],
                [<C>awning seo check &lt;url&gt;</C>, "Checks that name, address, phone, email and hours match between the config, the page and its schema.org data. Exits with 1 on mismatches."],
                [<C>awning seo sitemap [url]</C>, "Sitemap and robots.txt, the native way for the framework. Add pages with --paths /about,/contact."],
                [<C>awning seo gbp</C>, "Google Business Profile checklist with the exact details to use."],
              ]}
            />
            <p>Business types are recognised from schema.org names or plain English and Polish words, so <C>"type": "hair salon"</C> and <C>"type": "fryzjer"</C> both give <C>HairSalon</C>.</p>
          </Section>

          <Section id="brief" title="Brief and site plan">
            <CodeBlock code={'awning brief form --lang en --name "Joe\'s Garage" --type "car repair"'} />
            <p>This writes one HTML file to send to the client. It works offline, saves answers in the browser as the client types, and asks extra questions for the trade: a menu for a restaurant, a booking system for a salon, a service area for a plumber. The client sends back a <C>.json</C> file or pastes the answers into an email.</p>
            <CodeBlock code={"awning brief import answers.json\nawning brief plan"} />
            <p><C>brief plan</C> writes the pages chosen for the trade and goals, sections with their purpose, SEO titles and descriptions, materials to collect and open questions. In Claude Code, the <C>awning-brief</C> skill also writes copy drafts for every section.</p>
          </Section>

          <Section id="report" title="Handover report">
            <p>Save an audit before you start work:</p>
            <CodeBlock code="awning audit https://client-site.com --save" />
            <p>When the work is done:</p>
            <CodeBlock code="awning report https://client-site.com --pdf" />
            <p>This audits the site again and writes <C>awning-report.html</C>, plus a PDF when Playwright is installed. The report shows the score before and after, every area, what was done, what is worth doing next, a launch checklist and care instructions, with your name, logo and colour.</p>
            <CodeBlock label="awning.config.json" code={'{\n  "freelancer": {\n    "name": "Sam Rivers",\n    "url": "https://samrivers.example",\n    "email": "sam@samrivers.example",\n    "logo": "logo.svg",\n    "color": "#c2410c"\n  }\n}'} />
          </Section>

          <Section id="files" title="Project files">
            <p>Each step saves its output in the client's project, so the next step picks it up. Commit what you want to keep.</p>
            <Table
              head={["File", "Written by"]}
              rows={[
                [<C>awning.config.json</C>, "awning init: business profile, and your details in the freelancer section."],
                [<C>.awning/audits/*.json</C>, "awning audit --save, and the awning-fix skill before and after fixes."],
                [<C>.awning/brief.json</C>, "awning brief import."],
                [<C>.awning/site-plan.md</C>, "awning brief plan, also as site-plan.json."],
                [<C>.awning/changes.md</C>, "What was done, one item per line. The awning-fix skill writes it."],
                [<C>.awning/next-steps.md</C>, "What is worth doing next, for the report."],
                [<C>.awning/instructions.md</C>, "Care instructions for the owner, for the report."],
              ]}
            />
          </Section>

          <Section id="library" title="Use it as a library">
            <CodeBlock code={'import { runAudit, localize } from "@awninghq/cli"\n\nconst out = await runAudit("example.com", { lang: "en" })\nif (out.ok) console.log(out.result.score, out.result.checks)'} />
            <p>Results keep language-neutral data, so <C>localize(result, "pl")</C> re-renders the same audit in another language.</p>
          </Section>

          <Section id="privacy" title="Privacy and requirements">
            <p>Awning runs on your machine. It has no account and no telemetry. An audit sends requests only to the site you audit, and to Google's PageSpeed Insights API when you set a key. Node.js 22.18 or newer runs it on macOS, Linux and Windows.</p>
            <p>
              Found a bug or missing a check? <a href={ISSUES} className="text-paper underline decoration-white/30 underline-offset-4 hover:decoration-white">Open an issue</a>. New checks, framework recipes and translations are the most useful contributions, and the <a href={`${REPO}#development`} className="text-paper underline decoration-white/30 underline-offset-4 hover:decoration-white">development guide</a> takes two minutes.
            </p>
          </Section>
        </article>
      </div>
    </>
  )
}
