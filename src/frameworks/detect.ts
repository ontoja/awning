import { readFile, stat } from "node:fs/promises"
import { join } from "node:path"

export type FrameworkId = "next-app" | "next-pages" | "astro" | "html" | "wordpress" | "unknown"

export type Detection = { framework: FrameworkId; label: string; root: string; files: string[] }

export const FRAMEWORK_LABEL: Record<FrameworkId, string> = {
  "next-app": "Next.js (App Router)",
  "next-pages": "Next.js (Pages Router)",
  astro: "Astro",
  html: "Static HTML",
  wordpress: "WordPress",
  unknown: "Unknown",
}

const exists = async (path: string) => {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

async function firstExisting(root: string, candidates: string[]): Promise<string[]> {
  const found: string[] = []
  for (const candidate of candidates) if (await exists(join(root, candidate))) found.push(candidate)
  return found
}

async function readJson(path: string): Promise<Record<string, any> | null> {
  try {
    return JSON.parse(await readFile(path, "utf8"))
  } catch {
    return null
  }
}

export async function detectFramework(root: string): Promise<Detection> {
  const pkg = await readJson(join(root, "package.json"))
  const deps = { ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) }
  const make = (framework: FrameworkId, files: string[]): Detection => ({ framework, label: FRAMEWORK_LABEL[framework], root, files })

  if (deps.next) {
    const app = await firstExisting(root, ["app/layout.tsx", "app/layout.jsx", "app/layout.js", "src/app/layout.tsx", "src/app/layout.jsx", "src/app/layout.js"])
    if (app.length) return make("next-app", app)
    const pages = await firstExisting(root, ["pages/_document.tsx", "pages/_document.js", "pages/_app.tsx", "pages/_app.js", "src/pages/_document.tsx", "src/pages/_app.tsx"])
    return make(pages.length ? "next-pages" : "next-app", pages)
  }
  if (deps.astro) return make("astro", await firstExisting(root, ["astro.config.mjs", "astro.config.ts", "src/layouts/Layout.astro", "src/layouts/BaseLayout.astro"]))
  const wp = await firstExisting(root, ["wp-config.php", "wp-content", "style.css", "functions.php", "header.php"])
  if (wp.includes("wp-config.php") || wp.includes("wp-content")) return make("wordpress", wp)
  if (wp.includes("functions.php") || wp.includes("header.php")) {
    const style = await readFile(join(root, "style.css"), "utf8").catch(() => "")
    if (/Theme Name:/i.test(style) || wp.includes("functions.php")) return make("wordpress", wp)
  }
  const html = await firstExisting(root, ["index.html", "public/index.html", "src/index.html"])
  if (html.length) return make("html", html)
  return make("unknown", [])
}
