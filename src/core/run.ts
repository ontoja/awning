import type { AuditFailure, AuditFailureCode, AuditFailureReason, AuditOutcome, AuditResult, Lang } from "./types.ts"
import { bareHost, checkUrl, parseSiteInput } from "./url.ts"
import { HELPER_TIMEOUT_MS, MAIN_TIMEOUT_MS, MAX_HTML_BYTES, MAX_REDIRECTS, createContext, safeFetch } from "./fetch.ts"
import type { FetchContext, FetchError, Fetched, Fetcher } from "./fetch.ts"
import { parseHtml } from "./parse.ts"
import { hasIconLink, pickAsset, robotsInfo, runChecks } from "./checks.ts"
import type { AxeSummary, Side } from "./checks.ts"
import { scoreChecks } from "./score.ts"
import { sameSite } from "./signals.ts"
import { catalogFor, fmtFor, renderCheck } from "../i18n/index.ts"
import type { Catalog } from "../i18n/types.ts"

export type AuditOptions = {
  lang?: Lang
  allowLocal?: boolean
  browser?: boolean | ((url: string) => Promise<AxeSummary>)
  psiKey?: string | null
  fetch?: typeof fetch
  now?: () => number
}

type Failures = Catalog["failures"]

const EDGE: Record<number, { text: (m: Failures) => string; code: AuditFailureCode }> = {
  521: { text: (m) => m.edgeDown, code: "server" },
  522: { text: (m) => m.edgeDown, code: "server" },
  523: { text: (m) => m.edgeUnreachable, code: "server" },
  525: { text: (m) => m.tls, code: "tls" },
  526: { text: (m) => m.tls, code: "tls" },
  530: { text: (m) => m.edgeDns, code: "dns" },
}

const CONNECT_DETAILS = new Set(["refused", "network", "body"])

function makeFailures(m: Failures, lang: Lang) {
  const f = fmtFor(lang)
  const failure = (reason: AuditFailureReason, message = m[reason], code?: AuditFailureCode, status?: number): AuditFailure => ({
    ok: false,
    reason,
    message,
    ...(code ? { code } : {}),
    ...(status ? { status } : {}),
  })

  const fromFetchError = (error: FetchError): AuditFailure => {
    if (error.reason === "blocked") return failure("blocked", error.detail === "redirect" ? m.redirectBlocked : m.blocked)
    if (error.reason === "too_many_redirects") return failure("too_many_redirects")
    if (error.reason === "timeout") return failure("timeout")
    if (error.reason !== "unreachable") return failure("unreachable")
    if (error.detail === "dns") return failure("unreachable", m.dns, "dns")
    if (error.detail === "tls") return failure("unreachable", m.tls, "tls")
    if (CONNECT_DETAILS.has(error.detail)) return failure("unreachable", m.unreachable, "connect")
    return failure("unreachable")
  }

  const statusFailure = (status: number): AuditFailure => {
    const edge = EDGE[status]
    if (edge) return failure("unreachable", edge.text(m), edge.code, status)
    if (status === 404 || status === 410) return failure("unreachable", m.status404({ status }, f), "missing", status)
    if (status === 401 || status === 403 || status === 429) return failure("unreachable", m.statusDenied({ status }, f), "denied", status)
    if (status >= 500) return failure("unreachable", m.statusServer({ status }, f), "server", status)
    return failure("unreachable", m.statusOther({ status }, f), "denied", status)
  }

  return { failure, fromFetchError, statusFailure, notHtml: (type: string) => failure("not_html", m.notHtmlType({ type }, f)) }
}

function htmlType(page: Fetched): { ok: true } | { ok: false; type: string } {
  const type = (page.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()
  if (type.includes("html")) return { ok: true }
  if (!type) {
    const head = page.body.slice(0, 1024).trimStart().toLowerCase()
    if (head.startsWith("<!doctype html") || head.includes("<html") || head.includes("<head") || head.includes("<body")) return { ok: true }
  }
  return { ok: false, type }
}

const toSide = (r: Fetched | FetchError): Side => {
  if (r.ok) return { status: r.status, headers: r.headers, body: r.body, url: r.url }
  return r.reason === "skipped" || r.detail === "deadline" ? "skipped" : "failed"
}

const helper = (maxBytes: number, maxRedirects = 2, accept = "*/*") => ({ timeoutMs: HELPER_TIMEOUT_MS, maxBytes, maxRedirects, accept })

async function loadMain(ctx: FetchContext, url: URL, local: boolean) {
  const main = { timeoutMs: MAIN_TIMEOUT_MS, maxBytes: MAX_HTML_BYTES, maxRedirects: MAX_REDIRECTS }
  if (local) return { page: await safeFetch(ctx, url, main), httpsProblem: null as string | null }
  const secure = new URL(url.href)
  secure.protocol = "https:"
  const first = await safeFetch(ctx, secure, main)
  const edge = first.ok && first.status in EDGE
  if (first.ok && !edge) return { page: first, httpsProblem: null as string | null }
  if (!edge && !first.ok && first.reason !== "unreachable") return { page: first, httpsProblem: null }
  const plain = new URL(secure.href)
  plain.protocol = "http:"
  const second = await safeFetch(ctx, plain, main)
  const httpsProblem = first.ok ? (EDGE[first.status]?.code === "tls" ? "tls" : "edge") : first.detail
  if (second.ok && (second.status < 400 || !first.ok)) return { page: second, httpsProblem }
  return { page: first, httpsProblem }
}

async function audit(input: string, fetcher: Fetcher, now: () => number, lang: Lang, allowLocal: boolean, browser: AuditOptions["browser"], psiKey: string | null, rawFetch: typeof fetch): Promise<AuditOutcome> {
  const catalog = catalogFor(lang)
  const fail = makeFailures(catalog.failures, lang)
  const checked = parseSiteInput(input, { allowLocal })
  if (!checked.ok) return fail.failure(checked.reason)
  const inputUrl = checked.url
  const local = allowLocal && !checkUrl(inputUrl).ok
  const started = now()
  const ctx = createContext(fetcher, now, { allowLocal, acceptLanguage: lang === "pl" ? "pl,en;q=0.5" : "en,*;q=0.5" })

  const { page, httpsProblem } = await loadMain(ctx, inputUrl, local)
  if (!page.ok) return fail.fromFetchError(page)
  if (page.status >= 400) return fail.statusFailure(page.status)
  const html = htmlType(page)
  if (!html.ok) return fail.notHtml(html.type)

  const finalUrl = page.url
  const doc = parseHtml(page.body)
  const origin = `${finalUrl.protocol}//${finalUrl.host}`

  const probeUrl = new URL(`${finalUrl.pathname}${finalUrl.search}`, `http://${finalUrl.host}`)
  const robotsUrl = new URL("/robots.txt", origin)
  const [probeResult, robotsResult] = await Promise.all([
    finalUrl.protocol === "https:" && !local ? safeFetch(ctx, probeUrl, { ...helper(0, 0), follow: false }) : Promise.resolve(null),
    safeFetch(ctx, robotsUrl, helper(100_000, 2, "text/plain,*/*;q=0.5")),
  ])
  const robots = toSide(robotsResult)

  let sitemapUrl = new URL("/sitemap.xml", origin)
  let sitemapFromRobots = false
  if (typeof robots === "object" && robots.status === 200 && !robots.body.trimStart().startsWith("<")) {
    for (const raw of robotsInfo(robots.body).sitemaps) {
      try {
        const candidate = new URL(raw, origin)
        if (checkUrl(candidate, { allowLocal }).ok && sameSite(candidate.hostname, finalUrl.hostname)) {
          sitemapUrl = candidate
          sitemapFromRobots = true
          break
        }
      } catch {
        continue
      }
    }
  }

  const assetUrl = pickAsset(doc, finalUrl)
  const needFavicon = !hasIconLink(doc)
  const scan = !browser ? null : typeof browser === "function" ? browser : (await import("../browser/axe.ts")).runAxe
  const psiRun = psiKey && !local ? import("../psi/client.ts").then((m) => m.runPsi(finalUrl.href, psiKey, rawFetch)) : Promise.resolve(null)
  const sitemapDirs: string[] = []
  for (let dir = finalUrl.pathname.replace(/[^/]*$/, ""); dir !== "/" && sitemapDirs.length < 3; dir = dir.replace(/[^/]+\/$/, "")) sitemapDirs.push(dir)
  const isSitemap = (res: Awaited<ReturnType<typeof safeFetch>>) =>
    res.ok && res.status === 200 && (/<urlset|<sitemapindex/i.test(res.body.slice(0, 5000)) || res.url.pathname.endsWith(".gz"))
  const fetchSitemap = async () => {
    const first = await safeFetch(ctx, sitemapUrl, helper(20_000, 2, "application/xml,text/xml,*/*;q=0.5"))
    if (sitemapFromRobots || isSitemap(first)) return first
    for (const dir of sitemapDirs) {
      const next = await safeFetch(ctx, new URL(`${dir}sitemap.xml`, origin), helper(20_000, 2, "application/xml,text/xml,*/*;q=0.5"))
      if (isSitemap(next)) return next
    }
    return first
  }
  const [sitemapResult, assetResult, faviconResult, axe, psi] = await Promise.all([
    fetchSitemap(),
    assetUrl ? safeFetch(ctx, assetUrl, helper(0, 1)) : Promise.resolve(null),
    needFavicon ? safeFetch(ctx, new URL("/favicon.ico", origin), helper(0, 2, "image/*,*/*;q=0.5")) : Promise.resolve(null),
    scan ? scan(finalUrl.href) : Promise.resolve(null),
    psiRun,
  ])

  const { checks: raw, tech } = runChecks({
    inputUrl,
    finalUrl,
    local,
    httpsProblem,
    headers: page.headers,
    ttfbMs: page.ttfbMs,
    redirects: page.redirects,
    bytes: page.bytes,
    truncated: page.truncated,
    doc,
    httpProbe: probeResult ? toSide(probeResult) : "skipped",
    robots,
    sitemap: toSide(sitemapResult),
    sitemapFromRobots,
    asset: assetResult ? toSide(assetResult) : "skipped",
    favicon: faviconResult ? toSide(faviconResult) : "skipped",
    now: now(),
    axe,
    psi,
  })
  const scored = scoreChecks(raw, catalog.categories)
  const result: AuditResult = {
    version: 2,
    lang,
    url: finalUrl.href,
    host: bareHost(finalUrl.hostname),
    local,
    fetchedAt: new Date(started).toISOString(),
    score: scored.score,
    grade: scored.grade,
    summary: catalog.summary(scored.grade, scored.fails, scored.warns, fmtFor(lang)),
    categories: scored.categories,
    checks: raw.map((check) => renderCheck(check, lang)),
    top: scored.top,
    tech,
    timing: { ttfbMs: page.ttfbMs, totalMs: page.totalMs, htmlBytes: page.bytes },
  }
  return { ok: true, result }
}

export type PageOutcome = { ok: true; url: string; html: string } | AuditFailure

export async function fetchPage(input: string, opts: Omit<AuditOptions, "browser"> = {}): Promise<PageOutcome> {
  const now = opts.now ?? Date.now
  const lang = opts.lang ?? "en"
  const allowLocal = opts.allowLocal ?? false
  const custom = opts.fetch
  const fetcher: Fetcher = custom ? (url, init) => custom(url, init) : (url, init) => fetch(url, init)
  const fail = makeFailures(catalogFor(lang).failures, lang)
  try {
    const checked = parseSiteInput(input, { allowLocal })
    if (!checked.ok) return fail.failure(checked.reason)
    const local = allowLocal && !checkUrl(checked.url).ok
    const ctx = createContext(fetcher, now, { allowLocal, acceptLanguage: lang === "pl" ? "pl,en;q=0.5" : "en,*;q=0.5" })
    const { page } = await loadMain(ctx, checked.url, local)
    if (!page.ok) return fail.fromFetchError(page)
    if (page.status >= 400) return fail.statusFailure(page.status)
    const html = htmlType(page)
    if (!html.ok) return fail.notHtml(html.type)
    return { ok: true, url: page.url.href, html: page.body }
  } catch (err) {
    const out = fail.failure("engine")
    return { ...out, message: `${out.message} (${err instanceof Error ? err.message : String(err)})` }
  }
}

export async function runAudit(input: string, opts: AuditOptions = {}): Promise<AuditOutcome> {
  const now = opts.now ?? Date.now
  const lang = opts.lang ?? "en"
  const custom = opts.fetch
  const fetcher: Fetcher = custom ? (url, init) => custom(url, init) : (url, init) => fetch(url, init)
  try {
    const psiKey = opts.psiKey === undefined ? (typeof process !== "undefined" ? process.env.AWNING_PSI_KEY?.trim() || null : null) : opts.psiKey
    return await audit(input, fetcher, now, lang, opts.allowLocal ?? false, opts.browser, psiKey, custom ?? fetch)
  } catch (err) {
    const fail = makeFailures(catalogFor(lang).failures, lang)
    const out = fail.failure("engine")
    return { ...out, message: `${out.message} (${err instanceof Error ? err.message : String(err)})` }
  }
}
