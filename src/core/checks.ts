import type { AuditCategoryId, AuditStatus, AuditTech, Params, RawCheck } from "./types.ts"
import type { Doc, Tag } from "./parse.ts"
import { tagsOf } from "./parse.ts"
import { fold } from "./format.ts"
import { bareHost } from "./url.ts"
import { RESPONSIVE_BUILDERS, collectSignals, displayPhone, isLocalType, sameSite, telHref } from "./signals.ts"
import type { Signals } from "./signals.ts"

export type Side = { status: number; headers: Headers; body: string; url: URL } | "failed" | "skipped"

export type CheckInput = {
  inputUrl: URL
  finalUrl: URL
  local: boolean
  httpsProblem: string | null
  headers: Headers
  ttfbMs: number
  redirects: number
  bytes: number
  truncated: boolean
  doc: Doc
  httpProbe: Side
  robots: Side
  sitemap: Side
  sitemapFromRobots: boolean
  asset: Side
  favicon: Side
  now: number
  axe: AxeSummary | null
  psi?: PsiSummary | null
}

export type AxeViolation = { id: string; impact: "critical" | "serious" | "moderate" | "minor" | null; help: string; nodes: number }

export type { PsiSummary } from "../psi/client.ts"
import type { PsiSummary } from "../psi/client.ts"

export type AxeSummary = { ok: true; violations: AxeViolation[] } | { ok: false; reason: "missing" | "error"; message: string }

type Def = { id: string; category: AuditCategoryId; weight: number }

const result = (def: Def, status: AuditStatus, variant: string, params: Params = {}, fixVariant: string | null = null): RawCheck => ({
  id: def.id,
  category: def.category,
  status,
  weight: def.weight,
  variant,
  params,
  fixVariant: status === "warn" || status === "fail" ? (fixVariant ?? variant) : null,
})

const COMMON = { notHttps: "@notHttps", skipped: "@skipped", local: "@local", browserOff: "@browserOff" } as const

const rel = (tag: Tag) => (tag.attrs.rel ?? "").toLowerCase().split(/\s+/)

export function robotsInfo(body: string): { blocksAll: boolean; sitemaps: string[] } {
  const groups = new Map<string, { disallowRoot: boolean; allowRoot: boolean }>()
  const sitemaps: string[] = []
  let agents: string[] = []
  let inRules = false
  for (const raw of body.split(/\r?\n/).slice(0, 3000)) {
    const line = raw.replace(/#.*/, "").trim()
    const colon = line.indexOf(":")
    if (colon < 0) continue
    const key = line.slice(0, colon).trim().toLowerCase()
    const value = line.slice(colon + 1).trim()
    if (key === "user-agent") {
      if (inRules) {
        agents = []
        inRules = false
      }
      agents.push(value.toLowerCase())
    } else if (key === "disallow" || key === "allow") {
      inRules = true
      for (const agent of agents) {
        const group = groups.get(agent) ?? { disallowRoot: false, allowRoot: false }
        if (key === "disallow" && value === "/") group.disallowRoot = true
        if (key === "allow" && (value === "/" || value === "/$")) group.allowRoot = true
        groups.set(agent, group)
      }
    } else if (key === "sitemap" && sitemaps.length < 10) {
      sitemaps.push(value)
    }
  }
  const effective = groups.get("googlebot") ?? groups.get("*")
  return { blocksAll: !!effective && effective.disallowRoot && !effective.allowRoot, sitemaps }
}

const isRealText = (side: Side): side is Exclude<Side, "failed" | "skipped"> =>
  typeof side === "object" &&
  side.status === 200 &&
  !(side.headers.get("content-type") ?? "").toLowerCase().includes("html") &&
  !side.body.trimStart().startsWith("<")

function securityChecks(input: CheckInput): RawCheck[] {
  const https = input.finalUrl.protocol === "https:"
  const out: RawCheck[] = []
  const httpsDef: Def = { id: "https", category: "security", weight: 3 }
  const redirectDef: Def = { id: "http-redirect", category: "security", weight: 2 }
  const mixedDef: Def = { id: "mixed-content", category: "security", weight: 2 }
  const hstsDef: Def = { id: "hsts", category: "security", weight: 1 }

  if (input.local) {
    for (const def of [httpsDef, redirectDef, hstsDef]) out.push(result(def, "info", COMMON.local))
  } else {
    if (https) out.push(result(httpsDef, "pass", "pass"))
    else if (input.httpsProblem === "tls") out.push(result(httpsDef, "fail", "tls", {}, "ssl"))
    else if (!input.httpsProblem) out.push(result(httpsDef, "fail", "downgrade", {}, "ssl"))
    else out.push(result(httpsDef, "fail", "httpOnly", {}, "ssl"))

    const probe = input.httpProbe
    if (!https) out.push(result(redirectDef, "info", COMMON.notHttps))
    else if (probe === "skipped") out.push(result(redirectDef, "info", COMMON.skipped))
    else if (probe === "failed") out.push(result(redirectDef, "info", "noHttp"))
    else {
      const location = probe.headers.get("location")
      let target: URL | null = null
      try {
        target = location ? new URL(location, probe.url) : null
      } catch {
        target = null
      }
      if (probe.status >= 300 && probe.status < 400 && target?.protocol === "https:") out.push(result(redirectDef, "pass", "pass"))
      else if (probe.status >= 300 && probe.status < 400 && target) out.push(result(redirectDef, "warn", "indirect"))
      else if (probe.status >= 200 && probe.status < 300) out.push(result(redirectDef, "fail", "servesHttp", {}, "redirect"))
      else out.push(result(redirectDef, "warn", "error", { status: probe.status }, "redirect"))
    }
  }

  if (!https) out.push(result(mixedDef, "info", input.local ? COMMON.local : COMMON.notHttps))
  else {
    let active = 0
    let passive = 0
    let example = ""
    const insecure = (value: string | undefined) => !!value && value.trim().toLowerCase().startsWith("http://")
    const note = (value: string, isActive: boolean) => {
      if (isActive) active++
      else passive++
      if (!example) {
        try {
          example = new URL(value.trim()).hostname
        } catch {
          example = ""
        }
      }
    }
    for (const tag of input.doc.tags) {
      const a = tag.attrs
      switch (tag.name) {
        case "script":
        case "iframe":
        case "embed":
          if (insecure(a.src)) note(a.src, true)
          break
        case "object":
          if (insecure(a.data)) note(a.data, true)
          break
        case "form":
          if (insecure(a.action)) note(a.action, true)
          break
        case "link": {
          const r = rel(tag)
          if (insecure(a.href) && r.includes("stylesheet")) note(a.href, true)
          else if (insecure(a.href) && (r.includes("icon") || r.includes("preload"))) note(a.href, false)
          break
        }
        case "img":
        case "source":
        case "video":
        case "audio":
          if (insecure(a.src)) note(a.src, false)
          else if (insecure(a.srcset)) note(a.srcset, false)
          else if (insecure(a.poster)) note(a.poster, false)
          break
      }
    }
    const total = active + passive
    if (!total) out.push(result(mixedDef, "pass", "pass"))
    else if (active) out.push(result(mixedDef, "fail", "active", { total, example: example || null }))
    else out.push(result(mixedDef, "warn", "passive", { total, example: example || null }))
  }

  if (!input.local) {
    if (!https) out.push(result(hstsDef, "info", COMMON.notHttps))
    else {
      const hsts = (input.headers.get("strict-transport-security") ?? "").toLowerCase()
      const maxAge = Number(/max-age\s*=\s*"?(\d+)/.exec(hsts)?.[1] ?? "0")
      if (maxAge > 0) out.push(result(hstsDef, "pass", "pass"))
      else out.push(result(hstsDef, "warn", "missing"))
    }
  }
  const order = ["https", "http-redirect", "mixed-content", "hsts"]
  return out.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
}

function mobileChecks(input: CheckInput, s: Signals): RawCheck[] {
  const { doc } = input
  const out: RawCheck[] = []
  const viewportTag = tagsOf(doc, "meta").find((m) => (m.attrs.name ?? "").trim().toLowerCase() === "viewport")
  const viewport = (viewportTag?.attrs.content ?? "").toLowerCase().replace(/\s+/g, "")

  const vpDef: Def = { id: "viewport", category: "mobile", weight: 3 }
  const fixedWidth = /(?:^|[,;])width=(\d{3,5})/.exec(viewport)
  const maxScale = /maximum-scale=([\d.]+)/.exec(viewport)
  if (!viewportTag) out.push(result(vpDef, "fail", "missing"))
  else if (fixedWidth) out.push(result(vpDef, "fail", "fixed", { width: Number(fixedWidth[1]) }))
  else if (!viewport.includes("width=device-width")) out.push(result(vpDef, "warn", "noDeviceWidth"))
  else if (viewport.includes("user-scalable=no") || viewport.includes("user-scalable=0") || (maxScale && Number(maxScale[1]) < 2))
    out.push(result(vpDef, "warn", "noZoom"))
  else out.push(result(vpDef, "pass", "pass"))

  const respDef: Def = { id: "responsive", category: "mobile", weight: 2 }
  const styles = tagsOf(doc, "style").map((t) => t.text.toLowerCase())
  const classes: string[] = []
  for (const tag of doc.tags) if (tag.attrs.class && classes.length < 5000) classes.push(tag.attrs.class.toLowerCase())
  const classBlob = ` ${classes.join(" ")} `
  const assetBlob = [...tagsOf(doc, "link").map((l) => (l.attrs.href ?? "").toLowerCase()), ...tagsOf(doc, "script").map((l) => (l.attrs.src ?? "").toLowerCase())].join(" ")
  let kind: string | null = null
  let name: string | null = null
  if (s.builder && RESPONSIVE_BUILDERS.has(s.builder)) {
    kind = "builder"
    name = s.builder
  } else if (styles.some((css) => /@media[^{]{0,200}(?:max|min)-width/.test(css)) || tagsOf(doc, "link").some((l) => (l.attrs.media ?? "").toLowerCase().includes("width"))) kind = "media"
  else if (/\scol-(?:xs|sm|md|lg|xl)-/.test(classBlob) || assetBlob.includes("bootstrap")) name = "Bootstrap"
  else if (/\s(?:sm|md|lg|xl):[a-z]/.test(classBlob)) name = "Tailwind"
  else if (classBlob.includes("elementor")) name = "Elementor"
  else if (classBlob.includes("et_pb_")) name = "Divi"
  else if (classBlob.includes("wp-block-columns") || classBlob.includes("wp-container-")) kind = "wpBlocks"
  if (name && !kind) kind = "framework"
  if (kind) out.push(result(respDef, "pass", "pass", { kind, name }))
  else if (viewportTag && viewport.includes("width=device-width")) out.push(result(respDef, "info", "external"))
  else out.push(result(respDef, "warn", "noSigns"))

  const fixedDef: Def = { id: "fixed-width", category: "mobile", weight: 2 }
  let tableWidth = 0
  let otherWidth = 0
  const layoutTags = new Set(["div", "table", "td", "body", "center", "section", "main", "header", "footer", "article", "nav", "ul"])
  for (const tag of doc.tags) {
    if (!layoutTags.has(tag.name)) continue
    const attrWidth = Number(/^\s*(\d{3,5})\s*(?:px)?\s*$/.exec(tag.attrs.width ?? "")?.[1] ?? "0")
    const styleWidth = Number(/(?:^|[;\s])(?:min-)?width\s*:\s*(\d{3,5})(?:\.\d+)?px/i.exec(tag.attrs.style ?? "")?.[1] ?? "0")
    const width = Math.max(attrWidth, styleWidth)
    if (width < 800) continue
    if ((tag.name === "table" || tag.name === "td") && attrWidth >= 800) tableWidth = Math.max(tableWidth, attrWidth)
    else otherWidth = Math.max(otherWidth, width)
  }
  if (tableWidth) out.push(result(fixedDef, "fail", "tables", { width: tableWidth }, "width"))
  else if (otherWidth) out.push(result(fixedDef, "warn", "elements", { width: otherWidth }, "width"))
  else out.push(result(fixedDef, "pass", "pass"))

  const telDef: Def = { id: "tel-link", category: "mobile", weight: 2 }
  if (s.telLinks.length) out.push(result(telDef, "pass", "pass"))
  else if (s.phones.length) out.push(result(telDef, "fail", "notTappable", { phone: s.phones[0], href: telHref(s.phoneNumbers[0]) }))
  else out.push(result(telDef, "info", "noPhone"))
  return out
}

function speedChecks(input: CheckInput, s: Signals): RawCheck[] {
  const { doc } = input
  const out: RawCheck[] = []

  const ttfbDef: Def = { id: "ttfb", category: "speed", weight: 3 }
  const t = input.ttfbMs
  if (t <= 800) out.push(result(ttfbDef, "pass", "pass", { ms: t }))
  else if (t <= 1800) out.push(result(ttfbDef, "warn", "slow", { ms: t }))
  else out.push(result(ttfbDef, "fail", "verySlow", { ms: t }))

  const sizeDef: Def = { id: "html-size", category: "speed", weight: 2 }
  if (input.truncated) out.push(result(sizeDef, "fail", "truncated", { bytes: input.bytes }, "heavy"))
  else if (input.bytes <= 250_000) out.push(result(sizeDef, "pass", "pass", { bytes: input.bytes }))
  else if (input.bytes <= 700_000) out.push(result(sizeDef, "warn", "large", { bytes: input.bytes }, "heavy"))
  else out.push(result(sizeDef, "fail", "huge", { bytes: input.bytes }, "heavy"))

  const gzipDef: Def = { id: "compression", category: "speed", weight: 2 }
  const encoding = (input.headers.get("content-encoding") ?? "").toLowerCase()
  const known = ["br", "gzip", "zstd", "deflate"].find((e) => encoding.includes(e))
  if (known) out.push(result(gzipDef, "pass", "pass", { encoding: known === "br" ? "brotli" : known }))
  else if (input.bytes < 2000) out.push(result(gzipDef, "info", "tiny"))
  else out.push(result(gzipDef, "warn", "missing"))

  const blockDef: Def = { id: "render-blocking", category: "speed", weight: 2 }
  let scripts = 0
  let styles = 0
  for (const tag of doc.tags) {
    if (!tag.inHead) continue
    if (tag.name === "script" && tag.attrs.src) {
      const type = (tag.attrs.type ?? "").trim().toLowerCase()
      const js = !type || type === "text/javascript" || type === "application/javascript"
      if (js && !("async" in tag.attrs) && !("defer" in tag.attrs)) scripts++
    }
    if (tag.name === "link" && rel(tag).includes("stylesheet") && tag.attrs.href && !("disabled" in tag.attrs)) {
      const media = (tag.attrs.media ?? "all").trim().toLowerCase()
      if (media !== "print" && media !== "none") styles++
    }
  }
  const blocking = scripts + styles
  const blockParams = { count: blocking, scripts, styles }
  if (blocking === 0) out.push(result(blockDef, "pass", "none"))
  else if (blocking <= 4) out.push(result(blockDef, "pass", "few", blockParams))
  else out.push(result(blockDef, blocking <= 10 ? "warn" : "fail", "many", blockParams))

  const img = s.images
  const lazyDef: Def = { id: "lazy-images", category: "speed", weight: 1 }
  if (img.total < 4) out.push(result(lazyDef, "info", "few"))
  else if (img.lazy > 0 && img.lazy * 3 >= img.total) out.push(result(lazyDef, "pass", "pass", { lazy: img.lazy, total: img.total }))
  else if (img.lazy > 0) out.push(result(lazyDef, "warn", "some", { lazy: img.lazy, total: img.total }, "lazy"))
  else out.push(result(lazyDef, "warn", "none", { total: img.total }, "lazy"))

  const dimDef: Def = { id: "image-dimensions", category: "speed", weight: 1 }
  if (!img.total) out.push(result(dimDef, "info", "noImages"))
  else if (img.sized * 5 >= img.total * 4) out.push(result(dimDef, "pass", "pass", { sized: img.sized, total: img.total }))
  else if (img.sized === 0) out.push(result(dimDef, "warn", "none", { total: img.total }, "size"))
  else out.push(result(dimDef, "warn", "some", { sized: img.sized, total: img.total }, "size"))

  const fmtDef: Def = { id: "image-formats", category: "speed", weight: 1 }
  const known2 = img.modern + img.legacy
  if (known2 < 3 && img.total >= 3) out.push(result(fmtDef, "info", "unknown"))
  else if (known2 < 3) out.push(result(fmtDef, "info", "few"))
  else if (img.modern >= img.legacy) out.push(result(fmtDef, "pass", "pass"))
  else if (img.modern > 0) out.push(result(fmtDef, "warn", "some", { modern: img.modern, total: known2 }, "webp"))
  else out.push(result(fmtDef, img.legacy >= 5 ? "fail" : "warn", "none", { legacy: img.legacy }, "webp"))

  const cacheDef: Def = { id: "asset-cache", category: "speed", weight: 1 }
  const asset = input.asset
  if (asset === "skipped" || asset === "failed" || asset.status >= 400) out.push(result(cacheDef, "info", "noAsset"))
  else {
    const cc = (asset.headers.get("cache-control") ?? "").toLowerCase()
    const maxAge = Number(/max-age\s*=\s*(\d+)/.exec(cc)?.[1] ?? "-1")
    const expires = Date.parse(asset.headers.get("expires") ?? "")
    const expiresIn = Number.isFinite(expires) ? Math.round((expires - input.now) / 1000) : -1
    const lifetime = cc.includes("no-store") || cc.includes("no-cache") ? 0 : Math.max(maxAge, expiresIn)
    const days = Math.floor(lifetime / 86400)
    if (lifetime >= 7 * 86400) out.push(result(cacheDef, "pass", "pass", { days }))
    else if (lifetime >= 3600) out.push(result(cacheDef, "warn", "short", { days, hours: Math.floor(lifetime / 3600) }, "cache"))
    else if (asset.headers.get("etag") || asset.headers.get("last-modified")) out.push(result(cacheDef, "warn", "revalidate", {}, "cache"))
    else out.push(result(cacheDef, "fail", "none", {}, "cache"))
  }

  const redirDef: Def = { id: "redirects", category: "speed", weight: 1 }
  const r = input.redirects
  if (r === 0) out.push(result(redirDef, "pass", "none"))
  else if (r === 1) out.push(result(redirDef, "pass", "one"))
  else out.push(result(redirDef, r === 2 ? "warn" : "fail", "many", { count: r }, "chain"))
  return out
}

const GENERIC_TITLES =
  /^(?:home|homepage|home page|strona główna|strona glowna|start|untitled|document|index|welcome|witamy|my wordpress blog|kolejna witryna oparta na wordpressie|just another wordpress site|nowa strona|moja strona|my site|strona|create next app|vite app|react app|my website|website)$/i

function seoChecks(input: CheckInput, s: Signals): RawCheck[] {
  const { doc } = input
  const out: RawCheck[] = []
  const metas = tagsOf(doc, "meta")
  const metaContent = (key: string) =>
    metas.find((m) => (m.attrs.name ?? m.attrs.property ?? "").trim().toLowerCase() === key || (m.attrs.property ?? "").trim().toLowerCase() === key)?.attrs.content?.trim() ?? null

  const titleDef: Def = { id: "title", category: "seo", weight: 3 }
  const titleTag = tagsOf(doc, "title").find((t) => t.inHead) ?? tagsOf(doc, "title")[0]
  const title = titleTag?.text.trim() ?? ""
  const length = [...title].length
  if (!title) out.push(result(titleDef, "fail", "missing", {}, "describe"))
  else if (GENERIC_TITLES.test(title)) out.push(result(titleDef, "warn", "generic", { title }, "describe"))
  else if (length < 15) out.push(result(titleDef, "warn", "short", { title }, "describe"))
  else if (length > 70) out.push(result(titleDef, "warn", "long", { length }))
  else out.push(result(titleDef, "pass", "pass", { title, length }))

  const descDef: Def = { id: "meta-description", category: "seo", weight: 2 }
  const description = metaContent("description") ?? ""
  const descLength = [...description].length
  if (!description) out.push(result(descDef, "fail", "missing", {}, "write"))
  else if (descLength < 50) out.push(result(descDef, "warn", "short", { length: descLength }, "write"))
  else if (descLength > 170) out.push(result(descDef, "warn", "long", { length: descLength }))
  else out.push(result(descDef, "pass", "pass", { length: descLength }))

  const h1Def: Def = { id: "h1", category: "seo", weight: 2 }
  const h1s = tagsOf(doc, "h1")
  if (!h1s.length) out.push(result(h1Def, "fail", "missing"))
  else if (h1s.length > 1) out.push(result(h1Def, "warn", "multiple", { count: h1s.length }))
  else if (!h1s[0].text) out.push(result(h1Def, "warn", "empty"))
  else out.push(result(h1Def, "pass", "pass", { text: h1s[0].text }))

  const langDef: Def = { id: "lang", category: "seo", weight: 1 }
  const lang = (tagsOf(doc, "html")[0]?.attrs.lang ?? "").trim()
  if (!lang) out.push(result(langDef, "warn", "missing", { suggested: s.contentLang }))
  else if (s.contentLang && !lang.toLowerCase().startsWith(s.contentLang)) out.push(result(langDef, "warn", "mismatch", { lang, content: s.contentLang, suggested: s.contentLang }))
  else out.push(result(langDef, "pass", "pass", { lang }))

  const canonDef: Def = { id: "canonical", category: "seo", weight: 1 }
  const canonicalTag = tagsOf(doc, "link").find((l) => rel(l).includes("canonical") && l.attrs.href)
  let canonical: URL | null = null
  try {
    canonical = canonicalTag ? new URL(canonicalTag.attrs.href.trim(), input.finalUrl) : null
  } catch {
    canonical = null
  }
  if (!canonical) out.push(result(canonDef, "warn", "missing"))
  else if (bareHost(canonical.hostname) !== bareHost(input.finalUrl.hostname)) out.push(result(canonDef, "warn", "otherDomain", { host: canonical.hostname }))
  else out.push(result(canonDef, "pass", "pass"))

  const indexDef: Def = { id: "indexing", category: "seo", weight: 3 }
  const robotsMeta = metas
    .filter((m) => ["robots", "googlebot"].includes((m.attrs.name ?? "").trim().toLowerCase()))
    .map((m) => (m.attrs.content ?? "").toLowerCase())
    .join(",")
  const robotsHeader = (input.headers.get("x-robots-tag") ?? "").toLowerCase()
  const robotsTxt = isRealText(input.robots) ? robotsInfo(input.robots.body) : null
  if (robotsMeta.includes("noindex") || robotsMeta.includes("none") || robotsHeader.includes("noindex")) out.push(result(indexDef, "fail", "noindex"))
  else if (robotsTxt?.blocksAll) out.push(result(indexDef, "fail", "robotsBlock"))
  else out.push(result(indexDef, "pass", "pass"))

  const altDef: Def = { id: "img-alt", category: "seo", weight: 1 }
  const img = s.images
  if (!img.total) out.push(result(altDef, "info", "noImages"))
  else if (img.withAlt * 10 >= img.total * 9) out.push(result(altDef, "pass", "pass", { withAlt: img.withAlt, total: img.total }))
  else out.push(result(altDef, img.withAlt * 2 >= img.total ? "warn" : "fail", img.withAlt ? "some" : "none", { withAlt: img.withAlt, total: img.total }, "alt"))

  const ogDef: Def = { id: "open-graph", category: "seo", weight: 1 }
  const ogTitle = metaContent("og:title")
  const ogImage = metaContent("og:image")
  if (ogTitle && ogImage) out.push(result(ogDef, "pass", "pass"))
  else if (ogTitle || ogImage) out.push(result(ogDef, "warn", "partial", { missing: ogTitle ? "image" : "title" }, "og"))
  else out.push(result(ogDef, "fail", "missing", {}, "og"))

  const ldDef: Def = { id: "local-business", category: "seo", weight: 2 }
  const localType = s.ldTypes.find(isLocalType)
  const orgType = s.ldTypes.find((type) => /organization|corporation/i.test(type))
  if (localType) out.push(result(ldDef, "pass", "local", { type: localType }))
  else if (s.nonLocalType) out.push(result(ldDef, "pass", "notLocal", { type: s.nonLocalType }))
  else if (orgType && s.ldAddress) out.push(result(ldDef, "pass", "orgWithAddress", { type: orgType }))
  else if (orgType) out.push(result(ldDef, "warn", "orgOnly", { type: orgType }, "schema"))
  else out.push(result(ldDef, "warn", "missing", {}, "schema"))

  const robotsDef: Def = { id: "robots-txt", category: "seo", weight: 1 }
  const robots = input.robots
  if (robots === "skipped" || robots === "failed") out.push(result(robotsDef, "info", "unchecked"))
  else if (robotsTxt?.blocksAll) out.push(result(robotsDef, "warn", "blocksAll"))
  else if (robotsTxt) out.push(result(robotsDef, "pass", "pass"))
  else if (robots.status >= 500) out.push(result(robotsDef, "info", "serverError", { status: robots.status }))
  else out.push(result(robotsDef, "warn", "missing"))

  const mapDef: Def = { id: "sitemap", category: "seo", weight: 1 }
  const sitemap = input.sitemap
  const validSitemap =
    typeof sitemap === "object" && sitemap.status === 200 && (/<urlset|<sitemapindex/i.test(sitemap.body.slice(0, 5000)) || sitemap.url.pathname.endsWith(".gz"))
  if (validSitemap) out.push(result(mapDef, "pass", "pass", { fromRobots: input.sitemapFromRobots }))
  else if (input.sitemapFromRobots && (sitemap === "skipped" || sitemap === "failed")) out.push(result(mapDef, "pass", "inRobots"))
  else if (sitemap === "skipped" || sitemap === "failed") out.push(result(mapDef, "info", "unchecked"))
  else out.push(result(mapDef, "warn", "missing"))

  const iconDef: Def = { id: "favicon", category: "seo", weight: 1 }
  const fav = input.favicon
  const favOk = typeof fav === "object" && fav.status === 200 && !(fav.headers.get("content-type") ?? "").toLowerCase().includes("html")
  if (hasIconLink(doc) || favOk) out.push(result(iconDef, "pass", "pass"))
  else if (fav === "skipped" || fav === "failed") out.push(result(iconDef, "info", "unchecked"))
  else out.push(result(iconDef, "warn", "missing"))
  return out
}

function contactChecks(input: CheckInput, s: Signals): RawCheck[] {
  const out: RawCheck[] = []
  const thin = s.thin

  const phoneDef: Def = { id: "phone", category: "contact", weight: 3 }
  const shownPhone = s.phones[0] ?? (s.telLinks[0] ? displayPhone(s.telLinks[0]) : null)
  const notLocal = s.nonLocalType ? { type: s.nonLocalType } : null
  if (shownPhone) out.push(result(phoneDef, "pass", "pass", { phone: shownPhone }))
  else if (notLocal) out.push(result(phoneDef, "info", "notLocal", notLocal))
  else if (thin) out.push(result(phoneDef, "warn", "missing", { thin }, "show"))
  else if (s.contactLink) out.push(result(phoneDef, "warn", "contactPage", {}, "show"))
  else out.push(result(phoneDef, "fail", "missing", { thin }, "show"))

  const mailDef: Def = { id: "email-or-form", category: "contact", weight: 2 }
  const hasForm = s.dataForms.length > 0
  const email = s.emails[0]
  if (email && hasForm) out.push(result(mailDef, "pass", "both", { email }))
  else if (email) out.push(result(mailDef, "pass", "email", { email }))
  else if (hasForm) out.push(result(mailDef, "pass", "form"))
  else if (notLocal && s.contactLink) out.push(result(mailDef, "pass", "contactLink"))
  else if (thin) out.push(result(mailDef, "warn", "missing", { thin }, "add"))
  else if (s.contactLink) out.push(result(mailDef, "warn", "contactPage", {}, "add"))
  else out.push(result(mailDef, "fail", "missing", { thin }, "add"))

  const addrDef: Def = { id: "address", category: "contact", weight: 2 }
  if (s.address) out.push(result(addrDef, "pass", "pass", { address: s.address }))
  else if (s.addressFromLd) out.push(result(addrDef, "pass", "inData"))
  else if (notLocal) out.push(result(addrDef, "info", "notLocal", notLocal))
  else out.push(result(addrDef, "warn", "missing", { thin }))

  const hoursDef: Def = { id: "hours", category: "contact", weight: 1 }
  if (s.hours) out.push(result(hoursDef, "pass", "pass"))
  else if (notLocal) out.push(result(hoursDef, "info", "notLocal", notLocal))
  else out.push(result(hoursDef, "warn", "missing", { thin }))

  const mapDef: Def = { id: "map", category: "contact", weight: 1 }
  if (s.map) out.push(result(mapDef, "pass", "pass"))
  else if (notLocal) out.push(result(mapDef, "info", "notLocal", notLocal))
  else out.push(result(mapDef, "warn", "missing", { thin }))

  const socialDef: Def = { id: "social", category: "contact", weight: 1 }
  if (s.social.length) out.push(result(socialDef, "pass", "pass", { profiles: s.social }))
  else out.push(result(socialDef, "warn", "missing", { thin }))

  const yearDef: Def = { id: "copyright", category: "contact", weight: 1 }
  const current = new Date(input.now).getUTCFullYear()
  const year = s.copyrightYear
  if (year === null) out.push(result(yearDef, "info", "noYear"))
  else if (year >= current - 1) out.push(result(yearDef, "pass", "pass", { year }))
  else out.push(result(yearDef, "warn", "stale", { year }))
  return out
}

const CONSENT_WORDS = /rodo|administrator|przetwarza|polityk|prywatnos|zgod|dane osobowe|privacy|consent|regulamin|gdpr|personal data|data controller|terms|datenschutz/

function privacyChecks(s: Signals): RawCheck[] {
  const out: RawCheck[] = []
  const trackDef: Def = { id: "trackers", category: "privacy", weight: 3 }
  const trackers = s.trackers
  if (!trackers.length) out.push(result(trackDef, "pass", "none"))
  else if (s.consentTool) out.push(result(trackDef, "pass", "withConsent", { trackers, tool: s.consentTool }))
  else if (s.cookieNotice) out.push(result(trackDef, "warn", "unclear", { trackers }))
  else if (!s.directTrackers) out.push(result(trackDef, "warn", "gtmOnly", { trackers }))
  else out.push(result(trackDef, "fail", "noConsent", { trackers }, "banner"))

  const policyDef: Def = { id: "privacy-policy", category: "privacy", weight: 2 }
  const collects = s.dataForms.length > 0 ? "form" : trackers.length ? "trackers" : null
  if (s.privacyLink) out.push(result(policyDef, "pass", "pass"))
  else if (collects) out.push(result(policyDef, "fail", "collects", { collects }, "add"))
  else out.push(result(policyDef, "warn", "missing", { thin: s.thin }, "add"))

  const formDef: Def = { id: "form-consent", category: "privacy", weight: 1 }
  if (!s.dataForms.length) out.push(result(formDef, "info", "noForm"))
  else if (s.dataForms.every((form) => CONSENT_WORDS.test(fold(form.text)))) out.push(result(formDef, "pass", "pass"))
  else out.push(result(formDef, "warn", "missing"))
  return out
}

const SKIP_INPUT = new Set(["hidden", "submit", "button", "reset", "image"])
const hasName = (tag: Tag) => !!((tag.attrs["aria-label"] ?? "").trim() || (tag.attrs["aria-labelledby"] ?? "").trim() || (tag.attrs.title ?? "").trim())
const hidden = (tag: Tag) => tag.attrs["aria-hidden"] === "true" || "hidden" in tag.attrs || /display\s*:\s*none/i.test(tag.attrs.style ?? "")

function accessibilityChecks(input: CheckInput): RawCheck[] {
  const { doc } = input
  const out: RawCheck[] = []

  const labelDef: Def = { id: "form-labels", category: "accessibility", weight: 2 }
  const labelled = new Set(tagsOf(doc, "label").map((l) => (l.attrs.for ?? "").trim()).filter(Boolean))
  const controls = doc.tags.filter((tag) => {
    if (tag.name === "select" || tag.name === "textarea") return !hidden(tag)
    if (tag.name !== "input") return false
    return !SKIP_INPUT.has((tag.attrs.type ?? "text").trim().toLowerCase()) && !hidden(tag)
  })
  const unlabelled = controls.filter((tag) => !tag.inLabel && !hasName(tag) && !labelled.has((tag.attrs.id ?? "").trim()))
  if (!controls.length) out.push(result(labelDef, "info", "noFields"))
  else if (!unlabelled.length) out.push(result(labelDef, "pass", "pass", { total: controls.length }))
  else {
    const placeholderOnly = unlabelled.filter((tag) => (tag.attrs.placeholder ?? "").trim()).length
    out.push(result(labelDef, unlabelled.length * 2 >= controls.length ? "fail" : "warn", "missing", { missing: unlabelled.length, total: controls.length, placeholderOnly }, "label"))
  }

  const headDef: Def = { id: "heading-order", category: "accessibility", weight: 1 }
  const levels = doc.tags.filter((tag) => /^h[1-6]$/.test(tag.name) && !hidden(tag)).map((tag) => Number(tag.name[1]))
  let skip: [number, number] | null = null
  for (let i = 1; i < levels.length && !skip; i++) if (levels[i] > levels[i - 1] + 1) skip = [levels[i - 1], levels[i]]
  if (levels.length < 2) out.push(result(headDef, "info", "few"))
  else if (skip) out.push(result(headDef, "warn", "skipped", { from: skip[0], to: skip[1] }, "order"))
  else out.push(result(headDef, "pass", "pass", { count: levels.length }))

  const linkDef: Def = { id: "link-names", category: "accessibility", weight: 2 }
  const links = tagsOf(doc, "a").filter((a) => a.attrs.href !== undefined && !hidden(a))
  const emptyLinks = links.filter((a) => !a.text.trim() && !a.innerName && !hasName(a))
  if (!links.length) out.push(result(linkDef, "info", "noLinks"))
  else if (!emptyLinks.length) out.push(result(linkDef, "pass", "pass", { total: links.length }))
  else {
    const example = emptyLinks.map((a) => a.attrs.href.trim()).find(Boolean) ?? null
    out.push(result(linkDef, emptyLinks.length >= 3 ? "fail" : "warn", "unnamed", { count: emptyLinks.length, example }, "name"))
  }

  const buttonDef: Def = { id: "button-names", category: "accessibility", weight: 2 }
  const buttons = tagsOf(doc, "button").filter((b) => !hidden(b))
  const emptyButtons = buttons.filter((b) => !b.text.trim() && !b.innerName && !hasName(b))
  if (!buttons.length) out.push(result(buttonDef, "info", "noButtons"))
  else if (!emptyButtons.length) out.push(result(buttonDef, "pass", "pass", { total: buttons.length }))
  else out.push(result(buttonDef, emptyButtons.length >= 3 ? "fail" : "warn", "unnamed", { count: emptyButtons.length }, "name"))

  const frameDef: Def = { id: "iframe-title", category: "accessibility", weight: 1 }
  const frames = tagsOf(doc, "iframe").filter((f) => !hidden(f) && f.attrs.width !== "0" && f.attrs.height !== "0")
  const untitled = frames.filter((f) => !hasName(f))
  if (!frames.length) out.push(result(frameDef, "info", "noFrames"))
  else if (!untitled.length) out.push(result(frameDef, "pass", "pass"))
  else out.push(result(frameDef, "warn", "missing", { count: untitled.length }))

  const axeDef: Def = { id: "browser-scan", category: "accessibility", weight: 3 }
  if (!input.axe) out.push(result(axeDef, "info", COMMON.browserOff))
  else if (!input.axe.ok) out.push(result(axeDef, "info", "unavailable", { reason: input.axe.reason, message: input.axe.message }))
  else {
    const v = input.axe.violations
    const severe = v.filter((x) => x.impact === "critical" || x.impact === "serious")
    const rules = v.slice(0, 5).map((x) => `${x.help} (${x.id})`)
    const contrast = v.find((x) => x.id === "color-contrast")?.nodes ?? 0
    if (!v.length) out.push(result(axeDef, "pass", "pass"))
    else out.push(result(axeDef, severe.length ? "fail" : "warn", "issues", { count: v.length, severe: severe.length, rules, contrast }, "issues"))
  }
  return out
}

function pagespeedCheck(psi: PsiSummary | null | undefined): RawCheck {
  const def: Def = { id: "pagespeed", category: "speed", weight: 3 }
  if (!psi) return result(def, "info", "off")
  if (!psi.ok) return result(def, "info", "unavailable", { message: psi.message })
  const params = { performance: psi.performance, lcp: psi.lcpMs === null ? null : Math.round(psi.lcpMs / 100) / 10, cls: psi.cls === null ? null : Math.round(psi.cls * 100) / 100, inp: psi.fieldInpMs, field: psi.fieldCategory }
  if (psi.performance >= 90) return result(def, "pass", "pass", params)
  return result(def, psi.performance >= 50 ? "warn" : "fail", "slow", params, "slow")
}

export function runChecks(input: CheckInput): { checks: RawCheck[]; tech: AuditTech; signals: Signals } {
  const signals = collectSignals(input.doc, input.finalUrl, input.headers, input.now)
  const checks = [
    ...securityChecks(input),
    ...mobileChecks(input, signals),
    ...speedChecks(input, signals),
    ...seoChecks(input, signals),
    ...contactChecks(input, signals),
    ...privacyChecks(signals),
    ...accessibilityChecks(input),
    pagespeedCheck(input.psi),
  ]
  return { checks, tech: { generator: signals.generator, builder: signals.builder }, signals }
}

export function pickAsset(doc: Doc, finalUrl: URL): URL | null {
  const candidates: string[] = []
  for (const tag of doc.tags) {
    if (tag.name === "link" && rel(tag).includes("stylesheet") && tag.attrs.href) candidates.push(tag.attrs.href)
    if (tag.name === "script" && tag.attrs.src) candidates.push(tag.attrs.src)
    if (candidates.length > 40) break
  }
  for (const raw of candidates) {
    try {
      const url = new URL(raw.trim(), finalUrl)
      if ((url.protocol === "https:" || url.protocol === "http:") && sameSite(url.hostname, finalUrl.hostname)) return url
    } catch {
      continue
    }
  }
  return null
}

export function hasIconLink(doc: Doc): boolean {
  return tagsOf(doc, "link").some((l) => {
    const href = (l.attrs.href ?? "").trim()
    return rel(l).some((r) => r === "icon" || r === "apple-touch-icon") && href.length > 0 && !/^data:[^,]{0,40},?$/i.test(href)
  })
}
