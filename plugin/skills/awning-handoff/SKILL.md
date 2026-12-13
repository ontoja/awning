---
name: awning-handoff
description: Create the client handover report for a finished website - score before and after, what was done, what is worth doing next, a launch checklist and care instructions, as a branded HTML file and PDF. Use when the user finishes a site or a round of fixes, hands a site over to a client, or asks for a report, summary or PDF for the client.
---

# Hand the site over to the client

## 1. Make sure there is a before and after

1. Look at `.awning/audits` in the project. The oldest audit is "before", the newest is "after".
2. If there is no "before", say so. The report will show only the current score. If the old site is still online somewhere, audit it with `audit_site` and `saveTo` set to the project.
3. Run a fresh "after" audit of the live site with `audit_site`, `saveTo` set to the project, and `browser: true` when Playwright is installed (it adds colour contrast).

## 2. Write the content in plain language

Write in the client's language (`lang` from `awning.config.json`, or ask). The reader is a business owner, not a developer.

- **changes**: what was done, as benefits. "Phone number is now a tap-to-call button on phones" instead of "added tel: links". Base it on the git log, the fix plan and the conversation. Five to twelve items.
- **instructions**: how to look after the site. Where content is edited (CMS, a file, or "send changes to the freelancer"), when the domain and hosting renew, who has the logins, how to keep the Google Business Profile up to date.
- **nextSteps**: optional, what would improve results next, for example asking every customer for a Google review.

Never claim work that was not done, and never promise rankings or traffic.

## 3. Render

1. Make sure `awning.config.json` has a `freelancer` section (name, email, url, optional logo and colour). Ask the user for it once if missing.
2. Call `render_report` with `projectDir`, `lang`, `changes`, `instructions`, `nextSteps` and `pdf: true`.
3. If the PDF was not created, tell the user to open the HTML report and use Print → Save as PDF, or install Playwright.
4. Point the user to `awning-report.html` (and `.pdf`). Offer a short email to send with it, as a draft only. Do not send emails.
