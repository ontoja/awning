---
name: awning-brief
description: Turn what a client wants into a website brief and a site plan with pages, sections, SEO titles and copy drafts. Use when the user starts a new website for a client, has call notes, emails or a questionnaire from a client, wants to send the client a questionnaire, or asks for a sitemap, page structure or website copy.
---

# From brief to site plan

The goal is a `.awning/brief.json` and a `.awning/site-plan.md` the freelancer can show to the client. Never invent facts about the business: prices, years of experience, certificates, team names and reviews come only from the client.

## 1. Get the brief

Pick the source the user has:

- **Questionnaire for the client**: call `create_brief_form` with `projectDir`, the client's language, name and type of business. Tell the user to send the file by email. When the client replies, pass the file content or the pasted answers to `import_brief` as `text`.
- **Interview**: ask the user the questions in small groups (business and location; goals and customers; services and prices; look and feel; pages and features; materials). Accept "don't know" and move on. Then build the brief object and call `import_brief` with `brief` and `source: "interview"`.
- **Pasted notes, emails or call transcripts**: extract the facts into the brief object, with `source: "notes"`. Keep the client's words for services and differentiators. Call `import_brief` with `brief`.
- **Existing site**: call `audit_site` and `extract_business_profile` on it, read the page for services and copy worth keeping, build the brief with `source: "site"`, and call `import_brief`.

`import_brief` returns `missing`. Show the missing items as short questions for the client, ready to paste into an email. Do not send emails.

## 2. Build the plan

1. Call `build_site_plan` with `projectDir`. It returns the brief and a plan skeleton: pages, sections with their purpose, SEO titles and descriptions, materials and open questions.
2. Adjust the skeleton if the brief asks for it (add a page, merge two pages). Keep SEO titles under 60 characters and descriptions under 155, with the service and the city.
3. Write `copy` for every section, in the brief's language and tone:
   - Write for the business's customers, not for the business owner. Short sentences, concrete benefits, local details.
   - Hero: a headline that says what and where, one supporting sentence, one call to action.
   - Use only facts from the brief. Where a fact is missing, write a clear placeholder in square brackets, for example `[number of years in business]`, and add it to `openQuestions`.
   - The privacy policy section is an outline of what the policy must cover, not legal text. Tell the user it needs the client's details and, ideally, a legal review.
4. Call `save_site_plan` with the full plan.

## 3. Hand over

Summarise for the user: the pages, the open questions for the client, the materials to collect. Point to `.awning/site-plan.md` as the file to send to the client for approval.

If the user then builds the site, follow the plan's slugs, headings and SEO titles, and run `awning-local-seo` once the business details are confirmed.
