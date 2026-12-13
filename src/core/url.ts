export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: "invalid_url" | "blocked" }

const MAX_INPUT = 2000

const BLOCKED_SUFFIXES = [
  "localhost",
  "local",
  "localdomain",
  "internal",
  "intranet",
  "test",
  "lan",
  "home",
  "corp",
  "private",
  "invalid",
  "example",
  "onion",
  "arpa",
  "nip.io",
  "sslip.io",
  "xip.io",
  "localtest.me",
  "lvh.me",
  "vcap.me",
  "traefik.me",
  "lacolhost.com",
]

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const TLD = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/
const OTHER_SCHEME = /^(?:javascript|data|vbscript|file|mailto|tel|sms|about|blob|ftp|ftps|ws|wss|chrome|view-source|gopher|ssh|sftp):/i

const invalid: UrlCheck = { ok: false, reason: "invalid_url" }
const blocked: UrlCheck = { ok: false, reason: "blocked" }

export function bareHost(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, "").replace(/^www\./, "")
}

export type UrlOptions = { allowLocal?: boolean }

export function checkUrl(url: URL, opts: UrlOptions = {}): UrlCheck {
  if (url.protocol !== "https:" && url.protocol !== "http:") return invalid
  if (opts.allowLocal) {
    if (!url.hostname) return invalid
    const clean = new URL(url.href)
    clean.hash = ""
    return { ok: true, url: clean }
  }
  if (url.username || url.password) return blocked
  if (url.port) return blocked
  const host = url.hostname.toLowerCase().replace(/\.$/, "")
  if (!host || host.length > 253) return invalid
  if (host.startsWith("[") || host.includes(":") || /^[0-9.]+$/.test(host)) return blocked
  if (host === "localhost") return blocked
  const labels = host.split(".")
  if (labels.length < 2) return invalid
  if (!labels.every((label) => LABEL.test(label))) return invalid
  if (!TLD.test(labels[labels.length - 1])) return invalid
  if (BLOCKED_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))) return blocked
  const clean = new URL(url.href)
  clean.hash = ""
  if (clean.hostname !== host) clean.hostname = host
  return { ok: true, url: clean }
}

export function parseSiteInput(input: string, opts: UrlOptions = {}): UrlCheck {
  const raw = String(input ?? "").trim()
  if (!raw || raw.length > MAX_INPUT) return invalid
  if (/[\s\u0000-\u001f\u007f]/.test(raw)) return invalid
  let candidate = raw
  if (raw.startsWith("//")) candidate = `https:${raw}`
  else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    if (!/^https?:\/\//i.test(raw)) return invalid
  } else {
    if (OTHER_SCHEME.test(raw)) return invalid
    candidate = opts.allowLocal && /^(?:localhost|127\.|\[::1\])/i.test(raw) ? `http://${raw}` : `https://${raw}`
  }
  let url: URL
  try {
    url = new URL(candidate)
  } catch {
    return invalid
  }
  return checkUrl(url, opts)
}

export function normalizeSiteUrl(input: string, opts: UrlOptions = {}): URL | null {
  const checked = parseSiteInput(input, opts)
  return checked.ok ? checked.url : null
}
