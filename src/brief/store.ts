import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { sitePlanToMarkdown } from "./plan.ts"
import { sitePlanSchema } from "./types.ts"
import type { Brief, SitePlan } from "./types.ts"
import { validateBrief } from "./import.ts"

export const AWNING_DIR = ".awning"

export async function saveBrief(dir: string, brief: Brief): Promise<string> {
  await mkdir(join(dir, AWNING_DIR), { recursive: true })
  const path = join(dir, AWNING_DIR, "brief.json")
  await writeFile(path, `${JSON.stringify(brief, null, 2)}\n`)
  return path
}

export async function loadBrief(dir: string): Promise<Brief | null> {
  try {
    const out = validateBrief(JSON.parse(await readFile(join(dir, AWNING_DIR, "brief.json"), "utf8")))
    return out.ok ? out.brief : null
  } catch {
    return null
  }
}

export async function saveSitePlan(dir: string, plan: SitePlan): Promise<{ json: string; markdown: string }> {
  const parsed = sitePlanSchema.parse(plan)
  await mkdir(join(dir, AWNING_DIR), { recursive: true })
  const json = join(dir, AWNING_DIR, "site-plan.json")
  const markdown = join(dir, AWNING_DIR, "site-plan.md")
  await writeFile(json, `${JSON.stringify(parsed, null, 2)}\n`)
  await writeFile(markdown, sitePlanToMarkdown(parsed))
  return { json, markdown }
}
