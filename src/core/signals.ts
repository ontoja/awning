import type { Doc, Tag } from "./parse.ts"
import { tagsOf } from "./parse.ts"
import { fold } from "./format.ts"
import { bareHost } from "./url.ts"

export type ImageInfo = { total: number; lazy: number; sized: number; withAlt: number; modern: number; legacy: number }

export type Signals = {
  phones: string[]
  phoneNumbers: string[]
  telLinks: string[]
  emails: string[]
  dataForms: Tag[]
  contactLink: boolean
  nonLocalType: string | null
  thin: boolean
  address: string | null
  addressFromLd: boolean
  hours: boolean
  map: boolean
  social: string[]
  copyrightYear: number | null
  trackers: string[]
  directTrackers: boolean
  consentTool: string | null
  cookieNotice: boolean
  privacyLink: boolean
  images: ImageInfo
  ldTypes: string[]
  ldAddress: boolean
  ldHours: boolean
  generator: string | null
  builder: string | null
  contentLang: "pl" | "en" | null
}

const PHONE =
  /(?:\+|00)48[ .-]?\d{2,3}[ .-]?\d{2,3}[ .-]?\d{2,3}(?:[ .-]?\d{2})?|(?:\+|00)[1-9]\d{0,2}[ .-]?\(?\d{1,4}\)?(?:[ .-]?\d{2,4}){2,4}|\(\d{3}\)[ .-]?\d{3}[ .-]\d{4}|\d{3}[.-]\d{3}[.-]\d{4}|0\d{2,4} \d{3,4} ?\d{3,4}|\(\d{2}\)[ .-]?\d{3}[ .-]?\d{2}[ .-]?\d{2}|\d{2}[ .-]\d{3}[ .-]\d{2}[ .-]\d{2}|\d{3}[ .-]?\d{3}[ .-]?\d{3}/g
const NOT_PHONE_CONTEXT = /nip|regon|krs|konto|rachun|pesel|bdo|iban|swift|nr rach|kod|vat|tax|account|company no|reg\.? no|registration|ein|abn|order|invoice|zip|postcode/
const PHONE_CONTEXT = /tel|kom|zadzwon|phone|call|infolinia|kontakt|contact|mobile|☎|📞/
const isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9"
const isSep = (c: string | undefined) => c === " " || c === "." || c === "-"

export function phoneDigits(raw: string): string | null {
  const trimmed = raw.trim()
  let digits = trimmed.replace(/\D/g, "")
  const international = trimmed.startsWith("+") || digits.startsWith("00")
  if (digits.startsWith("00")) digits = digits.slice(2)
  if (digits.startsWith("48") && digits.length === 11) return digits[2] === "0" ? null : digits.slice(2)
  if (international) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null
  if (digits.length === 9) return digits[0] === "0" ? null : digits
  if (digits.length === 10 || digits.length === 11) return digits
  return null
}

export function telHref(digits: string): string {
  if (digits.startsWith("+")) return digits
  if (digits.length === 9) return `+48${digits}`
  return digits
}

export function displayPhone(digits: string): string {
  if (digits.length === 9) return digits.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3")
  if (digits.length === 10 && !digits.startsWith("0")) return digits.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3")
  return digits
}

export function findPhones(text: string): string[] {
  const found: string[] = []
  const seen = new Set<string>()
  PHONE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = PHONE.exec(text)) && found.length < 5) {
    const raw = match[0]
    const at = match.index
    const end = at + raw.length
    const before = text[at - 1]
    const after = text[end]
    if (isDigit(before) || (isSep(before) && isDigit(text[at - 2]) && !raw.startsWith("+"))) continue
    if (isDigit(after) || (isSep(after) && isDigit(text[end + 1]))) continue
    const digits = phoneDigits(raw)
    if (!digits || seen.has(digits)) continue
    const context = fold(text.slice(Math.max(0, at - 30), at))
    if (NOT_PHONE_CONTEXT.test(context.slice(-25))) continue
    const plain = /^\d{9,11}$/.test(raw)
    if (plain && !PHONE_CONTEXT.test(context)) continue
    seen.add(digits)
    found.push(raw.trim())
  }
  return found
}

const LOCAL_CHAR = /[A-Za-z0-9._%+-]/
const DOMAIN_CHAR = /[A-Za-z0-9.-]/
const FILE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "js", "css", "ico"])

export function findEmails(text: string): string[] {
  const found: string[] = []
  let at = text.indexOf("@")
  let guard = 0
  while (at >= 0 && found.length < 5 && guard++ < 500) {
    let start = at
    while (start > 0 && at - start < 64 && LOCAL_CHAR.test(text[start - 1])) start--
    let end = at + 1
    while (end < text.length && end - at < 254 && DOMAIN_CHAR.test(text[end])) end++
    const local = text.slice(start, at).replace(/^[.]+/, "")
    const domain = text.slice(at + 1, end).replace(/[.-]+$/, "")
    const tld = domain.split(".").pop() ?? ""
    if (local && domain.includes(".") && /^[a-z]{2,24}$/i.test(tld) && !FILE_EXT.has(tld.toLowerCase())) {
      const email = `${local}@${domain}`.toLowerCase()
      if (!found.includes(email)) found.push(email)
    }
    at = text.indexOf("@", at + 1)
  }
  return found
}

const STREET =
  /(?:^|[\s,(])((?:ul\.|ulica|al\.|aleja|aleje|os\.|osiedle|pl\.|plac|rynek)\s{0,3}[A-ZĄĆĘŁŃÓŚŹŻ0-9][A-Za-ząćęłńóśźżĄĆĘŁŃÓŚŹŻ.\- ]{1,40}?\s?\d{1,4}[a-zA-Z]?)(?![0-9])/i
const POSTAL = /(?:^|[^0-9])(\d{2}-\d{3}\s{0,3}[A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]{2,30})/
const STREET_EN =
  /(?:^|[\s,(])(\d{1,5}[A-Za-z]?\s+(?:[A-Z][A-Za-z0-9.'-]*\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Way|Court|Ct|Place|Pl|Square|Sq|Highway|Hwy|Parkway|Pkwy|Terrace|Crescent|Close|Row|Hill|Gardens)\b\.?)/
const STREET_EU =
  /(?:^|[\s,(])((?:[A-ZÄÖÜ][a-zäöüß]+(?:straße|strasse|gasse|weg|platz|allee|ring))\s{1,3}\d{1,4}[a-zA-Z]?|(?:Via|Viale|Piazza|Corso|Rue|Avenue|Boulevard|Calle|Avenida|Plaza|Rua)\s+[A-ZÀ-Ý][\p{L}'.\- ]{1,40}?,?\s\d{1,4})(?![0-9])/u
const US_ZIP = /(?:^|[\s,])([A-Z][a-zA-Z .'-]{1,30},?\s+[A-Z]{2}\s+\d{5}(?:-\d{4})?)\b/
const UK_POSTCODE = /(?:^|[\s,])((?:[A-Z][a-zA-Z.'-]+(?: [A-Z][a-zA-Z.'-]+)?,?\s+)?[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})\b/
const EU_POSTAL = /(?:^|[^0-9])(\d{4,5}\s{1,3}[A-ZÄÖÜÀ-Ý][\p{L}-]{2,30})/u

function withTail(street: string, rest: string): string {
  const tail = rest.slice(0, 50)
  const postal = POSTAL.exec(tail) ?? US_ZIP.exec(tail) ?? UK_POSTCODE.exec(tail) ?? EU_POSTAL.exec(tail)
  return (postal ? `${street}, ${postal[1]}` : street).replace(/\s+/g, " ").replace(/,\s*,/g, ",").trim()
}

export function findAddress(text: string): string | null {
  for (const pattern of [STREET, STREET_EN, STREET_EU]) {
    const street = pattern.exec(text)
    if (street) return withTail(street[1], text.slice(street.index + street[0].length))
  }
  const postal = POSTAL.exec(text) ?? US_ZIP.exec(text)
  return postal ? postal[1].replace(/\s+/g, " ").trim() : null
}

const HOURS_PHRASES = [
  "godziny otwarcia",
  "godziny pracy",
  "godziny przyjec",
  "czynne od",
  "czynne w ",
  "czynne:",
  "otwarte od",
  "zapraszamy od",
  "godz. otwarcia",
  "opening hours",
  "opening times",
  "open hours",
  "business hours",
  "office hours",
  "hours of operation",
  "store hours",
  "we're open",
  "we are open",
  "open daily",
  "hours:",
  "offnungszeiten",
  "horaires",
  "orari",
  "horario",
]
const TIME_RANGE = /\b\d{1,2}(?:[:.]\d{2})? ?(?:am|pm)? ?(?:[-–—]|to) ?\d{1,2}(?:[:.]\d{2})? ?(?:am|pm)?\b/
const DAY_WORD =
  /\b(?:pon|pn|wt|sr|czw|pt|sob|niedz|nd|poniedzialek|piatek|sobota|niedziela|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekdays|weekends)\b/

const TIME_NEAR = /\d{1,2}[:.]\d{2}|\b\d{1,2} ?[-–—] ?\d{1,2}\b|\d{1,2} ?(?:am|pm)\b|nieczynne|zamkniete|calodobowo|closed|24 ?h/

const ALWAYS_OPEN = /calodobow|przez cala dobe|czynne 24|otwarte 24|24\/7|7 dni w tygodniu|open 24 hours|24 hours a day|open around the clock/

export function findHours(folded: string): boolean {
  if (ALWAYS_OPEN.test(folded)) return true
  for (const phrase of HOURS_PHRASES) {
    let at = folded.indexOf(phrase)
    let guard = 0
    while (at >= 0 && guard++ < 20) {
      if (TIME_NEAR.test(folded.slice(at, at + phrase.length + 120))) return true
      at = folded.indexOf(phrase, at + phrase.length)
    }
  }
  const range = new RegExp(TIME_RANGE.source, "g")
  let match: RegExpExecArray | null
  let guard = 0
  while ((match = range.exec(folded)) && guard++ < 50) {
    if (!/[:.]|am|pm/.test(match[0])) continue
    if (DAY_WORD.test(folded.slice(Math.max(0, match.index - 80), match.index + match[0].length + 40))) return true
  }
  return false
}

const TRACKERS: [string, string[]][] = [
  ["Google Analytics", ["gtag/js?id=g-", "gtag/js?id=ua-", "google-analytics.com/analytics.js", "google-analytics.com/ga.js", "gtag('config', 'g-", "gtag(\"config\", \"g-", "ga('create'", "ga(\"create\""]],
  ["Google Ads", ["gtag/js?id=aw-", "googleadservices.com/pagead", "googleads.g.doubleclick.net"]],
  ["Google tag (gtag.js)", ["googletagmanager.com/gtag/js"]],
  ["Google Tag Manager", ["googletagmanager.com/gtm.js", "googletagmanager.com/ns.html"]],
  ["Meta Pixel", ["fbevents.js", "fbq('init'", "fbq(\"init\"", "facebook.com/tr?", "facebook.com/tr/"]],
  ["Hotjar", ["static.hotjar.com", "hotjar.com/c/hotjar"]],
  ["Microsoft Clarity", ["clarity.ms/tag", "www.clarity.ms"]],
  ["TikTok Pixel", ["analytics.tiktok.com"]],
  ["LinkedIn Insight", ["snap.licdn.com"]],
  ["Yandex Metrica", ["mc.yandex.ru/metrika", "mc.yandex.com/metrika", "mc.yandex.ru/watch"]],
  ["Smartlook", ["web-sdk.smartlook.com", "rec.smartlook.com"]],
]

const CONSENT_TOOLS: [string, string[]][] = [
  ["Cookiebot", ["cookiebot"]],
  ["CookieYes", ["cookieyes", "cookie-law-info", "cookielawinfo", "cli-bar"]],
  ["OneTrust", ["onetrust", "cookielaw.org", "otsdkstub"]],
  ["Complianz", ["complianz", "cmplz"]],
  ["Cookie Notice", ["cookie-notice", "cn-cookie"]],
  ["Borlabs Cookie", ["borlabs"]],
  ["iubenda", ["iubenda"]],
  ["Usercentrics", ["usercentrics"]],
  ["Didomi", ["didomi"]],
  ["Quantcast Choice", ["quantcast.mgr.consensu", "quantcast-choice"]],
  ["CookieScript", ["cookie-script.com"]],
  ["Termly", ["termly.io"]],
  ["Osano", ["osano"]],
  ["Klaro", ["klaro"]],
  ["CookieFirst", ["cookiefirst"]],
  ["Consentmanager", ["consentmanager"]],
  ["CookieHub", ["cookiehub"]],
  ["Axeptio", ["axeptio"]],
  ["tarteaucitron", ["tarteaucitron"]],
  ["Real Cookie Banner", ["real-cookie-banner", "rcb-banner"]],
  ["GDPR Cookie Compliance", ["moove_gdpr", "moove-gdpr"]],
  ["Cookie Consent", ["cookieconsent", "cookie-consent", "cookie_consent", "cc-window", "cc_banner"]],
  ["Google Consent Mode", ["gtag('consent', 'default'", "gtag(\"consent\", \"default\"", "gtag('consent','default'", "gtag(\"consent\",\"default\""]],
]

const BUILDERS: [string, string[]][] = [
  ["Wix", ["static.wixstatic.com", "wix.com website builder", "parastorage.com"]],
  ["Squarespace", ["static1.squarespace.com", "squarespace-cdn.com"]],
  ["Shoper", ["shoparena.pl", "/libraries/shoper", "shoper.pl/"]],
  ["WebWave", ["webwave", "webwavecms"]],
  ["Shopify", ["cdn.shopify.com"]],
  ["Webflow", ["assets.website-files.com", "data-wf-site", "webflow.com"]],
  ["IdoSell", ["idosell", "iai-shop"]],
  ["PrestaShop", ["prestashop"]],
  ["Joomla", ["/media/jui/", "/components/com_", "joomla"]],
  ["Drupal", ["drupal-settings-json", "/sites/default/files/", "drupal.js"]],
  ["Jimdo", ["jimdo", "jimstatic"]],
  ["Framer", ["framerusercontent.com"]],
  ["Hostinger Website Builder", ["zyrosite", "zyro.com", "userapp.zyrosite"]],
  ["GoDaddy", ["img1.wsimg.com"]],
  ["Weebly", ["editmysite.com", "weebly.com"]],
  ["Tilda", ["tildacdn"]],
  ["SITE123", ["site123"]],
  ["Strikingly", ["strikingly"]],
  ["Duda", ["multiscreensite", "dudaone"]],
  ["Webnode", ["webnode"]],
  ["Blogger", ["blogger.com/static", "blogspot.com"]],
  ["Mobirise", ["mobirise"]],
  ["WordPress", ["/wp-content/", "/wp-includes/"]],
  ["Next.js", ["/_next/static/"]],
  ["Nuxt", ["/_nuxt/"]],
  ["Gatsby", ["___gatsby"]],
]

const GENERATOR_BUILDERS: [RegExp, string][] = [
  [/wordpress/i, "WordPress"],
  [/wix/i, "Wix"],
  [/squarespace/i, "Squarespace"],
  [/shoper/i, "Shoper"],
  [/webwave/i, "WebWave"],
  [/joomla/i, "Joomla"],
  [/drupal/i, "Drupal"],
  [/webflow/i, "Webflow"],
  [/prestashop/i, "PrestaShop"],
  [/framer/i, "Framer"],
  [/zyro|hostinger/i, "Hostinger Website Builder"],
  [/ghost/i, "Ghost"],
  [/mobirise/i, "Mobirise"],
  [/site123/i, "SITE123"],
  [/webnode/i, "Webnode"],
  [/jimdo/i, "Jimdo"],
  [/blogger/i, "Blogger"],
  [/typo3/i, "TYPO3"],
]

export const RESPONSIVE_BUILDERS = new Set([
  "Wix",
  "Squarespace",
  "Shoper",
  "WebWave",
  "Shopify",
  "Webflow",
  "IdoSell",
  "Framer",
  "Hostinger Website Builder",
  "GoDaddy",
  "Tilda",
  "Duda",
  "Jimdo",
  "Strikingly",
  "SITE123",
  "Webnode",
])

const LOCAL_TYPES =
  /localbusiness|store|shop|restaurant|cafe|bakery|barorpub|dentist|physician|clinic|medical|beauty|hairsalon|nailsalon|dayspa|spa|healthandbeauty|autorepair|autodealer|automotive|homeandconstruction|plumber|electrician|locksmith|roofing|hvac|painter|contractor|professionalservice|legalservice|attorney|notary|accounting|financialservice|realestate|lodging|hotel|foodestablishment|sportsactivity|gym|childcare|optician|pharmacy|veterinary|travelagency|insuranceagency|drycleaning|tattoo|florist|movingcompany|selfstorage|emergencyservice|entertainmentbusiness|recyclingcenter|governmentoffice|library|touristinformation|winery|brewery|bar$/

export const isLocalType = (type: string) => LOCAL_TYPES.test(type.toLowerCase())

const NON_LOCAL_TYPES = /^(?:softwareapplication|webapplication|mobileapplication|videogame|softwaresourcecode)$/

export const nonLocalTypeOf = (types: string[]) => (types.some(isLocalType) ? null : (types.find((type) => NON_LOCAL_TYPES.test(type.toLowerCase())) ?? null))

const firstMatch = (blob: string, table: [string, string[]][]) => {
  for (const [name, signs] of table) if (signs.some((sign) => blob.includes(sign))) return name
  return null
}

function walkLd(node: unknown, out: { types: string[]; address: boolean; hours: boolean }, depth: number) {
  if (depth > 8 || node === null || typeof node !== "object") return
  if (Array.isArray(node)) {
    for (const item of node.slice(0, 50)) walkLd(item, out, depth + 1)
    return
  }
  const record = node as Record<string, unknown>
  const type = record["@type"]
  const types = Array.isArray(type) ? type : [type]
  for (const t of types) if (typeof t === "string" && out.types.length < 20 && !out.types.includes(t)) out.types.push(t)
  if (record.address) out.address = true
  if (record.openingHours || record.openingHoursSpecification) out.hours = true
  for (const key of Object.keys(record).slice(0, 60)) {
    if (key === "@context") continue
    const value = record[key]
    if (value && typeof value === "object") walkLd(value, out, depth + 1)
  }
}

export function readJsonLd(doc: Doc) {
  const out = { types: [] as string[], address: false, hours: false }
  let parsed = 0
  for (const script of tagsOf(doc, "script")) {
    if ((script.attrs.type ?? "").trim().toLowerCase() !== "application/ld+json") continue
    if (parsed++ >= 15) break
    const raw = script.text.trim()
    if (!raw || raw.length > 200_000) continue
    try {
      walkLd(JSON.parse(raw), out, 0)
    } catch {
      continue
    }
  }
  for (const tag of doc.tags) {
    const itemtype = tag.attrs.itemtype
    if (!itemtype) continue
    const match = /schema\.org\/([A-Za-z]+)/.exec(itemtype)
    if (match && out.types.length < 20 && !out.types.includes(match[1])) out.types.push(match[1])
  }
  return out
}

function srcsetUrls(value: string | undefined): string[] {
  if (!value) return []
  return value
    .split(",")
    .slice(0, 20)
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean)
}

const AUTO_FORMAT_HOSTS = ["/_next/image?", "/cdn-cgi/image/", "wixstatic.com", "squarespace-cdn.com", "cdn.shopify.com", "i0.wp.com", "i1.wp.com", "i2.wp.com", "i3.wp.com", "imagedelivery.net", "framerusercontent.com"]

function imageKind(raw: string): "modern" | "legacy" | null {
  const value = raw.trim().toLowerCase()
  if (!value || value.startsWith("data:")) return null
  if (/[?&](?:format|fm|f)=(?:webp|avif|auto)\b|auto=format|f_auto|\/enc_avif|\/enc_auto/.test(value)) return "modern"
  if (AUTO_FORMAT_HOSTS.some((host) => value.includes(host))) return "modern"
  const path = value.split(/[?#]/)[0]
  if (/\.(?:webp|avif)$/.test(path)) return "modern"
  if (/\.(?:jpe?g|png|gif|bmp)$/.test(path)) return "legacy"
  return null
}

export function readImages(doc: Doc): ImageInfo {
  const info: ImageInfo = { total: 0, lazy: 0, sized: 0, withAlt: 0, modern: 0, legacy: 0 }
  const seen = new Set<string>()
  const classify = (url: string) => {
    if (seen.has(url) || seen.size > 300) return
    seen.add(url)
    const kind = imageKind(url)
    if (kind) info[kind]++
  }
  for (const img of tagsOf(doc, "img")) {
    const a = img.attrs
    const src = (a.src ?? "").toLowerCase()
    if ((a.width === "1" && a.height === "1") || a.width === "0" || src.includes("facebook.com/tr")) continue
    info.total++
    const cls = (a.class ?? "").toLowerCase()
    if ((a.loading ?? "").toLowerCase() === "lazy" || "data-src" in a || "data-lazy-src" in a || "data-srcset" in a || "data-original" in a || cls.includes("lazy")) info.lazy++
    const style = (a.style ?? "").toLowerCase()
    if ((a.width && a.height) || (/(?:^|[;\s])width\s*:/.test(style) && /(?:^|[;\s])height\s*:/.test(style)) || "data-nimg" in a) info.sized++
    if ("alt" in a) info.withAlt++
    const urls = [a["data-src"], a["data-lazy-src"], a.src, ...srcsetUrls(a.srcset ?? a["data-srcset"])].filter((u): u is string => !!u && !u.startsWith("data:"))
    if (urls[0]) classify(urls[0])
  }
  for (const source of tagsOf(doc, "source")) {
    const type = (source.attrs.type ?? "").toLowerCase()
    const urls = srcsetUrls(source.attrs.srcset ?? source.attrs["data-srcset"])
    if (type === "image/webp" || type === "image/avif") {
      if (urls[0] && !seen.has(urls[0])) {
        seen.add(urls[0])
        info.modern++
      }
    } else if (urls[0]) classify(urls[0])
  }
  return info
}

function absolute(href: string, base: URL): URL | null {
  try {
    return new URL(href, base)
  } catch {
    return null
  }
}

const SOCIAL: [string, RegExp, RegExp][] = [
  ["Facebook", /(?:^|\.)(?:facebook\.com|fb\.com|fb\.me)$/, /^\/(?:sharer|share|dialog|tr|plugins)/],
  ["Instagram", /(?:^|\.)instagram\.com$/, /^\/(?:share)/],
  ["TikTok", /(?:^|\.)tiktok\.com$/, /^\/(?:share|embed)/],
  ["LinkedIn", /(?:^|\.)linkedin\.com$/, /^\/(?:sharearticle|sharing|shareArticle)/],
  ["YouTube", /(?:^|\.)(?:youtube\.com|youtu\.be)$/, /^\/(?:embed|watch)/],
  ["X (Twitter)", /(?:^|\.)(?:twitter\.com|x\.com)$/, /^\/(?:intent|share)/],
  ["Pinterest", /(?:^|\.)pinterest\.(?:com|pl)$/, /^\/pin\/create/],
  ["GitHub", /(?:^|\.)github\.com$/, /^\/(?:login|signup|features|pricing|about|sponsors\/explore)(?:\/|$)/],
]

const MAP_SIGNS = ["google.com/maps", "maps.google.", "maps.app.goo.gl", "goo.gl/maps", "g.page/", "maps.googleapis.com/maps", "openstreetmap.org", "mapy.cz", "mapy.com", "api.mapbox.com", "bing.com/maps", "share.here.com", "google.pl/maps"]

const COPYRIGHT_MARKS = ["©", "copyright", "(c)"]

export function copyrightYear(text: string, currentYear: number): number | null {
  const lower = text.toLowerCase()
  let best: number | null = null
  for (const mark of COPYRIGHT_MARKS) {
    let at = lower.indexOf(mark)
    let guard = 0
    while (at >= 0 && guard++ < 50) {
      const window = lower.slice(Math.max(0, at - 20), at + mark.length + 60)
      const years = window.match(/(?:19|20)\d{2}/g) ?? []
      for (const y of years) {
        const year = Number(y)
        if (year >= 1995 && year <= currentYear + 1 && (best === null || year > best)) best = year
      }
      at = lower.indexOf(mark, at + mark.length)
    }
  }
  return best
}

const POLISH_LETTERS = /[ąćęłńśźż]/g
const ENGLISH_WORDS = /\b(?:the|and|our|your|with|for|you|we|are|this)\b/g

export function collectSignals(doc: Doc, finalUrl: URL, headers: Headers, now: number): Signals {
  const links = tagsOf(doc, "a")
  const text = doc.text
  const folded = fold(text)
  const year = new Date(now).getUTCFullYear()

  const telLinks: string[] = []
  const mailtos: string[] = []
  let contactLink = false
  let privacyLink = false
  const social: string[] = []
  const linkBlob: string[] = []
  for (const a of links) {
    const href = (a.attrs.href ?? "").trim()
    const lowerHref = href.toLowerCase()
    if (lowerHref.startsWith("tel:")) {
      const digits = phoneDigits(decodeURIComponentSafe(href.slice(4)))
      if (digits && !telLinks.includes(digits)) telLinks.push(digits)
      continue
    }
    if (lowerHref.startsWith("mailto:")) {
      const email = decodeURIComponentSafe(href.slice(7)).split("?")[0].trim().toLowerCase()
      if (email.includes("@") && !mailtos.includes(email)) mailtos.push(email)
      continue
    }
    const foldedHref = fold(href)
    const foldedText = fold(a.text)
    if (/kontakt|contact|get-in-touch/.test(foldedHref) || /\bkontakt|\bcontact|get in touch/.test(foldedText)) contactLink = true
    if (
      /polityka[-_]?prywatnosci|privacy|prywatnosc|polityka-cookies-i-prywatnosci|\/rodo\b|ochrona-danych|datenschutz|\/gdpr\b|confidentialite|privacidad/.test(foldedHref) ||
      /polityk\w* prywatnosci|prywatnosc|\brodo\b|privacy|ochrona danych|datenschutz|\bgdpr\b|confidentialite|privacidad/.test(foldedText)
    ) {
      privacyLink = true
    }
    if (linkBlob.length < 2000) linkBlob.push(lowerHref)
    const url = /^https?:\/\//i.test(href) ? absolute(href, finalUrl) : null
    if (url) {
      const host = url.hostname.toLowerCase()
      const path = url.pathname.toLowerCase()
      for (const [name, hostPattern, skip] of SOCIAL) {
        if (hostPattern.test(host) && path.length > 1 && !skip.test(path) && !social.includes(name)) social.push(name)
      }
    }
  }

  const phones = findPhones(text)
  const emails = [...mailtos]
  for (const email of findEmails(text)) if (!emails.includes(email)) emails.push(email)

  const dataForms = tagsOf(doc, "form").filter((form) => {
    const f = form.fields
    if ((form.attrs.role ?? "").toLowerCase() === "search") return false
    return f.some((x) => x === "textarea" || x === "input:email" || x === "input:tel") || f.filter((x) => x === "input:text").length >= 2
  })

  const scriptBlob: string[] = []
  for (const script of tagsOf(doc, "script")) {
    if (script.attrs.src) scriptBlob.push(script.attrs.src.toLowerCase())
    const type = (script.attrs.type ?? "").toLowerCase()
    if (script.text && type !== "application/ld+json") scriptBlob.push(script.text.toLowerCase().replace(/\s+/g, " "))
  }
  for (const tag of tagsOf(doc, "noscript")) scriptBlob.push(tag.text.toLowerCase())
  for (const tag of tagsOf(doc, "iframe")) if (tag.attrs.src) scriptBlob.push(tag.attrs.src.toLowerCase())
  for (const tag of tagsOf(doc, "img")) if (tag.attrs.src) scriptBlob.push(tag.attrs.src.toLowerCase())
  const scripts = scriptBlob.join("\n")

  const trackers: string[] = []
  for (const [name, signs] of TRACKERS) {
    if (!signs.some((sign) => scripts.includes(sign))) continue
    if (name === "Google tag (gtag.js)" && (trackers.includes("Google Analytics") || trackers.includes("Google Ads"))) continue
    trackers.push(name)
  }
  const directTrackers = trackers.some((name) => name !== "Google Tag Manager")

  const markers: string[] = [scripts]
  for (const tag of doc.tags) {
    const id = tag.attrs.id
    const cls = tag.attrs.class
    if (id) markers.push(id.toLowerCase())
    if (cls) markers.push(cls.toLowerCase())
  }
  const markerBlob = markers.join(" ")
  const consentTool = firstMatch(markerBlob, CONSENT_TOOLS)
  const cookieElement = doc.tags.some((tag) => /cookie|gdpr|consent|rodo/.test(`${tag.attrs.id ?? ""} ${tag.attrs.class ?? ""}`.toLowerCase()))
  const acceptButton = [...tagsOf(doc, "button"), ...links].some((tag) => /akceptuj|zgadzam|accept|zgoda|zezwalam|rozumiem|zezwol|agree|allow all|got it|i understand/.test(fold(tag.text)))
  const cookieNotice = cookieElement || ((folded.includes("cookie") || folded.includes("ciasteczk")) && acceptButton)

  const ld = readJsonLd(doc)

  const iframes = tagsOf(doc, "iframe").map((tag) => (tag.attrs.src ?? tag.attrs["data-src"] ?? "").toLowerCase())
  const mapBlob = [...linkBlob, ...iframes, ...tagsOf(doc, "script").map((s) => (s.attrs.src ?? "").toLowerCase())].join(" ")
  const map = MAP_SIGNS.some((sign) => mapBlob.includes(sign)) || doc.lower.includes("class=\"leaflet-")

  const addressTag = tagsOf(doc, "address").find((tag) => tag.text.length > 5)
  const address = findAddress(text) ?? (addressTag ? addressTag.text.slice(0, 80) : null)

  const metaGenerator = tagsOf(doc, "meta").find((m) => (m.attrs.name ?? "").toLowerCase() === "generator")
  const generator = metaGenerator?.attrs.content ? metaGenerator.attrs.content.trim().slice(0, 80) || null : null
  let builder: string | null = null
  if (generator) for (const [pattern, name] of GENERATOR_BUILDERS) if (pattern.test(generator)) {
    builder = name
    break
  }
  if (!builder && (headers.get("x-wix-request-id") || headers.get("x-wix-renderer-server"))) builder = "Wix"
  if (!builder) builder = firstMatch(doc.lower, BUILDERS)
  if (builder === "WordPress") {
    if (doc.lower.includes("woocommerce")) builder = "WordPress + WooCommerce"
    else if (doc.lower.includes("elementor")) builder = "WordPress + Elementor"
    else if (doc.lower.includes("et_pb_")) builder = "WordPress + Divi"
  }

  const sample = text.slice(0, 50_000).toLowerCase()
  const polishCount = (sample.match(POLISH_LETTERS) ?? []).length
  const englishCount = (sample.match(ENGLISH_WORDS) ?? []).length
  const contentLang = polishCount >= 8 ? "pl" : englishCount >= 12 ? "en" : null

  return {
    phones,
    phoneNumbers: phones.map((raw) => phoneDigits(raw) ?? raw.replace(/\D/g, "")),
    telLinks,
    emails,
    dataForms,
    contactLink,
    nonLocalType: nonLocalTypeOf(ld.types),
    thin: text.length < 300,
    address: address || null,
    addressFromLd: !address && ld.address,
    hours: findHours(folded) || ld.hours,
    map,
    social,
    copyrightYear: copyrightYear(text, year),
    trackers,
    directTrackers,
    consentTool,
    cookieNotice,
    privacyLink,
    images: readImages(doc),
    ldTypes: ld.types,
    ldAddress: ld.address,
    ldHours: ld.hours,
    generator,
    builder,
    contentLang,
  }
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export const sameSite = (host: string, base: string) => {
  const a = bareHost(host)
  const b = bareHost(base)
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`)
}
