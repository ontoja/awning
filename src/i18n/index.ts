import type { AuditCheck, AuditResult, Lang, RawCheck } from "../core/types.ts"
import type { Catalog } from "./types.ts"
import { en } from "./en.ts"
import { pl } from "./pl.ts"
import { fmtFor } from "./fmt.ts"

export const LANGS: readonly Lang[] = ["en", "pl"]

const CATALOGS: Record<Lang, Catalog> = { en, pl }

export const isLang = (value: unknown): value is Lang => typeof value === "string" && (LANGS as readonly string[]).includes(value)

export const catalogFor = (lang: Lang): Catalog => CATALOGS[lang]

export function renderCheck(raw: RawCheck, lang: Lang): AuditCheck {
  const catalog = CATALOGS[lang]
  const f = fmtFor(lang)
  const text = catalog.checks[raw.id]
  if (!text) throw new Error(`Missing ${lang} text for check ${raw.id}`)
  let finding: string
  if (raw.variant.startsWith("@")) finding = catalog.common[raw.variant.slice(1) as keyof Catalog["common"]]
  else {
    const msg = text.finding[raw.variant]
    if (!msg) throw new Error(`Missing ${lang} finding ${raw.id}.${raw.variant}`)
    finding = msg(raw.params, f)
  }
  let fix: string | null = null
  if (raw.fixVariant) {
    const msg = text.fix[raw.fixVariant]
    if (!msg) throw new Error(`Missing ${lang} fix ${raw.id}.${raw.fixVariant}`)
    fix = msg(raw.params, f)
  }
  return { ...raw, title: text.title, finding, fix }
}

export function localize(result: AuditResult, lang: Lang): AuditResult {
  const catalog = CATALOGS[lang]
  const f = fmtFor(lang)
  const checks = result.checks.map((check) => renderCheck(check, lang))
  const fails = checks.filter((check) => check.status === "fail").length
  const warns = checks.filter((check) => check.status === "warn").length
  return {
    ...result,
    lang,
    summary: catalog.summary(result.grade, fails, warns, f),
    categories: result.categories.map((category) => ({ ...category, label: catalog.categories[category.id] })),
    checks,
  }
}

export { fmtFor }
export type { Catalog }
