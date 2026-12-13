import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { z } from "zod"

export const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"] as const
export type Day = (typeof DAYS)[number]

const RANGE = /^([01]\d|2[0-3]):[0-5]\d-(([01]\d|2[0-3]):[0-5]\d|24:00)$/

const addressSchema = z.object({
  street: z.string().optional(),
  city: z.string().optional(),
  postalCode: z.string().optional(),
  region: z.string().optional(),
  country: z.string().length(2).optional().describe("ISO 3166-1 alpha-2 code, for example PL, US or GB"),
})

const hoursSchema = z.partialRecord(z.enum(DAYS), z.array(z.string().regex(RANGE, "use HH:MM-HH:MM, for example 09:00-17:00")))

export const businessSchema = z.object({
  name: z.string().min(1),
  type: z.string().optional().describe("schema.org type such as HairSalon, or plain words such as hair salon or fryzjer"),
  description: z.string().optional(),
  url: z.url().optional(),
  phone: z.string().optional(),
  email: z.email().optional(),
  address: addressSchema.optional(),
  geo: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  hours: hoursSchema.optional().describe("Opening hours per day. An empty list means closed."),
  services: z.array(z.string()).optional(),
  areaServed: z.array(z.string()).optional(),
  priceRange: z.string().optional(),
  social: z.array(z.url()).optional(),
  logo: z.url().optional(),
  image: z.url().optional(),
  mapUrl: z.url().optional(),
})

export const freelancerSchema = z.object({
  name: z.string().min(1),
  url: z.url().optional(),
  email: z.email().optional(),
  logo: z.string().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
})

export const configSchema = z.object({
  $schema: z.string().optional(),
  lang: z.enum(["en", "pl"]).optional(),
  site: z.string().optional(),
  business: businessSchema.optional(),
  freelancer: freelancerSchema.optional(),
})

export type BusinessAddress = z.infer<typeof addressSchema>
export type BusinessHours = z.infer<typeof hoursSchema>
export type BusinessProfile = z.infer<typeof businessSchema>
export type FreelancerProfile = z.infer<typeof freelancerSchema>
export type AwningConfig = z.infer<typeof configSchema>

export const CONFIG_FILE = "awning.config.json"

export type ConfigOutcome = { ok: true; config: AwningConfig; path: string } | { ok: false; path: string; errors: string[] }

export function pruneEmpty(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(pruneEmpty).filter((v) => v !== undefined && v !== "")
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [key, v] of Object.entries(value)) {
      const pruned = pruneEmpty(v)
      if (pruned === undefined || pruned === "") continue
      if (pruned && typeof pruned === "object" && !Array.isArray(pruned) && !Object.keys(pruned).length) continue
      out[key] = pruned
    }
    return out
  }
  return typeof value === "string" ? value.trim() : value
}

const formatIssues = (error: z.ZodError) => error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)

export function parseConfig(raw: unknown, path = CONFIG_FILE): ConfigOutcome {
  const parsed = configSchema.safeParse(pruneEmpty(raw))
  return parsed.success ? { ok: true, config: parsed.data, path } : { ok: false, path, errors: formatIssues(parsed.error) }
}

export function parseBusiness(raw: unknown): { ok: true; business: BusinessProfile } | { ok: false; errors: string[] } {
  const parsed = businessSchema.safeParse(pruneEmpty(raw))
  return parsed.success ? { ok: true, business: parsed.data } : { ok: false, errors: formatIssues(parsed.error) }
}

export async function loadConfig(dir: string): Promise<ConfigOutcome | null> {
  const path = join(dir, CONFIG_FILE)
  let text: string
  try {
    text = await readFile(path, "utf8")
  } catch {
    return null
  }
  try {
    return parseConfig(JSON.parse(text), path)
  } catch (err) {
    return { ok: false, path, errors: [`invalid JSON: ${err instanceof Error ? err.message : String(err)}`] }
  }
}

export async function saveConfig(dir: string, config: AwningConfig): Promise<string> {
  const path = join(dir, CONFIG_FILE)
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`)
  return path
}
