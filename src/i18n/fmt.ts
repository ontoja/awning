import type { Lang } from "../core/types.ts"
import type { Fmt } from "./types.ts"

function plPick(n: number, forms: readonly string[]): string {
  const [one, few, many] = forms
  if (n === 1) return one
  const tens = n % 100
  const units = n % 10
  if (units >= 2 && units <= 4 && (tens < 12 || tens > 14)) return few
  return many ?? few
}

const enPick = (n: number, forms: readonly string[]) => (n === 1 ? forms[0] : forms[1] ?? forms[0])

function cut(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim()
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

export function fmtFor(lang: Lang): Fmt {
  const pick = lang === "pl" ? plPick : enPick
  const decimal = (text: string) => (lang === "pl" ? text.replace(".", ",") : text)
  return {
    word: (n, forms) => pick(n, forms),
    n: (n, forms) => `${n} ${pick(n, forms)}`,
    seconds: (ms) => {
      const value = ms / 1000
      return `${decimal(value < 10 ? value.toFixed(1) : String(Math.round(value)))} s`
    },
    size: (bytes) => (bytes >= 1_000_000 ? `${decimal((bytes / 1_000_000).toFixed(1))} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`),
    quote: (value, max = 70) => (lang === "pl" ? `„${cut(value, max)}”` : `“${cut(value, max)}”`),
    list: (items) => {
      if (items.length <= 1) return items.join("")
      const and = lang === "pl" ? " i " : " and "
      return `${items.slice(0, -1).join(", ")}${and}${items[items.length - 1]}`
    },
  }
}
