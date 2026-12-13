# Awning v0.1 specification

Awning is an open source toolkit for freelancers who build websites for small local businesses. It covers the whole job: turning a client brief into a site plan, auditing the site, fixing local SEO, and handing the finished site over with a client-ready report.

It ships as one npm package (`awning`) with a library, a CLI and an MCP server, plus a Claude Code plugin whose skills drive the workflow.

Status: draft from the requirements interview on 2026-12-13, waiting for approval.

## 1. Scope and constraints

- **Audience:** freelancers and small agencies building sites for local businesses (hairdressers, mechanics, restaurants, clinics). Worldwide, English first.
- **Languages:** everything in English (README, CLI, skills, docs). Client-facing output (audit findings, reports, brief form) in English and Polish, selected with `--lang en|pl` or `language` in the config. The message catalog is built so more languages can be added by contributors.
- **Sites supported:** any public URL for the audit. Framework-aware fixes from day one for Next.js (App and Pages Router), Astro, plain HTML and WordPress (theme files and plugin settings guidance, no database edits).
- **Runtime:** Node 20 or newer, TypeScript, ESM. No headless browser required for the default path.
- **Hard constraints:** works offline-first and locally, no telemetry, no account, no paid API required. The optional PageSpeed Insights key is free.
- **Failure tolerance:** an unreachable site, a blocked fetch or a missing PSI key must give a clear message and a partial result, never a crash.

## 2. Origin of the audit engine

The engine is extracted from the WebPulse audit (`src/lib/audit`, about 3,500 lines, 47 checks in 6 categories, fetch and HTML parsing only, with tests).

- Awning becomes the public home of the engine.
- WebPulse keeps its own copy of the code and syncs it by hand. A small diff script (kept in the WebPulse repo, not here) shows drift between the two.
- The WebPulse sales funnel (offers, discount codes, emails, lead finding, outreach letters, Supabase) stays private and is not part of Awning.
- Extraction work: move all hardcoded Polish strings into `en` and `pl` message catalogs keyed by check id, drop the WebPulse offer and teaser logic, make the SSRF guard configurable so local dev URLs can be audited with `--allow-local`.

## 3. Package layout

```text
awning/
  src/
    core/        audit engine: fetch, parse, checks, signals, score
    a11y/        static accessibility checks, optional axe-core runner
    psi/         optional PageSpeed Insights client
    seo/         LocalBusiness JSON-LD, NAP consistency, sitemap and robots helpers
    brief/       brief schema, client questionnaire generator, site plan builder
    report/      HTML report renderer, optional PDF export
    frameworks/  detection and fix recipes for Next.js, Astro, HTML, WordPress
    i18n/        en and pl message catalogs
    cli/         awning command
    mcp/         stdio MCP server
  plugin/        Claude Code plugin: skills, commands, .mcp.json
  .claude-plugin/marketplace.json
  site/          project page for GitHub Pages
  docs/
  test/
```

One published package keeps installation to one line: `npx @awninghq/cli audit example.com` (npm refused the name `awning` as too similar to an existing package, and the `awning` scope is taken). The plugin's `.mcp.json` runs `npx -y @awninghq/cli mcp`.

## 4. Data model

| Entity | What it holds | Notes |
| --- | --- | --- |
| `AuditResult` | url, score, grade, categories, checks, timing, detected tech, optional PSI metrics | Based on the WebPulse type, `version: 2`. Adds the `accessibility` category. |
| `AuditCheck` | id, category, status (pass, warn, fail, info), weight, message keys, fix hint, framework fix recipe id | Text comes from the catalog, not the engine. |
| `BusinessProfile` | name, address, phone, email, hours, services, area served, social links, geo | Single source for JSON-LD, NAP checks and the report. |
| `Brief` | goals, audience, services, competitors, tone, must-have pages, assets still missing | Built from interview, pasted notes, questionnaire JSON or an existing site. |
| `SitePlan` | sitemap, sections per page, copy drafts, SEO title and description per page, checklist of assets to collect | Output of the brief module. |
| `HandoffReport` | before and after audits, list of changes, client instructions, launch checklist, freelancer branding | Rendered to HTML and PDF. |
| `awning.config.json` | freelancer branding (name, logo, colour, contact), language, BusinessProfile, PSI key reference | Lives in the client project. Secrets only through environment variables. |

History: audit results are saved to `.awning/audits/<timestamp>.json` in the project so the handoff report can compare before and after. Nothing is sent anywhere.

## 5. Modules and workflows

### 5.1 Audit

1. `awning audit <url>` fetches the page, robots.txt, sitemap and a few assets, runs all checks and prints a score with the top problems.
2. Categories: security, mobile, speed, SEO, contact, privacy (GDPR and cookies), accessibility.
3. Speed: built-in fetch checks by default. With `AWNING_PSI_KEY` set, it adds Core Web Vitals and the Lighthouse performance score from PageSpeed Insights.
4. Accessibility: static checks by default (form labels, heading order, link and button names, lang, alt text). With `--browser`, it runs axe-core in Playwright and adds contrast checks. Playwright is an optional peer dependency.
5. Flags: `--json`, `--lang`, `--fail-under <score>` for CI, `--allow-local`, `--browser`, `--save`.

### 5.2 Fix (in Claude Code)

1. The `awning-fix` skill reads the latest audit and detects the framework.
2. It shows a fix plan grouped by severity and category.
3. It changes code only after the user approves the whole plan or a category.
4. After the fixes it re-runs the audit and shows before and after.

### 5.3 Local SEO

- Generates `LocalBusiness` JSON-LD (correct subtype, for example `HairSalon` or `AutoRepair`) from `BusinessProfile` and inserts it the right way for the detected framework.
- Checks NAP consistency between the page, the JSON-LD and the config.
- Generates or fixes sitemap and robots.txt.
- Prints a Google Business Profile checklist (categories, hours, photos, posts, review link). There is no API integration with Google Business.

### 5.4 Brief to site plan

Four inputs, all producing the same `Brief`:

1. Interview: the `awning-brief` skill asks the freelancer structured questions in Claude Code.
2. Pasted notes: emails, call notes or transcripts, from which Claude extracts the facts and lists what is missing.
3. Client questionnaire: `awning brief form` generates a single self-contained HTML file to send to the client. It works offline and exports answers as JSON that `awning brief import` reads.
4. Existing site: audits the client's current site and extracts services, contact data and copy worth keeping.

Output: a `SitePlan` saved as Markdown and JSON in the project.

### 5.5 Handoff

- `awning report` renders a single-file HTML report with the freelancer's logo and colours: before and after scores, what changed, how to edit content, launch checklist.
- PDF: exported with Playwright when installed, otherwise the HTML has print styles for Save as PDF.
- Client-facing text in English or Polish.

## 6. Interfaces

### CLI

`awning audit`, `awning fix-plan`, `awning seo schema`, `awning seo check`, `awning brief form`, `awning brief import`, `awning report`, `awning mcp`, `awning init` (creates `awning.config.json`).

### MCP tools

`audit_site`, `get_fix_plan`, `generate_local_business_schema`, `check_nap`, `create_brief_form`, `import_brief`, `render_report`.

### Claude Code plugin

Skills: `awning-audit`, `awning-fix`, `awning-local-seo`, `awning-brief`, `awning-handoff`. Installed from the repo's own marketplace: `/plugin marketplace add <owner>/awning`.

## 7. Non-functional requirements

- **Performance:** a default audit finishes in under 10 seconds on a normal site. Timeouts per request, a size cap on HTML, a redirect cap (inherited from WebPulse).
- **Security:** SSRF guard on by default, local addresses only with `--allow-local`. No secrets in config files. Generated HTML escapes all site-derived content.
- **Privacy:** no telemetry, no external calls except the audited site and, when enabled, PageSpeed Insights.
- **Testing:** the ported WebPulse tests, HTML fixtures per check, snapshot tests for reports and the questionnaire, CLI smoke tests. GitHub Actions on Node 20, 22 and 26.
- **Code style:** no code comments (project owner preference). Commit messages in English.
- **License:** MIT.

## 8. Launch

- README with a terminal demo GIF (audit, fix plan, before and after), a sample report and a one-line install.
- Project page on GitHub Pages. A custom domain only after explicit approval, since it costs money.
- Launch post drafts for X, Reddit (r/ClaudeAI, r/webdev), Hacker News and Product Hunt. The author publishes them.
- Submissions to awesome lists were not selected for v0.1.

## 9. Trade-offs and assumptions

**Out of scope for v0.1:** lead finding and outreach, pricing and offers, sending emails, hosting and deployment, multi-page crawling (one URL per run, several URLs allowed), Google Business API, WordPress database changes, languages other than English and Polish.

**Assumptions:**

| Assumption | Confidence |
| --- | --- |
| The WebPulse engine can be extracted without Cloudflare-specific APIs, since it uses standard `fetch` | High |
| Freelancers will use Claude Code skills, not only the CLI | Medium |
| One package with library, CLI and MCP is easier to adopt than several packages | High |
| WordPress fixes are useful even without database access | Medium |
| PSI free quota is enough for individual freelancers | High |

**Cost and risks:**

- Everything ships in one v0.1: four modules, CLI, MCP and four frameworks. This is the largest risk: weeks without a public release and no early feedback. Mitigation: internal milestones (engine and CLI, MCP and plugin, local SEO, brief, handoff, launch), each one tested and committed, with the public announcement only at the end.
- Two copies of the engine (Awning and WebPulse) can drift apart. Mitigation: the diff script and keeping check ids stable.
- Static accessibility checks miss contrast and dynamic issues. The report must say so when `--browser` was not used.

**Rollback:** each milestone lives on `main` in small commits. WebPulse is not affected, because it keeps its own copy.

## 10. Open items before coding

- GitHub account or organisation for the repository.
- npm account for publishing `awning` (the author logs in, Claude never handles the password).
- GitHub CLI (`gh`) is not installed yet. Claude installs it with Homebrew and the author runs `gh auth login`.
