# Awning

Audit, fix and hand over small business websites.

Awning is a toolkit for freelancers who build websites for local businesses. It checks a site the way a customer and Google see it: security, mobile, speed, search visibility, contact details and privacy. Every finding comes with a plain-language fix you can pass on to the client.

> Work in progress. The audit engine and CLI work today. The MCP server, Claude Code plugin, local SEO, brief and handoff modules are coming in v0.1. See [docs/SPEC.md](docs/SPEC.md).

## Audit a site

```bash
npx awning audit example.com
```

```bash
npx awning audit localhost:3000 --allow-local
```

```bash
npx awning audit example.com --lang pl --save
```

| Option | What it does |
| --- | --- |
| `--lang <en\|pl>` | Language of findings and fixes |
| `--json` | Full result as JSON |
| `--verbose` | Also list checks that passed |
| `--fail-under <n>` | Exit with code 1 when the score is below `n`, for CI |
| `--allow-local` | Audit localhost, private IPs and ports |
| `--save` | Save the result to `.awning/audits` |

## What it checks

47 checks in six categories, using only the page's HTML and headers, with no browser and no API key:

- **Security:** HTTPS, http to https redirect, mixed content, HSTS
- **Mobile:** viewport, responsive layout, fixed widths, tappable phone number
- **Speed:** server response, page weight, compression, render-blocking files, lazy images, image dimensions and formats, caching, redirects
- **Search visibility:** title, description, H1, language, canonical, indexing, alt text, Open Graph, LocalBusiness data, robots.txt, sitemap, favicon
- **Contact:** phone, email or form, address, opening hours, map, social profiles, footer year
- **Privacy:** tracking tools and cookie consent, privacy policy, notice next to forms

## Use it as a library

```js
import { runAudit, localize } from "awning"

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
