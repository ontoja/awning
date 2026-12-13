import type { AuditCategoryId, AuditFailureReason, AuditGrade, Lang, Params } from "../core/types.ts"

export type Fmt = {
  n: (count: number, forms: readonly string[]) => string
  word: (count: number, forms: readonly string[]) => string
  seconds: (ms: number) => string
  size: (bytes: number) => string
  quote: (value: string, max?: number) => string
  list: (items: readonly string[]) => string
}

export type Msg = (p: Params & Record<string, any>, f: Fmt) => string

export type CheckText = {
  title: string
  finding: Record<string, Msg>
  fix: Record<string, Msg>
}

export type Catalog = {
  lang: Lang
  categories: Record<AuditCategoryId, string>
  grades: Record<AuditGrade, string>
  common: Record<"notHttps" | "skipped" | "thin" | "local" | "browserOff", string>
  summary: (grade: AuditGrade, fails: number, warns: number, f: Fmt) => string
  failures: Record<AuditFailureReason, string> & {
    dns: string
    tls: string
    redirectBlocked: string
    notHtmlType: Msg
    status404: Msg
    statusDenied: Msg
    statusServer: Msg
    statusOther: Msg
    edgeDown: string
    edgeUnreachable: string
    edgeDns: string
  }
  checks: Record<string, CheckText>
}
