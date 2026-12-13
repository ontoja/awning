export type Lang = "en" | "pl"

export type AuditCategoryId = "security" | "mobile" | "speed" | "seo" | "contact" | "privacy" | "accessibility"

export type AuditStatus = "pass" | "warn" | "fail" | "info"

export type Params = Record<string, string | number | boolean | string[] | null>

export type RawCheck = {
  id: string
  category: AuditCategoryId
  status: AuditStatus
  weight: number
  variant: string
  params: Params
  fixVariant: string | null
}

export type AuditCheck = RawCheck & {
  title: string
  finding: string
  fix: string | null
}

export type AuditCategory = {
  id: AuditCategoryId
  label: string
  score: number
  passed: number
  total: number
}

export type AuditGrade = "good" | "medium" | "weak"

export type AuditTech = { generator: string | null; builder: string | null }

export type AuditTiming = { ttfbMs: number | null; totalMs: number | null; htmlBytes: number | null }

export type AuditResult = {
  version: 2
  lang: Lang
  url: string
  host: string
  local: boolean
  fetchedAt: string
  score: number
  grade: AuditGrade
  summary: string
  categories: AuditCategory[]
  checks: AuditCheck[]
  top: string[]
  tech: AuditTech
  timing: AuditTiming
}

export type AuditFailureReason =
  | "invalid_url"
  | "blocked"
  | "unreachable"
  | "timeout"
  | "not_html"
  | "too_many_redirects"
  | "engine"

export type AuditFailureCode = "dns" | "tls" | "connect" | "server" | "denied" | "missing"

export type AuditFailure = {
  ok: false
  reason: AuditFailureReason
  message: string
  code?: AuditFailureCode
  status?: number
}

export type AuditOutcome = { ok: true; result: AuditResult } | AuditFailure
