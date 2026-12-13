import type { AuditCheck, AuditResult, AuditStatus } from "../core/types.ts"
import { shown as shownPath } from "./paths.ts"
import { CATEGORY_ORDER } from "../core/score.ts"
import { catalogFor } from "../i18n/index.ts"

type Options = { color: boolean; verbose: boolean; savedTo: string | null }

const CODES = { reset: 0, bold: 1, dim: 2, red: 31, green: 32, yellow: 33, blue: 34, gray: 90 } as const
type Style = keyof typeof CODES

const ICON: Record<AuditStatus, string> = { pass: "✓", warn: "!", fail: "✗", info: "·" }
const TONE: Record<AuditStatus, Style> = { pass: "green", warn: "yellow", fail: "red", info: "gray" }

function wrap(text: string, width: number, indent: string): string {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ""
  for (const word of words) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  return lines.map((l) => indent + l).join("\n")
}

export function renderAudit(result: AuditResult, opts: Options): string {
  const paint = (style: Style, text: string) => (opts.color ? `\x1b[${CODES[style]}m${text}\x1b[0m` : text)
  const width = Math.min(process.stdout.columns || 88, 100) - 6
  const tone = (score: number): Style => (score >= 75 ? "green" : score >= 50 ? "yellow" : "red")
  const bar = (score: number) => {
    const filled = Math.round(score / 10)
    return paint(tone(score), "█".repeat(filled)) + paint("gray", "░".repeat(10 - filled))
  }
  const grade = result.categories.length ? result.grade : "weak"
  const out: string[] = []

  out.push("")
  out.push(`  ${paint("bold", "awning")} ${paint("gray", "audit")}  ${result.url}${result.local ? paint("gray", "  (local)") : ""}`)
  out.push("")
  out.push(`  ${paint("bold", paint(tone(result.score), `${result.score}/100`))}  ${paint(tone(result.score), catalogFor(result.lang).grades[grade])}`)
  out.push(wrap(result.summary, width, "  "))
  out.push("")

  const labelWidth = Math.max(...result.categories.map((c) => c.label.length))
  for (const category of result.categories) {
    if (!category.total) continue
    out.push(`  ${category.label.padEnd(labelWidth)}  ${bar(category.score)}  ${String(category.score).padStart(3)}`)
  }

  const shown = (check: AuditCheck) => opts.verbose || check.status === "fail" || check.status === "warn"
  for (const id of CATEGORY_ORDER) {
    const checks = result.checks.filter((check) => check.category === id && shown(check))
    if (!checks.length) continue
    const label = result.categories.find((c) => c.id === id)?.label ?? id
    out.push("")
    out.push(`  ${paint("bold", label)}`)
    for (const check of checks) {
      out.push(`  ${paint(TONE[check.status], ICON[check.status])} ${check.title}${result.top.includes(check.id) ? paint("red", "  top") : ""}`)
      out.push(paint("gray", wrap(check.finding, width - 4, "      ")))
      if (check.fix) out.push(`      → ${wrap(check.fix, width - 6, "        ").trimStart()}`)
    }
  }

  const count = (status: AuditStatus) => result.checks.filter((check) => check.status === status).length
  out.push("")
  out.push(
    `  ${paint("green", `${count("pass")} passed`)}  ${paint("yellow", `${count("warn")} to improve`)}  ${paint("red", `${count("fail")} failed`)}  ${paint("gray", `${count("info")} not applicable`)}`,
  )
  if (!opts.verbose) out.push(paint("gray", "  Run with --verbose to see every check, or --json for the raw result."))
  if (opts.savedTo) out.push(paint("gray", `  Saved to ${shownPath(opts.savedTo)}`))
  out.push("")
  return out.join("\n")
}
