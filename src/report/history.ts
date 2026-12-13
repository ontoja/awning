import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import type { AuditResult } from "../core/types.ts"

export const AUDIT_DIR = join(".awning", "audits")

export async function saveAudit(dir: string, result: AuditResult, folder = join(dir, AUDIT_DIR)): Promise<string> {
  await mkdir(folder, { recursive: true })
  const stamp = result.fetchedAt.replace(/[:.]/g, "-")
  const path = join(folder, `${stamp}_${result.host.replace(/[^a-z0-9.-]/gi, "_")}.json`)
  await writeFile(path, `${JSON.stringify(result, null, 2)}\n`)
  return path
}

export function isAuditResult(value: unknown): value is AuditResult {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  return v.version === 2 && typeof v.score === "number" && Array.isArray(v.checks) && Array.isArray(v.categories) && typeof v.url === "string"
}

export async function readAudit(path: string): Promise<AuditResult> {
  const value = JSON.parse(await readFile(path, "utf8"))
  if (!isAuditResult(value)) throw new Error(`${path} is not an Awning audit result`)
  return value
}

export async function listAudits(dir: string): Promise<{ path: string; result: AuditResult }[]> {
  const folder = join(dir, AUDIT_DIR)
  let names: string[]
  try {
    names = await readdir(folder)
  } catch {
    return []
  }
  const out: { path: string; result: AuditResult }[] = []
  for (const name of names.filter((n) => n.endsWith(".json")).sort()) {
    try {
      out.push({ path: join(folder, name), result: await readAudit(join(folder, name)) })
    } catch {
      continue
    }
  }
  return out.sort((a, b) => a.result.fetchedAt.localeCompare(b.result.fetchedAt))
}
