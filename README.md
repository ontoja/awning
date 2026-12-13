# Awning

Audit, fix and hand over small business websites.

[![CI](https://github.com/ontoja/awning/actions/workflows/ci.yml/badge.svg)](https://github.com/ontoja/awning/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/@awninghq/cli)](https://www.npmjs.com/package/@awninghq/cli) [![MIT](https://img.shields.io/badge/license-MIT-black)](LICENSE)

Awning is an open source toolkit for freelancers who build websites for local businesses: hair salons, plumbers, dentists, restaurants. It covers the whole job, from the client's brief to a report the client understands, and it works as a CLI, an MCP server and a Claude Code plugin.

![Awning audits a salon site, prints its schema.org data and writes a before-and-after report](docs/demo.gif)

| Step | What you get | Command |
| --- | --- | --- |
| Brief | Offline questionnaire for the client, then a site plan with pages, SEO titles and copy drafts | `awning brief form` |
| Audit | 46 checks the way customers and Google see the site, in plain English or Polish | `awning audit client.com` |
| Fix | A fix plan for Next.js, Astro, static HTML or WordPress | `awning fix-plan localhost:3000 --allow-local` |
| Local SEO | schema.org LocalBusiness, name/address/phone checks, sitemap, Google Business Profile checklist | `awning seo schema` |
| Handover | Branded report with the score before and after, as HTML and PDF | `awning report --pdf` |

Everything runs on your machine. No account, no API key, no tracking. Try it on the [example salon site](examples/salon), or see the [project page](https://ontoja.github.io/awning/).


## Use it in Claude Code

```
/plugin marketplace add ontoja/awning
```

```
/plugin install awning@awning
```

Or let your AI agent do it: copy the install prompt from the [project page](https://ontoja.github.io/awning/#install).

Then ask Claude to "audit my client's site", "fix what the audit found", "set up local SEO", "plan a site from these call notes" or "make the handover report". The plugin adds five skills and an MCP server:

- **awning-audit** audits a site and explains the results.
- **awning-fix** detects the framework (Next.js, Astro, static HTML or WordPress), shows a fix plan grouped into code, content and hosting changes, and edits code only after you approve it. Then it re-audits your local dev server to confirm.
- **awning-local-seo** builds the business profile, adds schema.org LocalBusiness data the right way for the framework, fixes name, address and phone mismatches, sets up the sitemap and prepares a Google Business Profile checklist for the client.
- **awning-brief** sends the client a questionnaire or interviews you, then builds a site plan with pages, SEO titles and copy drafts.
- **awning-handoff** writes a branded before-and-after report for the client, as HTML and PDF.

The MCP server works in any MCP client too:

```json
{ "mcpServers": { "awning": { "command": "npx", "args": ["-y", "@awninghq/cli", "mcp"] } } }
```

Tools: `audit_site`, `get_fix_plan`, `detect_framework`, `extract_business_profile`, `generate_local_business_schema`, `check_nap`, `get_sitemap_files`, `get_gbp_checklist`, `create_brief_form`, `import_brief`, `build_site_plan`, `save_site_plan`, `render_report`.

## Audit a site

```bash
npx @awninghq/cli audit example.com
```

Or install it once and use the short `awning` command:

```bash
npm i -g @awninghq/cli
```

```bash
npx @awninghq/cli audit localhost:3000 --allow-local
```

```bash
npx @awninghq/cli audit example.com --lang pl --save
```

```bash
npx @awninghq/cli fix-plan localhost:3000 --allow-local --project .
```

| Option | What it does |
| --- | --- |
| `--lang <en\|pl>` | Language of findings and fixes |
| `--json` | Full result as JSON |
| `--verbose` | Also list checks that passed |
| `--fail-under <n>` | Exit with code 1 when the score is below `n`, for CI |
| `--allow-local` | Audit localhost, private IPs and ports |
| `--browser` | Also scan accessibility and colour contrast in headless Chromium with axe-core |
| `--project <dir>` | Source folder for `fix-plan` (default: current folder) |
| `--save` | Save the result to `.awning/audits` |

## What it checks

46 checks in seven categories, using only the page's HTML and headers, with no browser and no API key:

- **Security:** HTTPS, http to https redirect, mixed content, HSTS
- **Mobile:** viewport, responsive layout, fixed widths, tappable phone number
- **Speed:** server response, page weight, compression, render-blocking files, lazy images, image dimensions and formats, caching, redirects
- **Search visibility:** title, description, H1, language, canonical, indexing, alt text, Open Graph, LocalBusiness data, robots.txt, sitemap, favicon
- **Contact:** phone, email or form, address, opening hours, map, social profiles, footer year
- **Privacy:** tracking tools and cookie consent, privacy policy, notice next to forms
- **Accessibility:** form labels, heading order, link and button names, iframe titles, and with `--browser` a full axe-core scan including colour contrast

The browser scan needs two optional packages:

```bash
npm i -D playwright axe-core && npx playwright install chromium
```

For Google's Lighthouse score and Core Web Vitals, set a free [PageSpeed Insights API key](https://developers.google.com/speed/docs/insights/v5/get-started) as `AWNING_PSI_KEY`. The audit then adds a PageSpeed check to the speed score.

### In CI

```yaml
- run: npx @awninghq/cli audit https://staging.client-site.com --fail-under 80
```

## Local SEO

```bash
npx @awninghq/cli init https://client-site.com
```

This creates `awning.config.json` with the business details found on the site. Fill in what is missing (type, address, phone, opening hours), then:

| Command | What it does |
| --- | --- |
| `awning seo schema` | schema.org LocalBusiness JSON-LD with the most specific type (`HairSalon`, `AutoRepair`, `Dentist`...), as a ready snippet for Next.js, Astro, HTML or a WordPress child theme |
| `awning seo check <url>` | Checks that name, address, phone, email and hours match between the config, the visible page and its schema.org data. Exits with 1 on mismatches |
| `awning seo sitemap [url] --paths /about,/contact` | Sitemap and robots.txt, the native way for the framework |
| `awning seo gbp` | Google Business Profile checklist with the exact details to use |

Business types are recognised from schema.org names or plain English and Polish words, so `"type": "hair salon"` and `"type": "fryzjer"` both give `HairSalon`.

## Brief and site plan

```bash
npx @awninghq/cli brief form --lang en --name "Joe's Garage" --type "car repair"
```

This writes one HTML file to send to the client. It works offline, saves answers in the browser as the client types, and asks extra questions for the client's industry (menu for a restaurant, booking system for a salon, service area for a plumber). The client sends back a `.json` file or pastes the answers into an email.

```bash
npx @awninghq/cli brief import answers.json
```

```bash
npx @awninghq/cli brief plan
```

`brief plan` writes `.awning/site-plan.md` and `.json`: pages chosen for the industry and goals, sections with their purpose, SEO titles and descriptions, materials to collect and open questions for the client. In Claude Code the **awning-brief** skill also writes copy drafts for every section, and it can build the brief from an interview, pasted call notes or the client's current site.

## Handover report

```bash
npx @awninghq/cli audit https://client-site.com --save
```

Save an audit before you start. When the work is done:

```bash
npx @awninghq/cli report https://client-site.com --pdf
```

![Handover report: score 52 before, 96 after](docs/report.png)

This audits the site again and writes `awning-report.html` (and a PDF when Playwright is installed): the score before and after, the score in every area, what was done, what is worth doing next, a launch checklist and care instructions, with your name, logo and colour from the `freelancer` section of `awning.config.json`. The lists come from `.awning/changes.md`, `.awning/instructions.md` and `.awning/next-steps.md`, one item per line. In Claude Code the **awning-handoff** skill writes them for you in plain language, in English or Polish.

## Use it as a library

```js
import { runAudit, localize } from "@awninghq/cli"

const out = await runAudit("example.com", { lang: "en" })
if (out.ok) console.log(out.result.score, out.result.checks)
```

Results keep language-neutral data, so `localize(result, "pl")` re-renders the same audit in another language.

## Development

Node 22.18 or newer runs the TypeScript sources directly, with no build step.

```bash
npm install
```

```bash
npm test
```

```bash
node src/cli/index.ts audit example.com
```

Ideas and bug reports are welcome in [issues](https://github.com/ontoja/awning/issues). New checks, framework recipes and translations are the most useful contributions.

## License

MIT
