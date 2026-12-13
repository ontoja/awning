import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { detectFramework } from "../src/frameworks/detect.ts"
import { buildFixPlan, planToMarkdown } from "../src/frameworks/plan.ts"
import { recipeFor } from "../src/frameworks/recipes.ts"
import { runAudit } from "../src/core/run.ts"

async function project(files: Record<string, string>) {
  const root = await mkdtemp(join(tmpdir(), "awning-"))
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(root, path, ".."), { recursive: true })
    await writeFile(join(root, path), content)
  }
  return root
}

test("detects Next.js, Astro, WordPress and HTML projects", async () => {
  const cases: [Record<string, string>, string][] = [
    [{ "package.json": JSON.stringify({ dependencies: { next: "16.0.0" } }), "src/app/layout.tsx": "" }, "next-app"],
    [{ "package.json": JSON.stringify({ dependencies: { next: "16.0.0" } }), "pages/_app.tsx": "" }, "next-pages"],
    [{ "package.json": JSON.stringify({ devDependencies: { astro: "6.0.0" } }), "astro.config.mjs": "" }, "astro"],
    [{ "style.css": "/*\nTheme Name: Salon\n*/", "functions.php": "<?php" }, "wordpress"],
    [{ "index.html": "<!doctype html>" }, "html"],
    [{}, "unknown"],
  ]
  for (const [files, expected] of cases) {
    const root = await project(files)
    try {
      assert.equal((await detectFramework(root)).framework, expected)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }
})

test("recipes are framework specific with a generic fallback", () => {
  assert.match(recipeFor("sitemap", "next-app").how ?? "", /app\/sitemap\.ts/)
  assert.match(recipeFor("sitemap", "astro").how ?? "", /@astrojs\/sitemap/)
  assert.match(recipeFor("sitemap", "unknown").how ?? "", /sitemap\.xml/)
  assert.equal(recipeFor("hsts", "next-app").kind, "hosting")
  assert.equal(recipeFor("phone", "html").kind, "content")
  assert.equal(recipeFor("no-such-check", "html").how, null)
})

test("fix plan lists fails before warns and groups by kind", async () => {
  let clock = Date.parse("2026-12-13T10:00:00Z")
  const fetch = (async (url: string) => {
    clock += 40
    if (url === "https://plan.test.dev/") return new Response("<html><head><title>Home</title></head><body><a href='/x'><svg></svg></a></body></html>", { status: 200, headers: { "content-type": "text/html" } })
    return new Response("no", { status: 404 })
  }) as unknown as typeof globalThis.fetch
  const out = await runAudit("plan.test.dev", { fetch, now: () => clock })
  assert.ok(out.ok)
  const plan = buildFixPlan(out.result, { framework: "next-app" })
  assert.ok(plan.items.length > 5)
  const firstWarn = plan.items.findIndex((i) => i.status === "warn")
  assert.ok(plan.items.slice(firstWarn).every((i) => i.status === "warn"))
  assert.equal(plan.counts.code + plan.counts.content + plan.counts.hosting, plan.items.length)
  const md = planToMarkdown(plan)
  assert.match(md, /## Code/)
  assert.match(md, /How in Next\.js \(App Router\)/)
  assert.ok(plan.items.some((i) => i.id === "viewport" && /viewport/.test(i.how ?? "")))
})
