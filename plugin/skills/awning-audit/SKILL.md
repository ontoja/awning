---
name: awning-audit
description: Audit a small business website for security, mobile, speed, SEO, contact details, privacy (GDPR) and accessibility, and explain the results. Use when the user asks to audit, check, review or score a website, a client's site, a competitor's site or a local dev server.
---

# Audit a website

1. Get the address. If the user points at a local dev server (localhost, 127.0.0.1, a port), set `allowLocal: true`.
2. Pick the language: `pl` if the user writes in Polish or the report is for a Polish client, otherwise `en`.
3. Call the `audit_site` tool from the awning MCP server. Add `browser: true` only when the user asks for a deep accessibility or colour contrast check.
   - If the MCP server is not available, run `npx -y @awninghq/cli audit <url> --json` in the shell instead.
4. Report back in this order:
   - the score and grade in one line;
   - the failed checks (biggest problems first), each with what it means for the business and the fix in plain words;
   - the warnings, shorter;
   - one sentence on what already works well.
5. Do not paste the raw JSON. Do not invent findings the audit did not return.
6. If the user owns or builds the site, offer the next step: "Want a fix plan for the code?" (the `awning-fix` skill).

Notes:
- `info` checks are not problems. Mention them only when they explain a gap, for example the browser scan that was skipped.
- A check marked `@local` was skipped because the site runs locally. Say that HTTPS and security headers must be checked again after deployment.
