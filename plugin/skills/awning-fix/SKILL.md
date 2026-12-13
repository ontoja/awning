---
name: awning-fix
description: Turn a website audit into a fix plan for the site's framework (Next.js, Astro, static HTML or WordPress) and apply the approved code fixes. Use when the user asks to fix audit findings, improve a site's score, or make their site pass the Awning audit.
---

# Fix a website after an audit

Never change code before the user approves the plan.

## 1. Plan

1. Find the site's address. Prefer the local dev server when it is running (use `allowLocal: true`), otherwise the live site.
2. Save a "before" audit for the handover report: call `audit_site` with the live site (or the local dev server) and `saveTo` set to the project.
3. Call `get_fix_plan` with `url` and `projectDir` set to the absolute path of the project. It detects the framework and returns items grouped as:
   - **Code**: changes you can make in the repository.
   - **Content**: changes that need information from the client (phone, address, opening hours, privacy policy text).
   - **Hosting**: server or CDN settings (HTTPS redirect, HSTS, compression, caching).
4. Show the plan to the user as a short numbered list: severity, title, the file you would change. Ask which items to fix. The default suggestion is every Code item.

## 2. Apply

For each approved Code item:
- Read the file before editing it. Follow the project's existing style and components.
- Use the framework-specific instruction from the plan. Do not add a library when the framework already has the feature (for example `next/image`, `app/sitemap.ts`, `@astrojs/sitemap` only if Astro is used).
- Never invent business data. If a fix needs the phone number, address, hours or company name and it is not in the code, ask the user or leave a clearly marked TODO and list it under Content.
- Keep each change small and focused on the finding.

## 3. Hand off the rest

- **Content**: write the list of questions for the client in plain language, ready to paste into an email. Do not send emails.
- **Hosting**: give step-by-step instructions for the user's host (Cloudflare, Netlify, Vercel, Apache, nginx or the WordPress host panel).

## 4. Verify

1. Run the project's build. Fix anything the changes broke.
2. If a dev server is running, call `audit_site` again with `allowLocal: true` and `saveTo` set to the project, and report the score before and after, and which items are now passing.
3. Remind the user that HTTPS, redirects and security headers can only be confirmed on the deployed site.
4. Write what was changed, in plain language, to `.awning/changes.md` (one item per line). The `awning-handoff` skill uses it for the client report.
