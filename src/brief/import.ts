import type { Lang } from "../core/types.ts"
import { briefSchema, INDUSTRIES } from "./types.ts"
import type { Brief, BriefInput, Industry, Service } from "./types.ts"

export type Answers = Record<string, string | string[]>
export type FormExport = { lang: Lang; answers: Answers }

const MARKER = /awning-brief:\s*(\{[\s\S]*\})\s*$/m

function asExport(value: unknown): FormExport | null {
  if (!value || typeof value !== "object") return null
  const v = value as Record<string, unknown>
  if (v.awning !== "brief-form" || !v.answers || typeof v.answers !== "object") return null
  const answers: Answers = {}
  for (const [key, raw] of Object.entries(v.answers as Record<string, unknown>)) {
    if (typeof raw === "string" && raw.trim()) answers[key] = raw.trim().slice(0, 5000)
    else if (Array.isArray(raw)) answers[key] = raw.filter((x): x is string => typeof x === "string").slice(0, 30)
  }
  return { lang: v.lang === "pl" ? "pl" : "en", answers }
}

export function parseFormExport(input: string): FormExport | null {
  const text = input.trim()
  try {
    const direct = asExport(JSON.parse(text))
    if (direct) return direct
  } catch {}
  const match = MARKER.exec(text)
  if (!match) return null
  try {
    return asExport(JSON.parse(match[1]))
  } catch {
    return null
  }
}

const lines = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value : (value ?? "").split(/\r?\n/))
    .map((l) => l.replace(/^\s*[-*•]\s*/, "").trim())
    .filter(Boolean)

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value.join(", ") : value?.trim()) || undefined
const many = (value: string | string[] | undefined) => (Array.isArray(value) ? value : value ? [value] : [])

const PRICE = /(\d|[$€£]|zł|pln|eur|usd|gbp|free|gratis|od |from )/i

export function parseServices(value: string | string[] | undefined): Service[] {
  return lines(value).map((line) => {
    const parts = line.split(/\s+[–—-]\s+|\s*:\s+/)
    if (parts.length > 1 && PRICE.test(parts[parts.length - 1])) return { name: parts.slice(0, -1).join(" – "), price: parts[parts.length - 1] }
    return { name: line }
  })
}

export const REQUIRED_BRIEF_FIELDS = ["business.name", "business.description", "business.city", "goals", "audience", "services", "differentiators"] as const

export function missingFields(brief: Brief): string[] {
  const missing: string[] = []
  if (!brief.business.name) missing.push("business.name")
  if (!brief.business.description) missing.push("business.description")
  if (!brief.business.city && !brief.business.areaServed) missing.push("business.city")
  if (!brief.business.phone && !brief.business.email) missing.push("business.phone")
  if (!brief.goals.length) missing.push("goals")
  if (!brief.audience) missing.push("audience")
  if (!brief.services.length) missing.push("services")
  if (!brief.differentiators) missing.push("differentiators")
  if (!brief.tone) missing.push("tone")
  if (!brief.assets.photos) missing.push("assets.photos")
  return missing
}

export function answersToBrief(form: FormExport, now = new Date()): Brief {
  const a = form.answers
  const industry = (INDUSTRIES as readonly string[]).includes(String(a.industry)) ? (a.industry as Industry) : "other"
  const industryAnswers: Record<string, string> = {}
  for (const [key, value] of Object.entries(a)) {
    const [prefix, id] = key.split(".")
    if (id && prefix === industry) {
      const text = one(value)
      if (text) industryAnswers[id] = text
    }
  }
  const goals = [...many(a.goals)]
  const goalsOther = one(a.goalsOther)
  if (goalsOther) goals.push(goalsOther)
  const input: BriefInput = {
    lang: form.lang,
    source: "form",
    createdAt: now.toISOString(),
    business: {
      name: one(a.name),
      type: one(a.type),
      description: one(a.description),
      city: one(a.city),
      address: one(a.address),
      phone: one(a.phone),
      email: one(a.email),
      hours: one(a.hours),
      areaServed: one(a.areaServed),
      social: lines(a.social),
      existingSite: one(a.existingSite),
      domain: one(a.domain),
    },
    industry,
    goals,
    audience: one(a.audience),
    services: parseServices(a.services),
    differentiators: one(a.differentiators),
    competitors: lines(a.competitors),
    tone: one(a.tone),
    styleLikes: lines(a.styleLikes),
    styleDislikes: one(a.styleDislikes),
    branding: one(a.branding),
    pages: many(a.pages),
    features: many(a.features),
    assets: { logo: one(a.branding), photos: one(a.photos), texts: one(a.texts) },
    industryAnswers,
    deadline: one(a.deadline),
    notes: one(a.notes),
  }
  const brief = briefSchema.parse(input)
  return { ...brief, missing: missingFields(brief) }
}

export type BriefOutcome = { ok: true; brief: Brief } | { ok: false; errors: string[] }

export function validateBrief(raw: unknown): BriefOutcome {
  const parsed = briefSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) }
  return { ok: true, brief: { ...parsed.data, missing: missingFields(parsed.data) } }
}

export function importBrief(input: string): BriefOutcome {
  const form = parseFormExport(input)
  if (form) return { ok: true, brief: answersToBrief(form) }
  try {
    return validateBrief(JSON.parse(input))
  } catch {
    return { ok: false, errors: ["Not a questionnaire export or brief JSON. Pasted notes are turned into a brief by Claude with the awning-brief skill."] }
  }
}
