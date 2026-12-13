import { test } from "node:test"
import assert from "node:assert/strict"
import net from "node:net"
import { runAudit } from "../src/core/run.ts"
import { normalizeSiteUrl, bareHost } from "../src/core/url.ts"
import { safeFetch, createContext, classifyError } from "../src/core/fetch.ts"
import { parseHtml } from "../src/core/parse.ts"
import { scoreChecks } from "../src/core/score.ts"
import { findPhones, findEmails, findAddress, findHours } from "../src/core/signals.ts"
import { robotsInfo } from "../src/core/checks.ts"
import { fold } from "../src/core/format.ts"
import { pl } from "../src/i18n/pl.ts"
import { fmtFor } from "../src/i18n/fmt.ts"

const failureTag = (f) => (f.code ? `${f.reason}:${f.code}` : f.reason).slice(0, 40)
const DOWN_TAGS = new Set(["timeout", "unreachable:dns", "unreachable:tls", "unreachable:connect", "unreachable:server"])
const errorIsDown = (tag) => !!tag && DOWN_TAGS.has(tag)
const summaryText = (grade, fails, warns) => pl.summary(grade, fails, warns, fmtFor("pl"))
const GRADE_LABEL = pl.grades
const CATEGORY_LABEL = pl.categories

let failures = 0
let passed = 0
const failed = []
const ok = (cond, msg) => {
  if (cond) passed++
  else {
    failures++
    failed.push(msg)
  }
}

const NOW = Date.parse("2026-12-13T10:00:00Z")

function fakeFetch(routes, { step = 100 } = {}) {
  let clock = NOW
  const calls = []
  const fn = async (url, init) => {
    calls.push(url)
    const handler = routes[url]
    clock += step
    if (!handler) return new Response("nie ma", { status: 404, headers: { "content-type": "text/html" } })
    return typeof handler === "function" ? handler(url, init) : handler()
  }
  return { fetch: fn, calls, now: () => clock }
}

const html = (body, headers = {}, status = 200) => () =>
  new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", ...headers } })
const redirect = (location, status = 301) => () => new Response(null, { status, headers: { location } })
const text = (body, type = "text/plain") => () => new Response(body, { status: 200, headers: { "content-type": type } })

const GOOD_HTML = `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Salon Fryzjerski Ania – fryzjer Kraków Podgórze</title>
<meta name="description" content="Salon fryzjerski w Krakowie na Podgórzu. Strzyżenie, koloryzacja i upięcia. Umów wizytę telefonicznie lub przez formularz.">
<link rel="canonical" href="https://salon-ania.pl/">
<meta property="og:title" content="Salon Ania">
<meta property="og:image" content="https://salon-ania.pl/og.webp">
<link rel="icon" href="/favicon.png">
<link rel="stylesheet" href="/style.css">
<script src="/app.js" defer></script>
<script src="https://consent.cookiebot.com/uc.js" data-cbid="x"></script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABC123"></script>
<script>window.dataLayer=[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-ABC123')</script>
<style>.grid{display:grid}@media (max-width: 700px){.grid{display:block}}</style>
<script type="application/ld+json">{"@context":"https://schema.org","@type":"HairSalon","name":"Salon Ania","address":{"@type":"PostalAddress","streetAddress":"ul. Długa 5"},"openingHours":"Mo-Fr 09:00-18:00"}</script>
</head>
<body>
<header><a href="tel:+48500600700">500 600 700</a></header>
<main>
<h1>Fryzjer w Krakowie na Podgórzu</h1>
<p>Zapraszamy do naszego salonu. Strzyżemy, farbujemy i doradzamy, jaka fryzura pasuje najlepiej.</p>
<img src="/a.webp" alt="Wnętrze salonu" width="800" height="600">
<img src="/b.webp" alt="Strzyżenie" width="800" height="600" loading="lazy">
<img src="/c.webp" alt="Koloryzacja" width="800" height="600" loading="lazy">
<img src="/d.webp" alt="Upięcie" width="800" height="600" loading="lazy">
<form action="/wyslij" method="post">
<input type="text" name="name"><input type="email" name="email"><textarea name="msg"></textarea>
<label><input type="checkbox" required> Administratorem danych jest Salon Ania. Szczegóły w polityce prywatności.</label>
<button>Wyślij</button>
</form>
<iframe src="https://www.google.com/maps/embed?pb=1" loading="lazy"></iframe>
</main>
<footer>
<address>ul. Długa 5, 30-001 Kraków</address>
<p>Godziny otwarcia: pon–pt 9:00–18:00, sob 9:00–14:00</p>
<p>E-mail: <a href="mailto:kontakt@salon-ania.pl">kontakt@salon-ania.pl</a></p>
<a href="https://www.facebook.com/salonania">Facebook</a> <a href="https://www.instagram.com/salonania/">Instagram</a>
<a href="/polityka-prywatnosci">Polityka prywatności</a>
<p>© 2026 Salon Ania</p>
</footer>
</body>
</html>`

const goodRoutes = () => ({
  "https://salon-ania.pl/": html(GOOD_HTML, { "content-encoding": "br", "strict-transport-security": "max-age=31536000" }),
  "http://salon-ania.pl/": redirect("https://salon-ania.pl/"),
  "https://salon-ania.pl/robots.txt": text("User-agent: *\nAllow: /\nSitemap: https://salon-ania.pl/sitemap.xml\n"),
  "https://salon-ania.pl/sitemap.xml": text("<?xml version=\"1.0\"?><urlset><url><loc>https://salon-ania.pl/</loc></url></urlset>", "application/xml"),
  "https://salon-ania.pl/style.css": () => new Response("body{}", { status: 200, headers: { "content-type": "text/css", "cache-control": "public, max-age=31536000" } }),
})

const POOR_HTML = `<HTML>
<HEAD>
<TITLE>Home</TITLE>
<SCRIPT SRC=/js/jquery.js></SCRIPT>
<SCRIPT SRC=/js/a.js></SCRIPT>
<SCRIPT SRC=/js/b.js></SCRIPT>
<LINK REL=stylesheet HREF=/css/1.css>
<LINK REL=stylesheet HREF=/css/2.css>
<LINK REL=stylesheet HREF=/css/3.css>
<script>!function(f,b,e,v,n,t,s){n=f.fbq=function(){};t=b.createElement(e);t.src=v}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','123');fbq('track','PageView');</script>
</HEAD>
<BODY>
<TABLE WIDTH=980 BORDER=0><TR><TD>
<B>Firma Remontowa Kowalski</B> remonty mieszkań, glazura, malowanie. Działamy od wielu lat w całym województwie.
Zadzwoń: tel. 500 600 700
<IMG SRC=/img/a.jpg><IMG SRC=/img/b.jpg><IMG SRC=/img/c.jpg><IMG SRC=/img/d.jpg><IMG SRC=/img/e.jpg>
<FORM ACTION=/send.php><INPUT NAME=imie><INPUT NAME=mail TYPE=email><TEXTAREA NAME=tresc></TEXTAREA><INPUT TYPE=submit VALUE=Wyślij></FORM>
<P>Copyright © 2015 Kowalski</P>
</TD></TR></TABLE>
</BODY>
</HTML>`

const poorRoutes = () => ({
  "https://remonty-kowalski.pl/": () => {
    throw Object.assign(new TypeError("fetch failed"), { cause: new Error("unable to verify the first certificate") })
  },
  "http://remonty-kowalski.pl/": html(POOR_HTML),
})

const good = fakeFetch(goodRoutes())
const goodOut = await runAudit("salon-ania.pl", { fetch: good.fetch, now: good.now, lang: "pl" })
ok(goodOut.ok, "well-built page audits successfully")
const g = goodOut.ok ? goodOut.result : null
const byId = (r, id) => r.checks.find((c) => c.id === id)
ok(g && g.score >= 90, `well-built page scores high (${g?.score})`)
ok(g && g.grade === "good", "well-built page is graded good")
ok(g && g.categories.length === 7, "seven categories returned")
ok(g && g.checks.length >= 30, `roughly thirty checks (${g?.checks.length})`)
ok(good.calls.length <= 6, `at most six requests (${good.calls.length})`)
ok(g && g.host === "salon-ania.pl" && g.url === "https://salon-ania.pl/", "host and url reported")
ok(g && g.fetchedAt === new Date(NOW).toISOString(), "fetchedAt uses the injected clock")
ok(g && g.timing.ttfbMs === 100, `ttfb measured with injected clock (${g?.timing.ttfbMs})`)
ok(g && byId(g, "https").status === "pass", "https passes")
ok(g && byId(g, "http-redirect").status === "pass", "http to https redirect detected")
ok(g && byId(g, "hsts").status === "pass", "hsts detected")
ok(g && byId(g, "viewport").status === "pass", "viewport detected")
ok(g && byId(g, "responsive").status === "pass", "media queries detected")
ok(g && byId(g, "tel-link").status === "pass", "tappable phone detected")
ok(g && byId(g, "compression").status === "pass", "compression detected")
ok(g && byId(g, "local-business").status === "pass", "LocalBusiness JSON-LD detected")
ok(g && byId(g, "sitemap").status === "pass" && byId(g, "robots-txt").status === "pass", "robots and sitemap detected")
ok(g && byId(g, "asset-cache").status === "pass", "asset cache headers detected")
ok(g && byId(g, "address").status === "pass" && byId(g, "hours").status === "pass" && byId(g, "map").status === "pass", "address, hours and map detected")
ok(g && byId(g, "social").finding.includes("Facebook") && byId(g, "social").finding.includes("Instagram"), "social profiles listed")
ok(g && byId(g, "trackers").status === "pass" && byId(g, "trackers").finding.includes("Cookiebot"), "tracker with consent tool passes")
ok(g && byId(g, "form-consent").status === "pass", "form with data processing notice passes")
ok(g && byId(g, "copyright").status === "pass", "current copyright year passes")
ok(g && g.checks.every((c) => (c.status === "pass" || c.status === "info" ? c.fix === null : typeof c.fix === "string")), "fix only on warn and fail")
ok(g && g.checks.every((c) => c.title && c.finding && /[ąćęłńóśźżA-Za-z]/.test(c.finding)), "every check has a title and finding")
ok(g && new Set(g.checks.map((c) => c.id)).size === g.checks.length, "check ids are unique")
ok(g && g.tech.builder === null, "no builder invented for plain html")

const poor = fakeFetch(poorRoutes())
const poorOut = await runAudit("https://remonty-kowalski.pl", { fetch: poor.fetch, now: poor.now, lang: "pl" })
ok(poorOut.ok, "poor page still audits over http")
const p = poorOut.ok ? poorOut.result : null
ok(p && p.score < 50, `poor page scores low (${p?.score})`)
ok(p && p.grade === "weak", "poor page graded weak")
ok(p && byId(p, "https").status === "fail" && byId(p, "https").finding.includes("certyfikat"), "broken certificate reported")
ok(p && byId(p, "viewport").status === "fail", "missing viewport fails")
ok(p && byId(p, "fixed-width").status === "fail", "table layout with fixed width fails")
ok(p && byId(p, "fixed-width").title === "Szerokość dopasowana do ekranu", "fixed-width title reads correctly as a problem")
ok(p && byId(p, "tel-link").status === "fail" && byId(p, "phone").status === "pass", "phone visible but not tappable")
ok(p && byId(p, "trackers").status === "fail" && byId(p, "trackers").finding.includes("Meta Pixel"), "Meta Pixel without consent fails")
ok(p && byId(p, "privacy-policy").status === "fail", "missing privacy policy with form fails")
ok(p && byId(p, "form-consent").status === "warn", "form without notice warns")
ok(p && byId(p, "title").status === "warn", "generic title warns")
ok(p && byId(p, "copyright").status === "warn" && byId(p, "copyright").finding.includes("2015"), "stale copyright year reported")
ok(p && byId(p, "render-blocking").status === "warn", "blocking head files counted from uppercase markup")
ok(p && byId(p, "http-redirect").status === "info" && byId(p, "mixed-content").status === "info", "https-only checks are info on http site")
ok(p && JSON.stringify([...p.top].sort()) === JSON.stringify(["https", "trackers", "viewport"]), `top problems are the heavy fails (${p?.top})`)
ok(p && p.top[0] === "viewport", "top order uses category weight on ties")
ok(p && byId(p, "img-alt").status === "fail" && byId(p, "image-formats").status === "fail", "images without alt and in legacy formats")

const blockedInputs = [
  "localhost",
  "http://localhost:3000",
  "127.0.0.1",
  "http://127.1/",
  "http://2130706433/",
  "http://0x7f000001/",
  "http://0177.0.0.1/",
  "http://[::1]/",
  "http://[::ffff:127.0.0.1]/",
  "10.0.0.1",
  "192.168.1.1",
  "169.254.169.254",
  "metadata.google.internal",
  "printer.local",
  "intranet",
  "app.test",
  "my.localhost",
  "router.lan",
  "nas.home",
  "127.0.0.1.nip.io",
  "https://user:pass@example.pl/",
  "https://example.pl:8443/",
  "ftp://example.pl/",
  "javascript:alert(1)",
  "file:///etc/passwd",
  "data:text/html,hi",
  "",
  "   ",
  "a".repeat(3000) + ".pl",
  "moja firma.pl",
  "example.123",
]
for (const input of blockedInputs) {
  const f = fakeFetch({})
  const out = await runAudit(input, { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(!out.ok && f.calls.length === 0 && (out.reason === "blocked" || out.reason === "invalid_url"), `rejected without fetch: ${JSON.stringify(input.slice(0, 40))}`)
}
ok(normalizeSiteUrl("localhost") === null, "normalizeSiteUrl rejects localhost")
ok(normalizeSiteUrl(" WebPulse.PL/audyt#x ")?.href === "https://webpulse.pl/audyt", "normalizeSiteUrl adds https, lowercases and drops hash")
ok(normalizeSiteUrl("http://firma.pl")?.protocol === "http:", "normalizeSiteUrl keeps http")
ok(normalizeSiteUrl("żółw.pl")?.hostname === "xn--w-uga1v8h.pl", "IDN host accepted as punycode")
ok(bareHost("WWW.Firma.pl.") === "firma.pl", "bareHost strips www and trailing dot")

{
  const f = fakeFetch({ "https://loop.pl/": redirect("/a"), "https://loop.pl/a": redirect("https://loop.pl/") })
  const out = await runAudit("loop.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(!out.ok && out.reason === "too_many_redirects", "redirect loop detected")
  ok(f.calls.length <= 6, `redirect loop stays within request budget (${f.calls.length})`)
}
{
  const routes = {}
  for (let i = 0; i < 10; i++) routes[`https://chain.pl/${i}`] = redirect(`/${i + 1}`)
  routes["https://chain.pl/"] = redirect("/0")
  const f = fakeFetch(routes)
  const out = await runAudit("chain.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(!out.ok && out.reason === "too_many_redirects", "more than five redirects rejected")
}
{
  const f = fakeFetch({ "https://evil.pl/": redirect("http://127.0.0.1/admin", 302), "http://evil.pl/": redirect("http://169.254.169.254/") })
  const out = await runAudit("evil.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(!out.ok && out.reason === "blocked", "redirect to a private address is blocked")
  ok(f.calls.every((u) => !u.includes("127.0.0.1") && !u.includes("169.254")), "blocked redirect target is never fetched")
}
{
  const f = fakeFetch({ "https://plik.pl/": () => new Response("%PDF-1.4", { status: 200, headers: { "content-type": "application/pdf" } }) })
  const out = await runAudit("plik.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(!out.ok && out.reason === "not_html" && out.message.includes("application/pdf"), "non-html response rejected")
}
{
  const f = fakeFetch({ "https://brak.pl/": html("<h1>Nie ma</h1>", {}, 404) })
  const out = await runAudit("brak.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(!out.ok && out.reason === "unreachable" && out.message.includes("404"), "404 reported calmly")
}
{
  const f = fakeFetch({
    "https://wolno.pl/": () => {
      throw Object.assign(new Error("The operation timed out"), { name: "TimeoutError" })
    },
  })
  const out = await runAudit("wolno.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(!out.ok && out.reason === "timeout" && f.calls.length === 1, "timeout mapped and no http retry after a timeout")
}
{
  const f = fakeFetch({
    "https://nieznana.pl/": () => {
      throw Object.assign(new TypeError("fetch failed"), { cause: new Error("getaddrinfo ENOTFOUND nieznana.pl") })
    },
    "http://nieznana.pl/": () => {
      throw Object.assign(new TypeError("fetch failed"), { cause: new Error("getaddrinfo ENOTFOUND nieznana.pl") })
    },
  })
  const out = await runAudit("nieznana.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(!out.ok && out.reason === "unreachable" && out.message.includes("domeny"), "unknown domain gets a dns message")
}
{
  const hanging = (url, init) =>
    new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))))
  const ctx = createContext(hanging, Date.now)
  const started = Date.now()
  const out = await safeFetch(ctx, new URL("https://wolno.pl/"), { timeoutMs: 60, maxBytes: 1000, maxRedirects: 0 })
  ok(!out.ok && out.reason === "timeout" && Date.now() - started < 1000, "real timer aborts a hanging request")
}
{
  const ignoring = () => new Promise(() => {})
  const ctx = createContext(ignoring, Date.now)
  const out = await safeFetch(ctx, new URL("https://wolno.pl/"), { timeoutMs: 60, maxBytes: 1000, maxRedirects: 0 })
  ok(!out.ok && out.reason === "timeout", "timeout works even when fetch ignores the signal")
}
{
  const stalled = () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("<html>")) } }), { headers: { "content-type": "text/html" } })
  const ctx = createContext(stalled, Date.now)
  const out = await safeFetch(ctx, new URL("https://wolno.pl/"), { timeoutMs: 80, maxBytes: 1000, maxRedirects: 0 })
  ok(!out.ok && out.reason === "timeout", "stalled body times out")
}
{
  const ctx = createContext(async () => html("<p>x</p>")(), Date.now, { totalMs: 0 })
  const out = await safeFetch(ctx, new URL("https://szybko.pl/"), { timeoutMs: 1000, maxBytes: 1000, maxRedirects: 0 })
  ok(!out.ok && out.reason === "timeout", "total deadline stops new requests")
}
{
  const ctx = createContext(async () => html("<p>x</p>")(), Date.now)
  ctx.budget.left = 0
  const out = await safeFetch(ctx, new URL("https://szybko.pl/"), { timeoutMs: 1000, maxBytes: 1000, maxRedirects: 0 })
  ok(!out.ok && out.reason === "skipped", "request budget is enforced")
}
{
  let pulled = 0
  const chunk = new TextEncoder().encode("<p>" + "x".repeat(65_530) + "</p>")
  const huge = () =>
    new Response(
      new ReadableStream({
        pull(c) {
          pulled += chunk.byteLength
          if (pulled > 3_000_000) c.close()
          else c.enqueue(chunk)
        },
      }),
      { headers: { "content-type": "text/html" } },
    )
  const f = fakeFetch({ "https://ciezka.pl/": huge, "http://ciezka.pl/": redirect("https://ciezka.pl/") })
  const out = await runAudit("ciezka.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(out.ok && out.result.timing.htmlBytes === 1_500_000, `oversized body truncated at 1.5 MB (${out.ok && out.result.timing.htmlBytes})`)
  ok(pulled < 1_800_000, `stream reading stops early (${pulled} bytes pulled)`)
  ok(out.ok && byId(out.result, "html-size").status === "fail", "oversized body fails the weight check")
}
{
  const bytes = new Uint8Array([...new TextEncoder().encode("<html><body><a href='/p'>Polityka prywatno"), 0xb6, 0x63, 0x69, ...new TextEncoder().encode("</a></body></html>")])
  const f = fakeFetch({ "https://latin.pl/": () => new Response(bytes, { headers: { "content-type": "text/html; charset=iso-8859-2" } }) })
  const out = await runAudit("latin.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(out.ok && byId(out.result, "privacy-policy").status === "pass", "iso-8859-2 page decoded correctly")
}
{
  const f = fakeFetch({ "https://plain.pl/": html("<html><body><p>Witaj</p></body></html>"), "http://plain.pl/": html("<p>bez https</p>") })
  const out = await runAudit("plain.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(out.ok && byId(out.result, "http-redirect").status === "fail", "http served without redirect fails")
}
{
  const page = `<html><head><script async src="https://www.googletagmanager.com/gtag/js?id=G-1"></script></head><body><p>${"Treść strony. ".repeat(40)}</p></body></html>`
  const f = fakeFetch({ "https://ga.pl/": html(page) })
  const out = await runAudit("ga.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(out.ok && byId(out.result, "trackers").status === "fail", "analytics without consent fails")
  const gtm = `<html><head><script>(function(w,d,s,l,i){var j=d.createElement(s);j.src='https://www.googletagmanager.com/gtm.js?id='+i})(window,document,'script','dataLayer','GTM-X')</script></head><body><p>${"Treść. ".repeat(60)}</p></body></html>`
  const f2 = fakeFetch({ "https://gtm.pl/": html(gtm) })
  const out2 = await runAudit("gtm.pl", { fetch: f2.fetch, now: f2.now, lang: "pl" })
  ok(out2.ok && byId(out2.result, "trackers").status === "warn", "tag manager alone without consent only warns")
  const commented = `<html><body><!-- <script src="https://www.googletagmanager.com/gtag/js?id=G-1"></script> --><p>${"Treść. ".repeat(60)}</p></body></html>`
  const f3 = fakeFetch({ "https://stare.pl/": html(commented) })
  const out3 = await runAudit("stare.pl", { fetch: f3.fetch, now: f3.now, lang: "pl" })
  ok(out3.ok && byId(out3.result, "trackers").status === "pass", "tracker inside an html comment is ignored")
}

const throwing = (message, cause) => () => {
  throw Object.assign(new TypeError(message), cause === undefined ? {} : { cause })
}
const sysError = (message, code) => Object.assign(new Error(message), { code })

async function failOf(host, routes) {
  const f = fakeFetch(routes)
  const out = await runAudit(host, { fetch: f.fetch, now: f.now, lang: "pl" })
  return out.ok ? { ok: true, tag: null, out } : { ok: false, tag: failureTag(out), out }
}

{
  const statusCases = [
    [401, "unreachable:denied"],
    [403, "unreachable:denied"],
    [429, "unreachable:denied"],
    [400, "unreachable:denied"],
    [405, "unreachable:denied"],
    [404, "unreachable:missing"],
    [410, "unreachable:missing"],
    [500, "unreachable:server"],
    [502, "unreachable:server"],
    [503, "unreachable:server"],
    [520, "unreachable:server"],
    [521, "unreachable:server"],
    [522, "unreachable:server"],
    [523, "unreachable:server"],
    [524, "unreachable:server"],
    [525, "unreachable:tls"],
    [526, "unreachable:tls"],
    [530, "unreachable:dns"],
  ]
  for (const [status, tag] of statusCases) {
    const r = await failOf("kod.pl", { "https://kod.pl/": html("<p>błąd</p>", {}, status), "http://kod.pl/": html("<p>błąd</p>", {}, status) })
    ok(!r.ok && r.tag === tag && r.out.code === tag.split(":")[1], `HTTP ${status} maps to ${tag} (${r.tag})`)
  }
}
{
  const errorCases = [
    ["dns: getaddrinfo ENOTFOUND", throwing("fetch failed", sysError("getaddrinfo ENOTFOUND brak.pl", "ENOTFOUND")), "unreachable:dns"],
    ["dns: getaddrinfo EAI_AGAIN", throwing("fetch failed", sysError("getaddrinfo EAI_AGAIN brak.pl", "EAI_AGAIN")), "unreachable:dns"],
    ["dns: name not resolved", throwing("DNS lookup failed: name not resolved"), "unreachable:dns"],
    ["tls: expired certificate", throwing("fetch failed", sysError("certificate has expired", "CERT_HAS_EXPIRED")), "unreachable:tls"],
    ["tls: self-signed", throwing("fetch failed", sysError("self-signed certificate", "DEPTH_ZERO_SELF_SIGNED_CERT")), "unreachable:tls"],
    ["tls: wrong host", throwing("fetch failed", sysError("Hostname/IP does not match certificate's altnames", "ERR_TLS_CERT_ALTNAME_INVALID")), "unreachable:tls"],
    ["tls: handshake", throwing("fetch failed", sysError("Client network socket disconnected before secure TLS connection was established", "ECONNRESET")), "unreachable:tls"],
    ["connect: refused", throwing("fetch failed", sysError("connect ECONNREFUSED 1.2.3.4:443", "ECONNREFUSED")), "unreachable:connect"],
    ["connect: reset", throwing("fetch failed", sysError("read ECONNRESET", "ECONNRESET")), "unreachable:connect"],
    ["connect: socket closed", throwing("fetch failed", sysError("other side closed", "UND_ERR_SOCKET")), "unreachable:connect"],
    ["connect: worker network lost", throwing("Network connection lost."), "unreachable:connect"],
    ["timeout", () => { throw Object.assign(new Error("The operation timed out"), { name: "TimeoutError" }) }, "timeout"],
  ]
  for (const [label, handler, tag] of errorCases) {
    const r = await failOf("blad.pl", { "https://blad.pl/": handler, "http://blad.pl/": handler })
    ok(!r.ok && r.tag === tag, `fetch error ${label} maps to ${tag} (${r.tag})`)
  }
  const midBody = () =>
    new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("<html>")); c.error(new Error("terminated")) } }), {
      headers: { "content-type": "text/html" },
    })
  const r = await failOf("urwana.pl", { "https://urwana.pl/": midBody, "http://urwana.pl/": midBody })
  ok(!r.ok && r.tag === "unreachable:connect", `connection dropped mid-body maps to unreachable:connect (${r.tag})`)
}
{
  const refused = throwing("fetch failed", sysError("connect ECONNREFUSED 1.2.3.4:443", "ECONNREFUSED"))
  const denied = await failOf("tylkohttp.pl", { "https://tylkohttp.pl/": refused, "http://tylkohttp.pl/": html("<p>stop</p>", {}, 403) })
  ok(!denied.ok && denied.tag === "unreachable:denied" && !errorIsDown(denied.tag), `https refused but http answers 403 is denied, not down (${denied.tag})`)
  const missing = await failOf("tylkohttp2.pl", { "https://tylkohttp2.pl/": refused, "http://tylkohttp2.pl/": html("<p>nie ma</p>", {}, 404) })
  ok(!missing.ok && missing.tag === "unreachable:missing", `https refused but http answers 404 is missing (${missing.tag})`)
  const works = await failOf("edge.pl", { "https://edge.pl/": html("<p>522</p>", {}, 522), "http://edge.pl/": html(`<html><body><p>${"Oferta. ".repeat(40)}</p></body></html>`) })
  ok(works.ok && works.out.result.url === "http://edge.pl/", "https edge error falls back to a working http site")
  ok(works.ok && byId(works.out.result, "https").status === "fail" && byId(works.out.result, "https").finding.includes("tylko przez"), "edge fallback reports http-only site")
  const tlsEdge = await failOf("ssl.pl", { "https://ssl.pl/": html("<p>526</p>", {}, 526), "http://ssl.pl/": html(`<html><body><p>${"Oferta. ".repeat(40)}</p></body></html>`) })
  ok(tlsEdge.ok && byId(tlsEdge.out.result, "https").finding.includes("certyfikat"), "tls edge fallback still reports the certificate")
  const stillDown = await failOf("dalej.pl", { "https://dalej.pl/": html("<p>521</p>", {}, 521), "http://dalej.pl/": html("<p>521</p>", {}, 521) })
  ok(!stillDown.ok && stillDown.tag === "unreachable:server", `edge error on both protocols stays server (${stillDown.tag})`)
}
{
  const notDown = [
    [await failOf("http://[::1]/", {}), "blocked"],
    [await failOf("moja firma.pl", {}), "invalid_url"],
    [await failOf("plik2.pl", { "https://plik2.pl/": () => new Response("%PDF", { headers: { "content-type": "application/pdf" } }) }), "not_html"],
    [await failOf("petla.pl", { "https://petla.pl/": redirect("/a"), "https://petla.pl/a": redirect("https://petla.pl/") }), "too_many_redirects"],
    [await failOf("zly.pl", { "https://zly.pl/": redirect("http://[::1]/") }), "blocked"],
  ]
  for (const [r, tag] of notDown) ok(!r.ok && r.tag === tag && r.out.code === undefined && !errorIsDown(r.tag), `${tag} has no code and is not down`)
  const crash = await runAudit("awaria.pl", { fetch: async () => ({ status: 200, headers: null }), now: () => NOW, lang: "pl" })
  ok(!crash.ok && crash.reason === "engine" && crash.code === undefined && !errorIsDown(failureTag(crash)), "engine exception has no code and is not down")
}
{
  const tags = {
    timeout: true,
    "unreachable:dns": true,
    "unreachable:tls": true,
    "unreachable:connect": true,
    "unreachable:server": true,
    "unreachable:denied": false,
    "unreachable:missing": false,
    unreachable: false,
    blocked: false,
    invalid_url: false,
    not_html: false,
    too_many_redirects: false,
    "": false,
    "UNREACHABLE:DNS": false,
  }
  for (const [tag, down] of Object.entries(tags)) ok(errorIsDown(tag) === down, `errorIsDown(${JSON.stringify(tag)}) is ${down}`)
  ok(errorIsDown(null) === false && errorIsDown(undefined) === false, "errorIsDown is false for null and undefined")
  ok(failureTag({ ok: false, reason: "timeout", message: "x" }) === "timeout", "failureTag without code is the reason")
  ok(failureTag({ ok: false, reason: "unreachable", message: "x", code: "denied" }) === "unreachable:denied", "failureTag joins reason and code")
  const codes = ["dns", "tls", "connect", "server", "denied", "missing"]
  ok(codes.every((code) => failureTag({ ok: false, reason: "too_many_redirects", message: "x", code }).length <= 40), "failureTag stays within 40 characters")
}

const servers = []
const listen = (onConnection) =>
  new Promise((resolve, reject) => {
    const server = net.createServer(onConnection)
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      servers.push(server)
      resolve(server.address().port)
    })
  })
async function closedPort() {
  const server = net.createServer()
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))
  return port
}
async function realError(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) })
    await res.arrayBuffer()
    return null
  } catch (err) {
    return err
  }
}
try {
  const refusedPort = await closedPort()
  const resetPort = await listen((socket) => socket.destroy())
  const plainPort = await listen((socket) => {
    socket.on("error", () => {})
    socket.end("HTTP/1.1 200 OK\r\ncontent-length: 2\r\n\r\nok")
  })
  const real = [
    ["connection refused", `http://127.0.0.1:${refusedPort}/`, "connect"],
    ["connection reset", `http://127.0.0.1:${resetPort}/`, "connect"],
    ["tls handshake with a non-tls server", `https://127.0.0.1:${plainPort}/`, "tls"],
  ]
  for (const [label, url, code] of real) {
    const err = await realError(url)
    const detail = err ? classifyError(err).detail : "no error"
    const expected = code === "tls" ? ["tls"] : ["refused", "network"]
    ok(expected.includes(detail), `real fetch error for ${label} is classified as ${expected.join(" or ")} (${detail})`)
    const target = { "https://": url, "http://": `http://127.0.0.1:${refusedPort}/` }
    const viaReal = (u, init) => fetch(u.startsWith("https://") ? target["https://"] : target["http://"], init)
    const out = await runAudit("prawdziwa.pl", { fetch: viaReal, now: Date.now, lang: "pl" })
    ok(!out.ok && out.code === code && errorIsDown(failureTag(out)), `real ${label} ends as unreachable:${code} and counts as down (${out.ok ? "ok" : failureTag(out)})`)
  }
} catch (err) {
  console.log(`(local socket tests skipped: ${err instanceof Error ? err.message : String(err)})`)
} finally {
  for (const server of servers) server.close()
}

const hostile = [
  "<",
  "<<<<<<",
  "<a href='unterminated",
  "<!-- never closed",
  "<script>var a = '</scr' + 'ipt>'; " + "x".repeat(100_000),
  "<div " + "x=\"".repeat(20_000),
  "<".repeat(100_000),
  "<!--".repeat(50_000),
  "<script>" + "</scrip".repeat(100_000),
  "<a " + "b ".repeat(100_000) + ">",
  "<p>" + "&amp;&#x1F600;&#99999999;&bogus;".repeat(10_000),
  "<title>" + "a".repeat(200_000),
  "<form><input type=email><textarea>" + "z".repeat(50_000),
  null,
]
let threw = false
const started = Date.now()
for (const input of hostile) {
  try {
    parseHtml(input)
  } catch {
    threw = true
  }
}
ok(!threw, "parser survives broken and hostile markup")
ok(Date.now() - started < 3000, `hostile markup parsed quickly (${Date.now() - started} ms)`)
{
  const f = fakeFetch({ "https://zepsuta.pl/": html("<html><body><div><p>Niedomknięte <b>tagi <i>wszędzie <a href=x>link") })
  const out = await runAudit("zepsuta.pl", { fetch: f.fetch, now: f.now, lang: "pl" })
  ok(out.ok, "broken html still produces a result")
}
{
  const doc = parseHtml("<HTML LANG=PL><HEAD><META NAME=VIEWPORT CONTENT=width=device-width><TITLE>Test &amp; więcej</TITLE></HEAD><BODY><H1>Nagłówek</H1><script>if (a<b) document.write('<h1>x</h1>')</script></BODY></HTML>")
  ok(doc.byName.get("html")[0].attrs.lang === "PL", "uppercase unquoted attributes parsed")
  ok(doc.byName.get("meta")[0].attrs.content === "width=device-width", "unquoted value with equals sign kept")
  ok(doc.byName.get("title")[0].text === "Test & więcej", "title entities decoded")
  ok(doc.byName.get("h1").length === 1, "markup inside scripts is not parsed as tags")
  ok(doc.byName.get("meta")[0].inHead && !doc.byName.get("h1")[0].inHead, "head and body detected")
}

ok(findPhones("Zadzwoń: 500 600 700").length === 1, "spaced mobile number found")
ok(findPhones("tel. (12) 345 67 89").length === 1, "landline with area code found")
ok(findPhones("+48 500-600-700").length === 1, "number with country code found")
ok(findPhones("NIP: 123-456-78-90, REGON 123456789").length === 0, "NIP and REGON are not phones")
ok(findPhones("Konto: 61 1090 1014 0000 0712 1981 2874").length === 0, "bank account is not a phone")
ok(findPhones("Cena 123456789 zł").length === 0, "plain digit run without context ignored")
ok(findEmails("Pisz na biuro@firma.pl lub logo@2x.png").join() === "biuro@firma.pl", "email found and image name ignored")
ok(findEmails("@".repeat(5000) + "a".repeat(5000)).length === 0, "email scan bounded on hostile text")
ok(findAddress("Adres: ul. Długa 5, 30-001 Kraków") === "ul. Długa 5, 30-001 Kraków", "street and postal code found")
ok(findHours(fold("Godziny otwarcia: pon-pt 8:00-16:00")), "opening hours found")
ok(!findHours(fold("Masz własne: formularz kontaktowy, mapa, godziny otwarcia, rezerwacje online")), "feature list mentioning hours is not hours")
ok(robotsInfo("User-agent: *\nDisallow: /").blocksAll, "robots disallow all detected")
ok(!robotsInfo("User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nAllow: /").blocksAll, "googlebot group overrides star group")
ok(robotsInfo("Sitemap: https://x.pl/s.xml").sitemaps[0] === "https://x.pl/s.xml", "robots sitemap line read")

{
  const checks = [
    { id: "a", category: "seo", status: "pass", weight: 1, title: "A", finding: "fa", fix: null },
    { id: "b", category: "seo", status: "warn", weight: 1, title: "B", finding: "fb", fix: "xb" },
    { id: "c", category: "seo", status: "fail", weight: 2, title: "C", finding: "fc", fix: "xc" },
    { id: "d", category: "seo", status: "info", weight: 3, title: "D", finding: "fd", fix: null },
    { id: "e", category: "mobile", status: "fail", weight: 2, title: "E", finding: "fe", fix: "xe" },
    { id: "f", category: "privacy", status: "warn", weight: 3, title: "F", finding: "ff", fix: "xf" },
  ]
  const s = scoreChecks(checks, pl.categories)
  const seo = s.categories.find((c) => c.id === "seo")
  ok(seo.score === 38 && seo.passed === 1 && seo.total === 3, `category score is weight-averaged without info (${seo.score})`)
  ok(s.score === Math.round((37.5 * 20 + 0 * 20 + 50 * 10) / 50), `overall score weights categories (${s.score})`)
  ok(JSON.stringify(s.top) === JSON.stringify(["c", "e", "f"]), `top orders fails first, then weight and category (${s.top})`)
  ok(s.grade === "weak", "grade below 50 is weak")
}
ok(summaryText("good", 0, 0).includes("nie znalazłem w niej problemów"), "good summary without findings says so")
ok(summaryText("good", 0, 2).includes("drobiazgi"), "good summary with only warnings mentions small things")
ok(
  summaryText("good", 1, 2) === "Strona jest w dobrej formie, ale ma 1 wyraźny problem, który warto poprawić w pierwszej kolejności.",
  "good summary with one failure asks to fix it first",
)
ok(
  summaryText("good", 2, 0).includes("2 wyraźne problemy, które warto poprawić") && !summaryText("good", 2, 0).includes("drobiazgi"),
  "good summary with failures never calls them small",
)
ok(summaryText("medium", 2, 3).startsWith("Strona działa, ale ma 2 wyraźne problemy i 3 rzeczy do poprawy"), "medium summary uses Polish plurals")
ok(summaryText("weak", 5, 1).includes("5 wyraźnych problemów i 1 rzecz"), "weak summary uses Polish plurals")

ok(GRADE_LABEL.good && GRADE_LABEL.medium && GRADE_LABEL.weak, "grade labels defined")
ok(Object.keys(CATEGORY_LABEL).length === 7, "category labels defined")

test(`audit engine: ${passed + failures} assertions`, () => {
  assert.deepEqual(failed, [])
})
