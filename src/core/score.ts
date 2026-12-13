import type { AuditCategory, AuditCategoryId, AuditGrade, RawCheck } from "./types.ts"

export const CATEGORY_ORDER: AuditCategoryId[] = ["security", "mobile", "speed", "seo", "contact", "privacy", "accessibility"]

export const CATEGORY_WEIGHT: Record<AuditCategoryId, number> = {
  security: 15,
  mobile: 20,
  speed: 20,
  seo: 20,
  contact: 15,
  privacy: 10,
  accessibility: 10,
}

const VALUE = { pass: 1, warn: 0.5, fail: 0 } as const

export const GRADE_MIN: Record<AuditGrade, number> = { weak: 0, medium: 50, good: 75 }

export function gradeOf(score: number): AuditGrade {
  if (score >= GRADE_MIN.good) return "good"
  if (score >= GRADE_MIN.medium) return "medium"
  return "weak"
}

export function scoreChecks(checks: RawCheck[], labels: Record<AuditCategoryId, string>) {
  const categories: AuditCategory[] = []
  let weighted = 0
  let weightSum = 0
  for (const id of CATEGORY_ORDER) {
    const scored = checks.filter((check) => check.category === id && check.status !== "info")
    const total = scored.reduce((sum, check) => sum + check.weight, 0)
    const earned = scored.reduce((sum, check) => sum + check.weight * VALUE[check.status as keyof typeof VALUE], 0)
    const raw = total ? (earned / total) * 100 : 0
    categories.push({
      id,
      label: labels[id],
      score: Math.round(raw),
      passed: scored.filter((check) => check.status === "pass").length,
      total: scored.length,
    })
    if (total) {
      weighted += raw * CATEGORY_WEIGHT[id]
      weightSum += CATEGORY_WEIGHT[id]
    }
  }
  const score = weightSum ? Math.round(weighted / weightSum) : 0
  const grade = gradeOf(score)
  const order = new Map(checks.map((check, index) => [check.id, index]))
  const top = checks
    .filter((check) => check.status === "fail" || check.status === "warn")
    .sort(
      (a, b) =>
        (a.status === "fail" ? 0 : 1) - (b.status === "fail" ? 0 : 1) ||
        b.weight - a.weight ||
        CATEGORY_WEIGHT[b.category] - CATEGORY_WEIGHT[a.category] ||
        (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
    )
    .slice(0, 3)
    .map((check) => check.id)
  const fails = checks.filter((check) => check.status === "fail").length
  const warns = checks.filter((check) => check.status === "warn").length
  return { categories, score, grade, top, fails, warns }
}
