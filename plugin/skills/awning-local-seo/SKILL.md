---
name: awning-local-seo
description: Improve a local business website's local SEO - add schema.org LocalBusiness data, check that name, address and phone (NAP) match everywhere, set up sitemap and robots.txt, and prepare the Google Business Profile checklist. Use when the user asks about local SEO, structured data, schema, NAP, Google Maps visibility or Google Business Profile for a client site.
---

# Local SEO for a small business site

Business details must come from the user or the client, never from guesses. Wrong NAP data hurts more than missing data.

## 1. Business profile

1. Look for `awning.config.json` in the project root. If it has a `business` section, use it.
2. If not, call `extract_business_profile` with the live site URL (or the local dev server with `allowLocal: true`). Show what was found and ask the user to confirm or correct it, especially the schema.org type, address, phone and opening hours.
3. Save the confirmed profile to `awning.config.json` under `business` (fields: name, type, description, url, phone, email, address {street, city, postalCode, region, country as ISO code}, geo {lat, lng}, hours {mo..su: ["09:00-17:00"], [] for closed}, services, areaServed, priceRange, social, logo, image, mapUrl). The CLI equivalent is `npx -y @awninghq/cli init <url>`.

## 2. Structured data

1. Call `generate_local_business_schema` with `projectDir`. It returns the snippet for the detected framework and the file to put it in.
2. Before adding it, search the project for an existing `application/ld+json` LocalBusiness block or an SEO plugin that outputs one. Replace or merge, never leave two business blocks.
3. Add the snippet, render it where the note says, and run the build.
4. If the tool lists missing fields (geo, image, hours), ask the user for them rather than inventing values.

## 3. NAP consistency

1. Call `check_nap` with the URL and `projectDir`. Run it on the local dev server after the changes, and on the live site to see the current state.
2. For every mismatch on the page, fix the text in the code (header, footer, contact page) to match the profile exactly. Use one phone format everywhere and a `tel:` link in international format.
3. Remind the user that the Google Business Profile and directories (for example Yelp, Facebook, local directories) must use the same details.

## 4. Sitemap and robots.txt

If the audit flagged `sitemap` or `robots-txt`, call `get_sitemap_files` with the public URL, the site's page paths (read them from the routes or pages folder) and `projectDir`. Use the framework-native way it returns.

## 5. Google Business Profile

Call `get_gbp_checklist` with the language of the client and `projectDir`. Give it to the user as a ready checklist for the client. There is no API access: never claim a profile was changed.

Finish with a short summary: what was added, what NAP mismatches were fixed, and what the client still has to do.
