import type { AuditCategoryId, AuditResult, AuditStatus } from "../core/types.ts"
import type { Detection, FrameworkId } from "./detect.ts"
import { FRAMEWORK_LABEL } from "./detect.ts"
import { recipeFor } from "./recipes.ts"
import type { FixKind } from "./recipes.ts"
import { CATEGORY_WEIGHT } from "../core/score.ts"

export type FixItem = {
  id: string
  status: Extract<AuditStatus, "fail" | "warn">
  category: AuditCategoryId
  categoryLabel: string
  weight: number
  title: string
  finding: string
  fix: string | null
  kind: FixKind
  how: string | null
}

export type FixPlan = {
  url: string
  score: number
  framework: FrameworkId
  frameworkLabel: string
  items: FixItem[]
  counts: Record<FixKind, number>
}

export function buildFixPlan(result: AuditResult, detection: Pick<Detection, "framework"> | null): FixPlan {
  const framework = detection?.framework ?? "unknown"
  const labels = new Map(result.categories.map((c) => [c.id, c.label]))
  const items: FixItem[] = result.checks
    .filter((check): check is typeof check & { status: "fail" | "warn" } => check.status === "fail" || check.status === "warn")
    .map((check) => {
      const recipe = recipeFor(check.id, framework)
      return {
        id: check.id,
        status: check.status,
        category: check.category,
        categoryLabel: labels.get(check.category) ?? check.category,
        weight: check.weight,
        title: check.title,
        finding: check.finding,
        fix: check.fix,
        kind: recipe.kind,
        how: recipe.how,
      }
    })
    .sort(
      (a, b) =>
        (a.status === "fail" ? 0 : 1) - (b.status === "fail" ? 0 : 1) ||
        b.weight - a.weight ||
        CATEGORY_WEIGHT[b.category] - CATEGORY_WEIGHT[a.category],
    )
  const counts: Record<FixKind, number> = { code: 0, content: 0, hosting: 0 }
  for (const item of items) counts[item.kind]++
  return { url: result.url, score: result.score, framework, frameworkLabel: FRAMEWORK_LABEL[framework], items, counts }
}

const KIND_LABEL: Record<FixKind, string> = { code: "Code", content: "Content (needs info from the client)", hosting: "Hosting (server or CDN settings)" }

export function planToMarkdown(plan: FixPlan): string {
  const lines: string[] = []
  lines.push(`# Fix plan for ${plan.url}`)
  lines.push("")
  lines.push(`Score ${plan.score}/100. Framework: ${plan.frameworkLabel}. ${plan.items.length} items: ${plan.counts.code} code, ${plan.counts.content} content, ${plan.counts.hosting} hosting.`)
  if (!plan.items.length) return `${lines.join("\n")}\n\nNothing to fix.`
  for (const kind of ["code", "content", "hosting"] as FixKind[]) {
    const items = plan.items.filter((item) => item.kind === kind)
    if (!items.length) continue
    lines.push("")
    lines.push(`## ${KIND_LABEL[kind]}`)
    for (const item of items) {
      lines.push("")
      lines.push(`### ${item.status === "fail" ? "[fail]" : "[warn]"} ${item.title} (\`${item.id}\`, ${item.categoryLabel})`)
      lines.push("")
      lines.push(`- Found: ${item.finding}`)
      if (item.fix) lines.push(`- Client-facing fix: ${item.fix}`)
      if (item.how) lines.push(`- How in ${plan.frameworkLabel}: ${item.how}`)
    }
  }
  return lines.join("\n")
}
