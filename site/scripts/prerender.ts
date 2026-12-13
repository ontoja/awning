import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

type Route = { path: string; title: string; description: string }

const site = join(dirname(fileURLToPath(import.meta.url)), "..")
const dist = join(site, "dist")
const ssr = join(site, "dist-ssr")
const URL_BASE = "https://ontoja.github.io/awning"
const pkg = JSON.parse(readFileSync(join(site, "..", "package.json"), "utf8")) as { version: string }

const { routes, notFound, render } = (await import(pathToFileURL(join(ssr, "entry-server.js")).href)) as {
  routes: Route[]
  notFound: Route
  render: (route: Route) => string
}

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const software = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Awning",
  description: "Open source toolkit for freelancers who audit, fix and hand over small business websites. CLI, MCP server and Claude Code plugin.",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "macOS, Linux, Windows",
  softwareVersion: pkg.version,
  url: `${URL_BASE}/`,
  downloadUrl: "https://www.npmjs.com/package/@awninghq/cli",
  codeRepository: "https://github.com/ontoja/awning",
  license: "https://opensource.org/licenses/MIT",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  author: { "@type": "Person", name: "Adam Natkaniec", url: "https://github.com/ontoja" },
}

function head(route: Route, indexable: boolean) {
  const url = `${URL_BASE}${route.path}`
  const ld = JSON.stringify(software).replace(/</g, "\\u003c")
  return [
    `<title>${esc(route.title)}</title>`,
    `<meta name="description" content="${esc(route.description)}">`,
    indexable ? `<link rel="canonical" href="${url}">` : `<meta name="robots" content="noindex">`,
    `<meta property="og:title" content="${esc(route.title)}">`,
    `<meta property="og:description" content="${esc(route.description)}">`,
    `<meta property="og:image" content="${URL_BASE}/report.png">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Awning">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${ld}</script>`,
  ].join("\n")
}

const template = readFileSync(join(dist, "index.html"), "utf8")
if (!template.includes("<!--head-->") || !template.includes('<div id="root"></div>')) throw new Error("index.html template markers are missing")

function page(route: Route, indexable: boolean) {
  return template.replace("<!--head-->", head(route, indexable)).replace('<div id="root"></div>', `<div id="root">${render(route)}</div>`)
}

for (const route of routes) {
  const dir = join(dist, route.path)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "index.html"), page(route, true))
}
writeFileSync(join(dist, "404.html"), page(notFound, false))

const today = new Date().toISOString().slice(0, 10)
const urls = routes.map((route) => `  <url><loc>${URL_BASE}${route.path}</loc><lastmod>${today}</lastmod></url>`).join("\n")
writeFileSync(join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`)
writeFileSync(join(dist, ".nojekyll"), "")
rmSync(ssr, { recursive: true, force: true })
console.log(`prerendered ${routes.length} pages and 404.html`)
