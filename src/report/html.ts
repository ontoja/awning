import type { AuditResult, Lang } from "../core/types.ts"
import { localize } from "../i18n/index.ts"
import type { FreelancerProfile } from "../seo/profile.ts"
import { launchChecklist } from "./checklist.ts"
import type { ChecklistItem } from "./checklist.ts"

export type ReportInput = {
  lang: Lang
  after: AuditResult
  before?: AuditResult | null
  business?: string
  site?: string
  changes?: string[]
  instructions?: string[]
  nextSteps?: string[]
  freelancer?: FreelancerProfile | null
  date?: Date
}

const UI = {
  en: {
    title: "Website handover",
    prepared: "Prepared by",
    score: "Website score",
    before: "Before",
    after: "After",
    now: "Now",
    points: "points",
    categories: "Score by area",
    changes: "What was done",
    open: "Worth doing next",
    noOpen: "Nothing important left. The site passes every check that matters.",
    checklist: "Launch checklist",
    done: "Done",
    todo: "To fix",
    check: "To confirm",
    instructions: "How to look after your website",
    next: "Next steps",
    contact: "Questions? Get in touch",
    method: "Scores come from an automated check of the live page: security, phones, speed, Google visibility, contact details, privacy and accessibility. 75 and above is good.",
    browserNote: "Colour contrast was not tested in a browser for this report.",
    grade: { good: "Good", medium: "Fair", poor: "Needs work" },
  },
  pl: {
    title: "Raport z oddania strony",
    prepared: "Przygotował(a)",
    score: "Wynik strony",
    before: "Przed",
    after: "Po",
    now: "Teraz",
    points: "pkt",
    categories: "Wynik w każdym obszarze",
    changes: "Co zostało zrobione",
    open: "Co warto zrobić dalej",
    noOpen: "Nie zostało nic ważnego. Strona przechodzi wszystkie istotne kontrole.",
    checklist: "Lista kontrolna przed startem",
    done: "Zrobione",
    todo: "Do poprawy",
    check: "Do potwierdzenia",
    instructions: "Jak dbać o stronę",
    next: "Kolejne kroki",
    contact: "Pytania? Odezwij się",
    method: "Wynik pochodzi z automatycznej kontroli strony: bezpieczeństwo, telefony, szybkość, widoczność w Google, dane kontaktowe, prywatność i dostępność. Od 75 punktów wynik jest dobry.",
    browserNote: "W tym raporcie kontrast kolorów nie był sprawdzany w przeglądarce.",
    grade: { good: "Dobry", medium: "Średni", poor: "Słaby" },
  },
} as const

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const CSS = `
*{box-sizing:border-box}
:root{--fg:#0a0a0a;--muted:#737373;--line:#e5e5e5;--soft:#f5f5f5;--accent:#0a0a0a}
body{margin:0;background:#fff;color:var(--fg);font:15px/1.55 ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,Helvetica,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
main{max-width:860px;margin:0 auto;padding:64px 28px 80px}
a{color:inherit}
.brand{display:flex;align-items:center;gap:12px;color:var(--muted);font-size:14px;margin-bottom:56px}
.brand img{height:34px;width:auto}
h1{font-size:clamp(40px,7vw,64px);font-weight:600;letter-spacing:-.045em;line-height:1.02;margin:0 0 14px}
.meta{color:var(--muted);margin:0 0 48px}
h2{font-size:24px;font-weight:600;letter-spacing:-.025em;margin:0 0 18px}
section{border:1px solid var(--line);border-radius:20px;padding:30px;margin:0 0 18px;break-inside:avoid}
.scores{display:flex;flex-wrap:wrap;align-items:flex-end;gap:28px}
.score .n{font-size:96px;font-weight:600;letter-spacing:-.05em;line-height:.9}
.score .l{color:var(--muted);font-size:14px;margin-top:10px}
.score.before .n{color:#a3a3a3}
.arrow{font-size:40px;color:#a3a3a3;padding-bottom:30px}
.delta{display:inline-block;margin-left:6px;padding:4px 12px;border-radius:999px;background:var(--fg);color:#fff;font-size:14px;font-weight:500;vertical-align:middle}
.method{color:var(--muted);font-size:13px;margin:22px 0 0}
table{width:100%;border-collapse:collapse}
td{padding:9px 0;border-top:1px solid var(--line);vertical-align:middle}
tr:first-child td{border-top:none}
td.name{width:34%}
td.num{width:56px;text-align:right;font-variant-numeric:tabular-nums}
td.num.old{color:#a3a3a3}
.bar{height:8px;border-radius:999px;background:var(--soft);position:relative;overflow:hidden;margin:0 14px}
.bar i{position:absolute;inset:0 auto 0 0;border-radius:999px;background:var(--accent)}
.bar b{position:absolute;inset:0 auto 0 0;border-radius:999px;background:#d4d4d4}
ul.list{margin:0;padding:0;list-style:none}
ul.list li{padding:10px 0 10px 26px;border-top:1px solid var(--line);position:relative}
ul.list li:first-child{border-top:none}
ul.list li::before{content:"";position:absolute;left:2px;top:18px;width:8px;height:8px;border-radius:50%;background:var(--fg)}
.open li strong{display:block;font-weight:600}
.open li span{color:var(--muted)}
.check li{display:flex;gap:14px;align-items:flex-start;padding-left:0}
.check li::before{display:none}
.pill{flex:none;width:140px;text-align:center;padding:3px 12px;border-radius:999px;font-size:13px;border:1px solid var(--line)}
.pill.done{background:var(--fg);color:#fff;border-color:var(--fg)}
.pill.todo{border-color:var(--fg);font-weight:600}
.pill.check{color:var(--muted)}
.contact{display:flex;flex-wrap:wrap;gap:10px 24px;color:var(--muted)}
footer{color:var(--muted);font-size:13px;margin-top:36px}
@media (max-width:600px){main{padding-top:40px}section{padding:22px}.score .n{font-size:72px}td.name{width:40%}.pill{width:118px;font-size:12px;padding:3px 8px}}
@page{size:A4;margin:14mm}
@media print{main{padding:0;max-width:none}section{border-color:#d4d4d4}.brand{margin-bottom:32px}}
`

function gradeOf(score: number): "good" | "medium" | "poor" {
  return score >= 75 ? "good" : score >= 50 ? "medium" : "poor"
}

export function renderReport(input: ReportInput): string {
  const lang = input.lang
  const ui = UI[lang]
  const after = localize(input.after, lang)
  const before = input.before ? localize(input.before, lang) : null
  const date = (input.date ?? new Date(after.fetchedAt)).toLocaleDateString(lang === "pl" ? "pl-PL" : "en-GB", { year: "numeric", month: "long", day: "numeric" })
  const business = input.business?.trim() || after.host
  const siteUrl = after.local && input.site ? input.site : after.url
  const f = input.freelancer

  const brand = f
    ? `<div class="brand">${f.logo ? `<img src="${esc(f.logo)}" alt="${esc(f.name)}">` : ""}<span>${ui.prepared} ${esc(f.name)}</span></div>`
    : ""

  const delta = before ? after.score - before.score : 0
  const scoreBlock = before
    ? `<div class="scores"><div class="score before"><div class="n">${before.score}</div><div class="l">${ui.before} · ${ui.grade[gradeOf(before.score)]}</div></div><div class="arrow">→</div><div class="score"><div class="n">${after.score}</div><div class="l">${ui.after} · ${ui.grade[gradeOf(after.score)]}${delta ? `<span class="delta">${delta > 0 ? "+" : ""}${delta} ${ui.points}</span>` : ""}</div></div></div>`
    : `<div class="scores"><div class="score"><div class="n">${after.score}</div><div class="l">${ui.now} · ${ui.grade[gradeOf(after.score)]}</div></div></div>`

  const beforeCat = new Map((before?.categories ?? []).map((c) => [c.id, c.score]))
  const rows = after.categories
    .filter((c) => c.total > 0)
    .map((c) => {
      const old = beforeCat.get(c.id)
      const oldBar = old !== undefined ? `<b style="width:${Math.max(0, Math.min(100, old))}%"></b>` : ""
      const bar = `<div class="bar">${oldBar}<i style="width:${Math.max(0, Math.min(100, c.score))}%;${old !== undefined && old > c.score ? "opacity:.9" : ""}"></i></div>`
      return `<tr><td class="name">${esc(c.label)}</td>${before ? `<td class="num old">${old ?? "–"}</td>` : ""}<td>${bar}</td><td class="num">${c.score}</td></tr>`
    })
    .join("")

  const changes = (input.changes ?? []).map((c) => c.trim()).filter(Boolean)
  const changesBlock = changes.length ? `<section><h2>${ui.changes}</h2><ul class="list">${changes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></section>` : ""

  const open = after.checks
    .filter((c) => c.status === "fail" || c.status === "warn")
    .sort((a, b) => (a.status === "fail" ? 0 : 1) - (b.status === "fail" ? 0 : 1) || b.weight - a.weight)
    .slice(0, 8)
  const openBlock = `<section><h2>${ui.open}</h2>${open.length ? `<ul class="list open">${open.map((c) => `<li><strong>${esc(c.title)}</strong><span>${esc(c.fix ?? c.finding)}</span></li>`).join("")}</ul>` : `<p>${ui.noOpen}</p>`}</section>`

  const items: ChecklistItem[] = launchChecklist(after, lang)
  const checklistBlock = `<section><h2>${ui.checklist}</h2><ul class="list check">${items.map((i) => `<li><span class="pill ${i.status}">${ui[i.status]}</span><span>${esc(i.text)}</span></li>`).join("")}</ul></section>`

  const instructions = (input.instructions ?? []).map((c) => c.trim()).filter(Boolean)
  const instructionsBlock = instructions.length ? `<section><h2>${ui.instructions}</h2><ul class="list">${instructions.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></section>` : ""
  const next = (input.nextSteps ?? []).map((c) => c.trim()).filter(Boolean)
  const nextBlock = next.length ? `<section><h2>${ui.next}</h2><ul class="list">${next.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></section>` : ""

  const contactParts = f ? [f.email ? `<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>` : "", f.url ? `<a href="${esc(f.url)}">${esc(f.url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a>` : ""].filter(Boolean) : []
  const contactBlock = f && contactParts.length ? `<section><h2>${ui.contact}</h2><div class="contact"><span>${esc(f.name)}</span>${contactParts.map((p) => `<span>${p}</span>`).join("")}</div></section>` : ""
  const browserSkipped = after.checks.some((c) => c.id === "browser-scan" && c.status === "info")
  const accent = f?.color ? `:root{--accent:${f.color}}` : ""

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(`${ui.title} – ${business}`)}</title>
<style>${CSS}${accent}</style>
</head>
<body>
<main>
${brand}
<h1>${esc(ui.title)}</h1>
<p class="meta">${esc(business)} · <a href="${esc(siteUrl)}">${esc(siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a> · ${esc(date)}</p>
<section><h2>${ui.score}</h2>${scoreBlock}<p class="method">${esc(ui.method)}${browserSkipped ? ` ${esc(ui.browserNote)}` : ""}</p></section>
<section><h2>${ui.categories}</h2><table>${rows}</table></section>
${changesBlock}
${openBlock}
${checklistBlock}
${instructionsBlock}
${nextBlock}
${contactBlock}
<footer>Awning</footer>
</main>
</body>
</html>
`
}
