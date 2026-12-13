import type { FrameworkId } from "../frameworks/detect.ts"
import type { LocalBusinessSchema } from "./schema.ts"

export type Snippet = { file: string; code: string; note: string }

const json = (value: unknown, indent = 2) => JSON.stringify(value, null, indent)
const safeJson = (value: unknown, indent = 2) => json(value, indent).replace(/</g, "\\u003c")

export function schemaSnippet(schema: LocalBusinessSchema, framework: FrameworkId): Snippet {
  switch (framework) {
    case "next-app":
      return {
        file: "components/LocalBusinessSchema.tsx",
        code: `const schema = ${json(schema)}\n\nexport function LocalBusinessSchema() {\n  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\\\u003c") }} />\n}\n`,
        note: "Render <LocalBusinessSchema /> once in app/layout.tsx inside <body>, or only on the home page (app/page.tsx).",
      }
    case "next-pages":
      return {
        file: "components/LocalBusinessSchema.tsx",
        code: `import Head from "next/head"\n\nconst schema = ${json(schema)}\n\nexport function LocalBusinessSchema() {\n  return (\n    <Head>\n      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\\\u003c") }} />\n    </Head>\n  )\n}\n`,
        note: "Render <LocalBusinessSchema /> on the home page (pages/index.tsx) or in pages/_app.tsx.",
      }
    case "astro":
      return {
        file: "src/components/LocalBusinessSchema.astro",
        code: `---\nconst schema = ${json(schema)}\n---\n\n<script type="application/ld+json" set:html={JSON.stringify(schema).replace(/</g, "\\\\u003c")} />\n`,
        note: "Import the component in the base layout (src/layouts/) and render it inside <head>.",
      }
    case "wordpress":
      return {
        file: "functions.php",
        code: `add_action('wp_head', function () {\n  if (!is_front_page()) return;\n  $schema = json_decode(<<<'JSON'\n${json(schema)}\nJSON, true);\n  echo '<script type="application/ld+json">' . wp_json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) . '</script>';\n});\n`,
        note: "Add this to the child theme's functions.php (never the parent theme, it is overwritten on update). If Yoast Local SEO or Rank Math already outputs LocalBusiness, fill in their settings instead to avoid duplicates.",
      }
    default:
      return {
        file: "index.html",
        code: `<script type="application/ld+json">\n${safeJson(schema)}\n</script>\n`,
        note: "Paste this inside <head> of the home page.",
      }
  }
}

export function sitemapSnippets(siteUrl: string, paths: string[], framework: FrameworkId): Snippet[] {
  const base = siteUrl.replace(/\/+$/, "")
  const routes = [...new Set(["/", ...paths].map((p) => (p.startsWith("/") ? p : `/${p}`)))]
  switch (framework) {
    case "next-app":
      return [
        {
          file: "app/sitemap.ts",
          code: `import type { MetadataRoute } from "next"\n\nconst base = ${json(base)}\nconst routes = ${json(routes)}\n\nexport const dynamic = "force-static"\n\nexport default function sitemap(): MetadataRoute.Sitemap {\n  return routes.map((route) => ({ url: base + route, lastModified: new Date() }))\n}\n`,
          note: "Add new routes to the list. With output: 'export' the force-static line is required.",
        },
        {
          file: "app/robots.ts",
          code: `import type { MetadataRoute } from "next"\n\nexport const dynamic = "force-static"\n\nexport default function robots(): MetadataRoute.Robots {\n  return { rules: { userAgent: "*", allow: "/" }, sitemap: ${json(`${base}/sitemap.xml`)} }\n}\n`,
          note: "Remove public/robots.txt if it exists, it would conflict.",
        },
      ]
    case "astro":
      return [
        {
          file: "astro.config.mjs",
          code: `import sitemap from "@astrojs/sitemap"\n\nexport default defineConfig({\n  site: ${json(base)},\n  integrations: [sitemap()],\n})\n`,
          note: "Run npx astro add sitemap, which installs @astrojs/sitemap and edits the config. Make sure site is set.",
        },
        { file: "public/robots.txt", code: robotsTxt(`${base}/sitemap-index.xml`), note: "@astrojs/sitemap writes sitemap-index.xml." },
      ]
    case "wordpress":
      return [
        {
          file: "(WordPress settings)",
          code: `${base}/wp-sitemap.xml`,
          note: "WordPress serves this sitemap by default. Yoast or Rank Math replace it with /sitemap_index.xml. Check Settings → Reading does not discourage search engines, then submit the sitemap in Google Search Console.",
        },
      ]
    default:
      return [
        { file: "sitemap.xml", code: sitemapXml(base, routes), note: "Upload to the site root and submit it in Google Search Console." },
        { file: "robots.txt", code: robotsTxt(`${base}/sitemap.xml`), note: "Upload to the site root." },
      ]
  }
}

const escapeXml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export function sitemapXml(base: string, routes: string[]): string {
  const urls = routes.map((route) => `  <url><loc>${escapeXml(base + route)}</loc></url>`).join("\n")
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

export function robotsTxt(sitemapUrl: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl}\n`
}
