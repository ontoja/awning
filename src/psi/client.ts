export type PsiSummary =
  | { ok: true; performance: number; lcpMs: number | null; cls: number | null; tbtMs: number | null; fieldInpMs: number | null; fieldLcpMs: number | null; fieldCategory: string | null }
  | { ok: false; message: string }

const ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed"

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null)

export async function runPsi(url: string, key: string, fetcher: typeof fetch = fetch, timeoutMs = 60_000): Promise<PsiSummary> {
  const query = new URLSearchParams({ url, strategy: "mobile", category: "performance", key })
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetcher(`${ENDPOINT}?${query}`, { signal: controller.signal, headers: { accept: "application/json" } })
    const body = (await res.json().catch(() => null)) as Record<string, any> | null
    if (!res.ok || !body) return { ok: false, message: body?.error?.message ? String(body.error.message).slice(0, 200) : `HTTP ${res.status}` }
    const lh = body.lighthouseResult
    const score = num(lh?.categories?.performance?.score)
    if (score === null) return { ok: false, message: "PageSpeed Insights returned no performance score" }
    const audit = (id: string) => num(lh?.audits?.[id]?.numericValue)
    const field = body.loadingExperience?.metrics ?? {}
    return {
      ok: true,
      performance: Math.round(score * 100),
      lcpMs: audit("largest-contentful-paint"),
      cls: audit("cumulative-layout-shift"),
      tbtMs: audit("total-blocking-time"),
      fieldInpMs: num(field.INTERACTION_TO_NEXT_PAINT?.percentile),
      fieldLcpMs: num(field.LARGEST_CONTENTFUL_PAINT_MS?.percentile),
      fieldCategory: typeof body.loadingExperience?.overall_category === "string" ? body.loadingExperience.overall_category : null,
    }
  } catch (err) {
    return { ok: false, message: controller.signal.aborted ? "PageSpeed Insights timed out" : err instanceof Error ? err.message : String(err) }
  } finally {
    clearTimeout(timer)
  }
}
