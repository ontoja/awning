import { checkUrl } from "./url.ts"
import { VERSION } from "../version.ts"

export const USER_AGENT = `Awning/${VERSION} (+https://www.npmjs.com/package/awning)`
export const MAX_REQUESTS = 6
export const MAIN_TIMEOUT_MS = 10_000
export const HELPER_TIMEOUT_MS = 5_000
export const TOTAL_TIMEOUT_MS = 20_000
export const MAX_HTML_BYTES = 1_500_000
export const MAX_REDIRECTS = 5

export type Fetcher = (input: string, init: RequestInit) => Promise<Response>

export type FetchContext = {
  fetch: Fetcher
  now: () => number
  budget: { left: number; used: number }
  deadline: number
  allowLocal: boolean
  acceptLanguage: string
}

export type Fetched = {
  ok: true
  url: URL
  status: number
  headers: Headers
  body: string
  bytes: number
  truncated: boolean
  ttfbMs: number
  totalMs: number
  redirects: number
}

export type FetchProblem = "blocked" | "unreachable" | "timeout" | "too_many_redirects" | "skipped"

export type FetchError = { ok: false; reason: FetchProblem; detail: string }

export type FetchOptions = {
  timeoutMs: number
  maxBytes: number
  maxRedirects: number
  follow?: boolean
  accept?: string
}

const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308])

const HTML_ACCEPT = "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8"

export type ContextOptions = { totalMs?: number; allowLocal?: boolean; acceptLanguage?: string }

export function createContext(fetcher: Fetcher, now: () => number, opts: ContextOptions = {}): FetchContext {
  return {
    fetch: fetcher,
    now,
    budget: { left: MAX_REQUESTS, used: 0 },
    deadline: Date.now() + (opts.totalMs ?? TOTAL_TIMEOUT_MS),
    allowLocal: opts.allowLocal ?? false,
    acceptLanguage: opts.acceptLanguage ?? "en,*;q=0.5",
  }
}

const fail = (reason: FetchProblem, detail: string): FetchError => ({ ok: false, reason, detail })

function errorText(err: unknown): string {
  if (!(err instanceof Error)) return String(err ?? "")
  const cause = (err as { cause?: unknown }).cause
  const causeText =
    cause instanceof Error
      ? `${cause.name} ${cause.message} ${String((cause as { code?: unknown }).code ?? "")}`
      : String(cause ?? "")
  return `${err.name} ${err.message} ${causeText}`
}

export function classifyError(err: unknown): FetchError {
  const name = err instanceof Error ? err.name : ""
  if (name === "TimeoutError" || name === "AbortError") return fail("timeout", "aborted")
  const text = errorText(err)
  if (/certificate|ssl|tls|self.signed|CERT_|altname/i.test(text)) return fail("unreachable", "tls")
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo|dns|name not resolved/i.test(text)) return fail("unreachable", "dns")
  if (/ECONNREFUSED|refused/i.test(text)) return fail("unreachable", "refused")
  return fail("unreachable", "network")
}

function charsetOf(contentType: string, head: Uint8Array): string {
  const fromHeader = /charset\s*=\s*["']?([\w.:-]{1,40})/i.exec(contentType)
  if (fromHeader) return fromHeader[1].toLowerCase()
  let sniff = ""
  const end = Math.min(head.length, 4096)
  for (let i = 0; i < end; i++) sniff += String.fromCharCode(head[i])
  const meta = /<meta[^>]{0,300}?charset\s*=\s*["']?([\w.:-]{1,40})/i.exec(sniff)
  return meta ? meta[1].toLowerCase() : "utf-8"
}

export function decodeBody(bytes: Uint8Array, contentType: string): string {
  const label = charsetOf(contentType, bytes)
  try {
    return new TextDecoder(label).decode(bytes)
  } catch {
    return new TextDecoder("utf-8").decode(bytes)
  }
}

function concat(chunks: Uint8Array[], total: number): Uint8Array {
  const all = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    all.set(chunk, offset)
    offset += chunk.byteLength
  }
  return all
}

function cancelBody(res: Response) {
  try {
    void res.body?.cancel().catch(() => {})
  } catch {}
}

export async function safeFetch(ctx: FetchContext, start: URL, o: FetchOptions): Promise<Fetched | FetchError> {
  const first = checkUrl(start, { allowLocal: ctx.allowLocal })
  if (!first.ok) return fail("blocked", "start")
  const began = ctx.now()
  const chainEnd = Math.min(Date.now() + o.timeoutMs, ctx.deadline)
  const seen = new Set<string>()
  let url = first.url
  let redirects = 0

  for (;;) {
    seen.add(url.href)
    const ms = chainEnd - Date.now()
    if (ms <= 0) return fail("timeout", "deadline")
    if (ctx.budget.left <= 0) return fail("skipped", "budget")
    ctx.budget.left--
    ctx.budget.used++

    const controller = new AbortController()
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
    let onAbort: () => void = () => {}
    const aborted = new Promise<never>((_, reject) => {
      onAbort = () => reject(Object.assign(new Error("timeout"), { name: "TimeoutError" }))
    })
    aborted.catch(() => {})
    const timer = setTimeout(() => {
      controller.abort()
      onAbort()
      if (reader) void reader.cancel().catch(() => {})
    }, ms)

    try {
      const sent = ctx.now()
      let res: Response
      try {
        res = await Promise.race([
          ctx.fetch(url.href, {
            method: "GET",
            redirect: "manual",
            cache: "no-store",
            signal: controller.signal,
            headers: {
              "User-Agent": USER_AGENT,
              Accept: o.accept ?? HTML_ACCEPT,
              "Accept-Language": ctx.acceptLanguage,
              "Accept-Encoding": "gzip, deflate, br",
            },
          }),
          aborted,
        ])
      } catch (err) {
        return controller.signal.aborted ? fail("timeout", "request") : classifyError(err)
      }
      const ttfbMs = Math.max(0, Math.round(ctx.now() - sent))
      const location = res.headers.get("location")

      if (o.follow !== false && REDIRECT_STATUS.has(res.status) && location) {
        cancelBody(res)
        let next: URL
        try {
          next = new URL(location, url)
        } catch {
          return fail("unreachable", "bad_location")
        }
        const valid = checkUrl(next, { allowLocal: ctx.allowLocal })
        if (!valid.ok) return fail("blocked", "redirect")
        if (seen.has(valid.url.href)) return fail("too_many_redirects", "loop")
        redirects++
        if (redirects > o.maxRedirects) return fail("too_many_redirects", "limit")
        url = valid.url
        continue
      }

      const chunks: Uint8Array[] = []
      let bytes = 0
      let truncated = false
      if (res.body && o.maxBytes > 0) {
        reader = res.body.getReader()
        try {
          for (;;) {
            const { done, value } = await Promise.race([reader.read(), aborted])
            if (done) break
            if (!value) continue
            const room = o.maxBytes - bytes
            if (value.byteLength > room) {
              if (room > 0) chunks.push(value.subarray(0, room))
              bytes += Math.max(room, 0)
              truncated = true
              break
            }
            chunks.push(value)
            bytes += value.byteLength
          }
        } catch {
          if (!controller.signal.aborted) return fail("unreachable", "body")
        }
        if (controller.signal.aborted) return fail("timeout", "body")
        if (truncated) void reader.cancel().catch(() => {})
      } else {
        cancelBody(res)
      }

      const contentType = res.headers.get("content-type") ?? ""
      const body = bytes ? decodeBody(concat(chunks, bytes), contentType) : ""
      return {
        ok: true,
        url,
        status: res.status,
        headers: res.headers,
        body,
        bytes,
        truncated,
        ttfbMs,
        totalMs: Math.max(0, Math.round(ctx.now() - began)),
        redirects,
      }
    } finally {
      clearTimeout(timer)
    }
  }
}
