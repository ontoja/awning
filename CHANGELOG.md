# Changelog

## 0.1.1

- Fixed the Claude Code install commands in the README: `/plugin marketplace add ontoja/awning`, then `/plugin install awning@awning`. The README also links to a prompt that lets an AI agent install Awning.
- Sites under a subpath, such as GitHub Pages project sites, get the http to https check on their own path and a sitemap found in their own folder.
- Pages about software (schema.org `SoftwareApplication`) skip the phone, address, opening hours and map checks, which only apply to local businesses.
- GitHub profiles count as social links.

## 0.1.0

The first complete workflow, from the client's brief to the handover report.

- **Brief and site plan.** `awning brief form` writes an offline questionnaire for the client with common and industry questions. `awning brief import` reads the answers from the downloaded file or pasted text, and `awning brief plan` builds a site plan with pages, sections, SEO titles, materials to collect and open questions. New MCP tools `create_brief_form`, `import_brief`, `build_site_plan` and `save_site_plan`, and the `awning-brief` skill, which also writes copy drafts.
- **Handover report.** `awning report` writes a single-file HTML report, and a PDF with `--pdf`, with the score before and after from saved audits, what was done, what is worth doing next, a launch checklist and care instructions, branded with the `freelancer` section of `awning.config.json`. New MCP tool `render_report` and the `awning-handoff` skill.
- **PageSpeed Insights.** With `AWNING_PSI_KEY` set, the audit adds Google's Lighthouse score and Core Web Vitals to the speed category.
- `audit_site` can save results with `saveTo`, and `awning-fix` saves an audit before and after the fixes.
- CLI messages show paths relative to the current folder.
- Example before and after site in `examples/salon`, CI on Node 22, 24 and 26, and a project page.
- Requires Node 22.18 or newer.

## 0.0.2

- **Local SEO.** `awning init`, `awning seo schema|check|sitemap|gbp`: business profile, schema.org LocalBusiness with the most specific type, name, address and phone consistency check, sitemap and robots.txt, Google Business Profile checklist. Five new MCP tools and the `awning-local-seo` skill.

## 0.0.1

- Audit with 45 checks in seven categories, in English and Polish, with an optional axe-core browser scan.
- Fix plans for Next.js, Astro, static HTML and WordPress.
- MCP server and Claude Code plugin with the `awning-audit` and `awning-fix` skills.
