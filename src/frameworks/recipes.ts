import type { FrameworkId } from "./detect.ts"

export type FixKind = "code" | "content" | "hosting"

type Recipe = { kind: FixKind } & Partial<Record<FrameworkId | "any", string>>

const HOSTING =
  "Hosting setting, not code. Cloudflare: SSL/TLS settings. Netlify: a _headers file or netlify.toml. Vercel: headers in vercel.json. Apache: .htaccess. nginx: server block. Managed WordPress hosts usually have a toggle in their panel."

export const RECIPES: Record<string, Recipe> = {
  https: { kind: "hosting", any: `Install or renew the SSL certificate. ${HOSTING}` },
  "http-redirect": { kind: "hosting", any: `Add a 301 redirect from http:// to https:// (Cloudflare: "Always Use HTTPS"). ${HOSTING}` },
  hsts: { kind: "hosting", any: `Send Strict-Transport-Security: max-age=31536000 (Cloudflare: Edge Certificates → HSTS). ${HOSTING}` },
  compression: { kind: "hosting", any: `Enable gzip or brotli. ${HOSTING}` },
  "asset-cache": {
    kind: "hosting",
    any: `Send Cache-Control: public, max-age=31536000, immutable for hashed CSS, JS and images. ${HOSTING}`,
    "next-app": "Next.js already sends long cache headers for /_next/static. For a static export, set them on the host for /_next/* and /images/*.",
    "next-pages": "Next.js already sends long cache headers for /_next/static. For a static export, set them on the host for /_next/* and /images/*.",
  },
  ttfb: { kind: "hosting", any: "Serve the site statically or from a CDN, enable page caching, or move to faster hosting.", wordpress: "Install a caching plugin (WP Rocket, LiteSpeed Cache, WP Super Cache) or use the host's built-in cache." },
  redirects: { kind: "hosting", any: "Collapse the redirect chain into a single 301 to the final https:// address with the chosen www or non-www host." },
  "mixed-content": {
    kind: "code",
    any: "Replace http:// URLs of scripts, styles, images and iframes with https:// (or protocol-relative paths for own assets).",
    wordpress: "Run a search-replace of http://domain to https://domain with WP-CLI (wp search-replace) or the Better Search Replace plugin, after a backup.",
  },
  viewport: {
    kind: "code",
    "next-app": "Next.js adds the viewport tag automatically. If it was overridden, export `viewport` from app/layout.tsx with width: 'device-width', initialScale: 1 and no maximumScale.",
    "next-pages": 'Add <meta name="viewport" content="width=device-width, initial-scale=1" /> inside next/head in pages/_app.tsx.',
    astro: 'Add <meta name="viewport" content="width=device-width, initial-scale=1" /> to the <head> of the base layout in src/layouts/.',
    html: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> to the <head> of every HTML file.',
    wordpress: "Use a responsive theme. In a custom theme, add the viewport meta tag in header.php inside <head>.",
  },
  responsive: { kind: "code", any: "Make the layout fluid: CSS grid or flexbox, max-width instead of fixed widths, and media queries for narrow screens. Test at 375 px width." },
  "fixed-width": { kind: "code", any: "Replace fixed widths of 800 px and more (width attributes, inline styles, table layouts) with max-width: 100% and fluid layouts." },
  "tel-link": { kind: "code", any: 'Wrap every phone number in <a href="tel:+COUNTRYNUMBER">, using the number in international format.' },
  "html-size": { kind: "code", any: "Remove inline base64 images, unused inline scripts and duplicated markup. Move large inline data to separate files.", wordpress: "Deactivate unused plugins and page-builder widgets, and avoid pasting large scripts into the page." },
  "render-blocking": {
    kind: "code",
    any: "Add defer to scripts in <head>, inline critical CSS and load the rest asynchronously, and self-host fonts.",
    "next-app": "Use next/font for fonts and next/script with strategy='afterInteractive' or 'lazyOnload' for third-party scripts.",
    "next-pages": "Use next/font for fonts and next/script with strategy='afterInteractive' or 'lazyOnload' for third-party scripts.",
    astro: "Astro bundles CSS automatically. Load third-party scripts with defer or is:inline async, and self-host fonts with @fontsource.",
    wordpress: "Use an optimisation plugin (Autoptimize, WP Rocket) to defer JS and combine CSS.",
  },
  "lazy-images": {
    kind: "code",
    any: 'Add loading="lazy" to images below the first screen. Keep the hero image eager.',
    "next-app": "Use next/image, which lazy-loads by default. Mark only the hero image with priority.",
    "next-pages": "Use next/image, which lazy-loads by default. Mark only the hero image with priority.",
    astro: 'Use <Image /> from astro:assets, which adds loading="lazy" by default.',
  },
  "image-dimensions": {
    kind: "code",
    any: "Add width and height attributes with the real pixel size to every <img>.",
    "next-app": "Use next/image with width and height (or fill inside a sized container).",
    "next-pages": "Use next/image with width and height (or fill inside a sized container).",
    astro: "Use <Image /> from astro:assets with imported images, which sets dimensions automatically.",
  },
  "image-formats": {
    kind: "code",
    any: "Convert JPG and PNG photos to WebP or AVIF (for example with sharp or squoosh) and update the references.",
    "next-app": "next/image serves WebP or AVIF automatically on a Node host. With output: 'export' images are unoptimized, so convert the files to WebP before the build.",
    "next-pages": "next/image serves WebP or AVIF automatically on a Node host. With output: 'export' images are unoptimized, so convert the files to WebP before the build.",
    astro: "Use <Image /> from astro:assets with format='webp', or <Picture /> with formats={['avif', 'webp']}.",
    wordpress: "Use an image optimisation plugin (EWWW, ShortPixel, Imagify) to generate WebP versions.",
  },
  title: {
    kind: "code",
    "next-app": "Set `export const metadata = { title: { default: '...', template: '%s – Brand' } }` in app/layout.tsx and a title per page.",
    "next-pages": "Set <title> inside next/head on every page.",
    astro: "Pass a title prop to the base layout and render <title>{title}</title> in its <head>.",
    html: "Write a descriptive <title> in the <head> of every page: service, place and brand.",
    wordpress: "Set the SEO title in Yoast or Rank Math for the home page, and the site title in Settings → General.",
  },
  "meta-description": {
    kind: "code",
    "next-app": "Add description to the metadata export in app/layout.tsx and per page.",
    "next-pages": 'Add <meta name="description" content="..." /> inside next/head on every page.',
    astro: 'Pass a description prop to the base layout and render <meta name="description" content={description} />.',
    html: 'Add <meta name="description" content="..."> to every page, about 150 characters.',
    wordpress: "Write the meta description in Yoast or Rank Math for each page.",
  },
  h1: { kind: "content", any: "Make sure each page has exactly one <h1> that says what the business does and where. Demote other H1s to H2.", wordpress: "Check the theme does not wrap the logo in an H1 and that the page builder's main heading uses H1." },
  lang: {
    kind: "code",
    "next-app": 'Set <html lang="..."> in app/layout.tsx.',
    "next-pages": 'Set <Html lang="..."> in pages/_document.tsx, or i18n.defaultLocale in next.config.',
    astro: 'Set <html lang="..."> in the base layout.',
    html: 'Set <html lang="..."> in every HTML file.',
    wordpress: "Set Settings → General → Site Language.",
  },
  canonical: {
    kind: "code",
    "next-app": "Set metadataBase in app/layout.tsx and alternates: { canonical: '/' } (or the page path) in each page's metadata.",
    "next-pages": 'Add <link rel="canonical" href="https://domain/path" /> inside next/head on every page.',
    astro: 'Set `site` in astro.config and render <link rel="canonical" href={new URL(Astro.url.pathname, Astro.site)} /> in the layout.',
    html: 'Add <link rel="canonical" href="https://domain/path"> to every page.',
    wordpress: "Yoast and Rank Math add canonical links automatically once installed.",
  },
  indexing: {
    kind: "code",
    any: "Remove noindex from meta robots and X-Robots-Tag, and remove Disallow: / from robots.txt.",
    "next-app": "Check `robots` in the metadata export and app/robots.ts for index: false or disallow: '/'.",
    wordpress: "Untick Settings → Reading → Discourage search engines from indexing this site.",
  },
  "img-alt": { kind: "content", any: "Add a short alt text describing each meaningful image. Use alt=\"\" for purely decorative images.", wordpress: "Fill in Alternative Text for each image in the Media Library." },
  "open-graph": {
    kind: "code",
    "next-app": "Add openGraph: { title, description, images } to the metadata export, or add app/opengraph-image.png (1200×630).",
    "next-pages": "Add og:title, og:description and og:image meta tags inside next/head.",
    astro: "Render og:title, og:description and og:image meta tags in the base layout.",
    html: "Add og:title, og:description and og:image (1200×630) meta tags to every page.",
    wordpress: "Yoast or Rank Math adds Open Graph tags. Set a default social image in their settings.",
  },
  "local-business": {
    kind: "code",
    any: "Add a <script type=\"application/ld+json\"> with schema.org LocalBusiness (the most specific subtype), name, address, phone, opening hours, geo and url.",
    "next-app": "Render <script type=\"application/ld+json\" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} /> in app/layout.tsx or the home page.",
    "next-pages": "Render the JSON-LD script inside next/head on the home page.",
    astro: "Render <script type=\"application/ld+json\" set:html={JSON.stringify(schema)} /> in the layout.",
    wordpress: "Use Rank Math or Yoast Local SEO, or add the JSON-LD script via wp_head in the theme's functions.php.",
  },
  "robots-txt": {
    kind: "code",
    any: "Add /robots.txt with User-agent: *, Allow: / and a Sitemap: line.",
    "next-app": "Add app/robots.ts returning rules and sitemap.",
    "next-pages": "Add public/robots.txt.",
    astro: "Add public/robots.txt.",
    wordpress: "Yoast or Rank Math manages robots.txt. Make sure it is not blocking the site.",
  },
  sitemap: {
    kind: "code",
    any: "Add /sitemap.xml listing every page, reference it in robots.txt and submit it in Google Search Console.",
    "next-app": "Add app/sitemap.ts returning every route.",
    "next-pages": "Generate public/sitemap.xml at build time, for example with next-sitemap.",
    astro: "Install @astrojs/sitemap and set `site` in astro.config.",
    wordpress: "WordPress core serves /wp-sitemap.xml. Yoast and Rank Math replace it with their own.",
  },
  favicon: {
    kind: "code",
    any: "Add a favicon (32×32 PNG or ICO) and an apple-touch-icon (180×180), and link them in <head>.",
    "next-app": "Place icon.png (or favicon.ico) and apple-icon.png in the app/ folder.",
    astro: "Place favicon.svg or favicon.ico in public/ and link it in the layout.",
    wordpress: "Set Appearance → Customize → Site Identity → Site Icon.",
  },
  phone: { kind: "content", any: "Show the phone number in the header and footer of every page, as a tel: link." },
  "email-or-form": { kind: "content", any: "Add a visible email address (as a mailto: link) or a simple contact form." },
  address: { kind: "content", any: "Show the full address with postal code in the footer, matching the Google Business Profile exactly." },
  hours: { kind: "content", any: "List opening hours next to the contact details, matching the Google Business Profile." },
  map: { kind: "content", any: 'Embed a Google Maps iframe with a title attribute, or link to the Google Business Profile ("Get directions").' },
  social: { kind: "content", any: "Link the business's Facebook, Instagram or other profiles in the footer." },
  copyright: {
    kind: "code",
    any: "Render the current year dynamically in the footer.",
    "next-app": "Use {new Date().getFullYear()} in the footer component. For a static export the year updates on every build.",
    astro: "Use {new Date().getFullYear()} in the footer component.",
    html: "Update the year by hand, or set it with a one-line script.",
    wordpress: "Use <?php echo date('Y'); ?> in footer.php or the footer widget.",
  },
  trackers: {
    kind: "code",
    any: "Load analytics and pixels only after consent: add a consent banner (Cookiebot, CookieYes, Complianz, Klaro) and Google Consent Mode v2 defaults set to denied.",
    "next-app": "Load tracking through next/script only after consent, and set gtag('consent', 'default', {...denied}) before any tag.",
    wordpress: "Install a consent plugin (Complianz, CookieYes) and let it block scripts until consent.",
  },
  "privacy-policy": { kind: "content", any: "Add a privacy policy page and link it in the footer of every page.", wordpress: "Create the page from Settings → Privacy and link it in the footer menu." },
  "form-consent": { kind: "content", any: "Add a short notice under every form naming the data controller, the purpose, and a link to the privacy policy." },
  "form-labels": { kind: "code", any: 'Give every input a visible <label for="id">, or wrap it in a <label>. Placeholders are not labels.' },
  "heading-order": { kind: "code", any: "Use heading levels in order without skipping, and style them with CSS classes instead of picking levels by size." },
  "link-names": { kind: "code", any: 'Give icon-only links an aria-label (for example aria-label="Facebook") and images inside links an alt text.' },
  "button-names": { kind: "code", any: 'Give icon-only buttons an aria-label (for example aria-label="Open menu").' },
  "iframe-title": { kind: "code", any: 'Add a title attribute to every iframe, for example title="Map to our office".' },
  pagespeed: {
    kind: "code",
    any: "Optimise the Largest Contentful Paint element (usually the hero image: preload it, serve WebP or AVIF, no lazy loading), cut unused JavaScript, and set width and height on images and embeds.",
    "next-app": "Use next/image with priority on the hero image, next/font, and next/script with lazyOnload for third-party scripts. Check the bundle with @next/bundle-analyzer.",
    astro: "Use <Image /> with loading='eager' and fetchpriority='high' on the hero image, and keep client-side islands to a minimum.",
    wordpress: "Use a caching and optimisation plugin, compress images, and remove heavy page-builder widgets and sliders from the first screen.",
  },
  "browser-scan": { kind: "code", any: "Fix the axe-core violations starting with critical and serious ones. Check colour contrast is at least 4.5:1 for body text." },
}

export function recipeFor(id: string, framework: FrameworkId): { kind: FixKind; how: string | null } {
  const recipe = RECIPES[id]
  if (!recipe) return { kind: "code", how: null }
  const how = recipe[framework] ?? recipe.any ?? recipe.html ?? null
  return { kind: recipe.kind, how }
}
