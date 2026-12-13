import { isAbsolute, relative } from "node:path"

export function shown(path: string): string {
  const rel = relative(process.cwd(), path)
  return rel && !rel.startsWith("..") && !isAbsolute(rel) ? rel : path
}
