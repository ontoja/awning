import type { Lang } from "../core/types.ts"
import type { FreelancerProfile } from "../seo/profile.ts"
import { resolveBusinessType } from "../seo/types.ts"
import { ALL_SECTIONS, answerKey } from "./questions.ts"
import type { Industry } from "./types.ts"

export type BriefFormOptions = {
  lang?: Lang
  businessName?: string
  businessType?: string
  freelancer?: FreelancerProfile | null
}

const TYPE_TO_INDUSTRY: [RegExp, Industry][] = [
  [/Restaurant|Cafe|Bakery|BarOrPub|FoodEstablishment/, "food"],
  [/HairSalon|BeautySalon|NailSalon|DaySpa|TattooParlor|HealthAndBeauty/, "beauty"],
  [/Dentist|Physiotherapy|MedicalClinic|Optician|VeterinaryCare|Pharmacy|Physician/, "health"],
  [/Plumber|Electrician|HVAC|Locksmith|Roofing|HousePainter|GeneralContractor|MovingCompany|HomeAndConstruction/, "trades"],
  [/^Auto/, "auto"],
  [/Attorney|Notary|Legal|Accounting|Insurance|RealEstate|ProfessionalService|Financial/, "professional"],
  [/Hotel|BedAndBreakfast|Lodging/, "lodging"],
  [/ExerciseGym|SportsActivity/, "fitness"],
  [/Store|Florist|PetStore|Shop/, "retail"],
]

export function industryForType(type: string | undefined): Industry {
  const resolved = resolveBusinessType(type)
  return TYPE_TO_INDUSTRY.find(([pattern]) => pattern.test(resolved))?.[1] ?? "other"
}

const UI = {
  en: {
    title: "Website questionnaire",
    lead: "A few questions so the new website fits your business. It takes about 15 minutes. Your answers are saved in this browser as you type, so you can close the page and come back.",
    prepared: "Prepared by",
    for: "for",
    required: "Required",
    download: "Download answers",
    copy: "Copy answers",
    copied: "Copied. Paste the answers into an email.",
    send: "When you finish, download the answers and send the file by email, or copy them and paste them into an email.",
    missing: "Some required questions are empty. Send the answers anyway?",
    clear: "Clear all answers",
    clearConfirm: "Delete all answers from this browser?",
    saved: "Saved in this browser",
    copyFailed: "Copying is blocked in this browser. Use Download answers instead.",
  },
  pl: {
    title: "Ankieta przed stroną",
    lead: "Kilka pytań, żeby nowa strona pasowała do Twojej firmy. Zajmie to około 15 minut. Odpowiedzi zapisują się w tej przeglądarce w trakcie pisania, więc możesz zamknąć stronę i wrócić później.",
    prepared: "Przygotował(a)",
    for: "dla",
    required: "Wymagane",
    download: "Pobierz odpowiedzi",
    copy: "Skopiuj odpowiedzi",
    copied: "Skopiowane. Wklej odpowiedzi do maila.",
    send: "Na koniec pobierz odpowiedzi i wyślij plik mailem albo skopiuj je i wklej do maila.",
    missing: "Niektóre wymagane pytania są puste. Wysłać odpowiedzi mimo to?",
    clear: "Wyczyść wszystkie odpowiedzi",
    clearConfirm: "Usunąć wszystkie odpowiedzi z tej przeglądarki?",
    saved: "Zapisano w tej przeglądarce",
    copyFailed: "Ta przeglądarka blokuje kopiowanie. Użyj przycisku Pobierz odpowiedzi.",
  },
} as const

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/[\u2028\u2029]/g, (c) => (c === "\u2028" ? "\\u2028" : "\\u2029"))
const slug = (value: string) => value.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brief"

const CSS = `
*{box-sizing:border-box}
:root{--fg:#0a0a0a;--muted:#737373;--line:#e5e5e5;--soft:#f5f5f5;--accent:#0a0a0a;--on-accent:#fff}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#fff;color:var(--fg);font:16px/1.55 ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,Helvetica,Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:72px 24px 160px}
.brand{display:flex;align-items:center;gap:12px;color:var(--muted);font-size:14px;margin-bottom:48px}
.brand img{height:32px;width:auto}
h1{font-size:clamp(40px,7vw,64px);font-weight:600;letter-spacing:-.045em;line-height:1.02;margin:0 0 20px}
.lead{font-size:18px;color:var(--muted);max-width:600px;margin:0 0 56px}
section{border:1px solid var(--line);border-radius:20px;padding:32px;margin:0 0 20px}
section[hidden]{display:none}
h2{font-size:26px;font-weight:600;letter-spacing:-.025em;margin:0 0 6px}
.intro{color:var(--muted);margin:0 0 8px}
.q{margin-top:26px}
.q>label,.q>.label{display:block;font-weight:500;margin-bottom:8px}
.req{color:var(--muted);font-weight:400;font-size:13px;margin-left:6px}
.help{color:var(--muted);font-size:14px;margin:-4px 0 8px}
input[type=text],input[type=email],input[type=tel],input[type=url],textarea{width:100%;font:inherit;color:inherit;background:var(--soft);border:1px solid transparent;border-radius:14px;padding:12px 16px;outline:none;transition:border-color .15s,background .15s}
textarea{min-height:110px;resize:vertical}
input:focus,textarea:focus{background:#fff;border-color:var(--fg)}
.empty input,.empty textarea{border-color:#d4d4d4}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{position:relative}
.chip input{position:absolute;opacity:0;inset:0;cursor:pointer}
.chip span{display:inline-block;padding:9px 16px;border-radius:999px;border:1px solid var(--line);background:#fff;font-size:15px;transition:background .15s,color .15s,border-color .15s}
.chip input:checked+span{background:var(--fg);color:#fff;border-color:var(--fg)}
.chip input:focus-visible+span{outline:2px solid var(--fg);outline-offset:2px}
.bar{position:fixed;left:0;right:0;bottom:0;background:rgba(255,255,255,.82);backdrop-filter:saturate(180%) blur(16px);-webkit-backdrop-filter:saturate(180%) blur(16px);border-top:1px solid var(--line)}
.bar-in{max-width:760px;margin:0 auto;padding:14px 24px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.bar p{flex:1 1 260px;margin:0;color:var(--muted);font-size:14px}
button{font:inherit;font-weight:500;border-radius:999px;padding:11px 22px;cursor:pointer;border:1px solid var(--accent);background:var(--accent);color:var(--on-accent)}
button.ghost{background:#fff;color:var(--fg);border-color:var(--line)}
button.link{background:none;border:none;color:var(--muted);padding:0;text-decoration:underline;font-weight:400;font-size:14px}
.status{min-height:20px;color:var(--muted);font-size:14px;margin-top:24px}
.send{color:var(--muted);margin:32px 0 8px}
@media (max-width:560px){main{padding-top:48px}section{padding:22px;border-radius:16px}.bar p{display:none}.bar-in button{flex:1;padding:11px 12px}}
@media print{.bar,.clear{display:none}section{break-inside:avoid}}
`

const SCRIPT = `
(function(){
var D=JSON.parse(document.getElementById("awning-data").textContent);
var KEY="awning-brief:"+D.id;
var form=document.getElementById("brief");
var statusEl=document.getElementById("status");
function fields(name){return form.querySelectorAll('[name="'+name+'"]')}
function collect(){
  var a={};
  D.questions.forEach(function(q){
    var els=fields(q.key);
    if(q.kind==="multi"){var v=[];els.forEach(function(e){if(e.checked)v.push(e.value)});if(v.length)a[q.key]=v}
    else if(q.kind==="choice"){els.forEach(function(e){if(e.checked)a[q.key]=e.value})}
    else if(els[0]&&els[0].value.trim())a[q.key]=els[0].value.trim();
  });
  return a;
}
function restore(a){
  D.questions.forEach(function(q){
    var v=a[q.key];if(v===undefined)return;
    var els=fields(q.key);
    if(q.kind==="multi")els.forEach(function(e){e.checked=v.indexOf(e.value)>=0});
    else if(q.kind==="choice")els.forEach(function(e){e.checked=e.value===v});
    else if(els[0])els[0].value=v;
  });
}
function industry(){var a=collect();return a.industry||D.industry}
function toggle(){var ind=industry();document.querySelectorAll("section[data-industry]").forEach(function(s){s.hidden=s.getAttribute("data-industry")!==ind})}
function visible(q){return !q.industry||q.industry===industry()}
function payload(){
  var all=collect(),a={};
  D.questions.forEach(function(q){if(visible(q)&&all[q.key]!==undefined)a[q.key]=all[q.key]});
  return {awning:"brief-form",version:1,lang:D.lang,answers:a,submittedAt:new Date().toISOString()};
}
function missing(){var a=collect();var m=[];document.querySelectorAll(".q").forEach(function(el){el.classList.remove("empty")});D.questions.forEach(function(q){if(q.required&&visible(q)&&a[q.key]===undefined){m.push(q.key);var el=document.getElementById("q-"+q.key);if(el)el.classList.add("empty")}});return m}
function ok(){return !missing().length||confirm(D.t.missing)}
function text(p){
  var lines=[D.t.title+(D.name?" – "+D.name:""),""];
  D.questions.forEach(function(q){var v=p.answers[q.key];if(v===undefined)return;var shown=Array.isArray(v)?v.map(function(x){return q.options[x]||x}).join(", "):(q.kind==="choice"?(q.options[v]||v):v);lines.push(q.label);lines.push(shown);lines.push("")});
  lines.push("---");lines.push("awning-brief: "+JSON.stringify(p));
  return lines.join("\\n");
}
var timer;
form.addEventListener("input",function(){toggle();clearTimeout(timer);timer=setTimeout(function(){try{localStorage.setItem(KEY,JSON.stringify(collect()));statusEl.textContent=D.t.saved}catch(e){}},300)});
document.getElementById("download").addEventListener("click",function(){
  if(!ok())return;
  var blob=new Blob([JSON.stringify(payload(),null,2)],{type:"application/json"});
  var url=URL.createObjectURL(blob);var link=document.createElement("a");link.href=url;link.download=D.file;document.body.appendChild(link);link.click();link.remove();setTimeout(function(){URL.revokeObjectURL(url)},1000);
});
document.getElementById("copy").addEventListener("click",function(){
  if(!ok())return;
  var value=text(payload());
  function fallback(){var ta=document.createElement("textarea");ta.value=value;document.body.appendChild(ta);ta.select();var done=false;try{done=document.execCommand("copy")}catch(e){}ta.remove();statusEl.textContent=done?D.t.copied:D.t.copyFailed}
  if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(value).then(function(){statusEl.textContent=D.t.copied},fallback);else fallback();
});
document.getElementById("clear").addEventListener("click",function(){if(!confirm(D.t.clearConfirm))return;try{localStorage.removeItem(KEY)}catch(e){}form.reset();restore(D.prefill);toggle()});
var saved=null;try{saved=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}
restore(D.prefill);if(saved)restore(saved);toggle();
})();
`

export function buildBriefForm(opts: BriefFormOptions = {}): { html: string; fileName: string } {
  const lang = opts.lang ?? "en"
  const ui = UI[lang]
  const industry = industryForType(opts.businessType)
  const name = opts.businessName?.trim() ?? ""
  const id = `${slug(name)}-${lang}`
  const fileName = `awning-brief-${slug(name)}.json`
  const prefill: Record<string, string> = {}
  if (name) prefill.name = name
  if (opts.businessType) {
    prefill.industry = industry
    prefill.type = opts.businessType
  }

  const questions = ALL_SECTIONS.flatMap((section) =>
    section.questions.map((q) => ({
      key: answerKey(section, q),
      kind: q.kind,
      required: !!q.required,
      industry: section.industry ?? null,
      label: q.label[lang],
      options: Object.fromEntries((q.options ?? []).map((opt) => [opt.value, opt.label[lang]])),
    })),
  )

  const sections = ALL_SECTIONS.map((section) => {
    const qs = section.questions
      .map((q) => {
        const key = answerKey(section, q)
        const fieldId = `f-${key.replace(/\./g, "-")}`
        const label = `${esc(q.label[lang])}${q.required ? `<span class="req">${ui.required}</span>` : ""}`
        const help = q.help ? `<p class="help">${esc(q.help[lang])}</p>` : ""
        if (q.kind === "choice" || q.kind === "multi") {
          const type = q.kind === "choice" ? "radio" : "checkbox"
          const chips = (q.options ?? []).map((opt) => `<label class="chip"><input type="${type}" name="${esc(key)}" value="${esc(opt.value)}"><span>${esc(opt.label[lang])}</span></label>`).join("")
          return `<div class="q" id="q-${esc(key)}" role="group" aria-labelledby="${fieldId}"><span class="label" id="${fieldId}">${label}</span>${help}<div class="chips">${chips}</div></div>`
        }
        const control =
          q.kind === "textarea"
            ? `<textarea id="${fieldId}" name="${esc(key)}"></textarea>`
            : `<input id="${fieldId}" name="${esc(key)}" type="${q.kind}" ${q.kind === "email" ? 'autocomplete="email"' : q.kind === "tel" ? 'autocomplete="tel"' : ""}>`
        return `<div class="q" id="q-${esc(key)}"><label for="${fieldId}">${label}</label>${help}${control}</div>`
      })
      .join("")
    const intro = section.intro ? `<p class="intro">${esc(section.intro[lang])}</p>` : ""
    const attr = section.industry ? ` data-industry="${section.industry}"${section.industry === industry ? "" : " hidden"}` : ""
    return `<section${attr}><h2>${esc(section.title[lang])}</h2>${intro}${qs}</section>`
  }).join("\n")

  const freelancer = opts.freelancer
  const accent = freelancer?.color ? `:root{--accent:${freelancer.color}}` : ""
  const brand = freelancer
    ? `<div class="brand">${freelancer.logo ? `<img src="${esc(freelancer.logo)}" alt="${esc(freelancer.name)}">` : ""}<span>${ui.prepared} ${freelancer.url ? `<a href="${esc(freelancer.url)}">${esc(freelancer.name)}</a>` : esc(freelancer.name)}${freelancer.email ? ` · <a href="mailto:${esc(freelancer.email)}">${esc(freelancer.email)}</a>` : ""}</span></div>`
    : ""
  const title = name ? `${ui.title} ${ui.for} ${name}` : ui.title
  const data = { id, lang, name, industry, file: fileName, prefill, questions, t: { title: ui.title, missing: ui.missing, copied: ui.copied, copyFailed: ui.copyFailed, saved: ui.saved, clearConfirm: ui.clearConfirm } }

  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style>${CSS}${accent}</style>
</head>
<body>
<main>
${brand}
<h1>${esc(ui.title)}${name ? `<br><span style="color:var(--muted)">${esc(name)}</span>` : ""}</h1>
<p class="lead">${esc(ui.lead)}</p>
<form id="brief" onsubmit="return false" novalidate>
${sections}
</form>
<p class="send">${esc(ui.send)}</p>
<p class="status" id="status" role="status" aria-live="polite"></p>
<button type="button" class="link clear" id="clear">${esc(ui.clear)}</button>
</main>
<div class="bar"><div class="bar-in"><p>${esc(ui.send)}</p><button type="button" class="ghost" id="copy">${esc(ui.copy)}</button><button type="button" id="download">${esc(ui.download)}</button></div></div>
<script type="application/json" id="awning-data">${scriptJson(data)}</script>
<script>${SCRIPT}</script>
</body>
</html>
`
  return { html, fileName }
}
