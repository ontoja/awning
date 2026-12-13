# Awning

Audit, fix and hand over small business websites.

Awning is a toolkit for freelancers who build websites for local businesses. It checks a site the way a customer and Google see it: security, mobile, speed, search visibility, contact details, privacy and accessibility. Every finding comes with a plain-language fix you can pass on to the client, and a code fix for the framework the site is built with.

> Work in progress. The audit, fix plans, CLI, MCP server and Claude Code plugin work today. Local SEO, brief and handoff modules are coming in v0.1. See [docs/SPEC.md](docs/SPEC.md).

## Use it in Claude Code

```
/plugin install awning --marketplace ontoja/awning
```

Then ask Claude to "audit my client's site" or "fix what the audit found". The plugin adds two skills and an MCP server:

- **awning-audit** audits a site and explains the results.
- **awning-fix** detects the framework (Next.js, Astro, static HTML or WordPress), shows a fix plan grouped into code, content and hosting changes, and edits code only after you approve it. Then it re-audits your local dev server to confirm.

The MCP server works in any MCP client too:

```json
{ "mcpServers": { "awning": { "command": "npx", "args": ["-y", "@awninghq/cli", "mcp"] } } }
```

Tools: `audit_site`, `get_fix_plan`, `detect_framework`.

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

45 checks in seven categories, using only the page's HTML and headers, with no browser and no API key:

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

## Use it as a library

```js
import { runAudit, localize } from "@awninghq/cli"

const out = await runAudit("example.com", { lang: "en" })
if (out.ok) console.log(out.result.score, out.result.checks)
```

Results keep language-neutral data, so `localize(result, "pl")` re-renders the same audit in another language.

## Development

```bash
npm install
```

```bash
npm test
```

## License

MIT
