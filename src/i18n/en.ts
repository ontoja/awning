import type { Catalog } from "./types.ts"

const CHARS = ["character", "characters"] as const
const FILES = ["file", "files"] as const
const DAYS = ["day", "days"] as const
const THIN = " The page has very little text in its HTML (some content may be loaded later by JavaScript), so I may have missed something."
const thin = (p: { thin?: unknown }) => (p.thin ? THIN : "")
const fixSsl =
  "Ask the hosting company or whoever runs the site to enable or renew the SSL certificate. Most hosts offer one for free (for example Let’s Encrypt)."

export const en: Catalog = {
  lang: "en",
  categories: {
    security: "Security",
    mobile: "Mobile",
    speed: "Speed",
    seo: "Search visibility",
    contact: "Contact",
    privacy: "Privacy",
    accessibility: "Accessibility",
  },
  grades: { good: "Good", medium: "Fair", weak: "Poor" },
  common: {
    notHttps: "Not applicable, because the site does not use HTTPS.",
    skipped: "Could not be checked within the time limit.",
    thin: THIN,
    local: "Not applicable on a local development server.",
    browserOff: "Not checked. Run the audit with --browser to test colour contrast and other issues that need a real browser.",
  },
  summary: (grade, fails, warns, f) => {
    const problems = fails ? f.n(fails, ["clear problem", "clear problems"]) : ""
    const smaller = warns ? `${f.n(warns, ["thing", "things"])} to improve` : ""
    const list = [problems, smaller].filter(Boolean).join(" and ") || "a few things to improve"
    if (grade === "good") {
      if (!fails && !warns) return "The site is in great shape and I found no problems."
      if (!fails) return "The site is in good shape, with only small details left to polish."
      return `The site is in good shape, but it has ${problems} worth fixing first.`
    }
    if (grade === "medium") return `The site works, but it has ${list}, which can put customers off and weaken its visibility on Google.`
    return `The site has ${list}, which may be costing it customers and visibility on Google.`
  },
  failures: {
    invalid_url: "That does not look like a website address. Try something like example.com.",
    blocked: "I cannot check this address. The audit only works for public websites on a regular domain. Use --allow-local to audit a local dev server.",
    unreachable: "I could not connect to this site. Check that the address is correct and the site is up.",
    timeout: "The site did not respond in time. Try again in a moment.",
    not_html: "There is no regular web page at this address, only a different kind of file.",
    too_many_redirects: "The site redirects too many times, so I could not reach it. Browsers may have trouble with it too.",
    engine: "Something went wrong while checking the site. Try again in a moment.",
    dns: "I cannot find this domain. Check that the address is spelled correctly.",
    tls: "The site has a problem with its security certificate (SSL), so I could not connect to it.",
    redirectBlocked: "The site redirects to an address I cannot check.",
    notHtmlType: (p) => `This address serves a file (${p.type || "unknown type"}), not a regular web page.`,
    status404: (p) => `There is no page at this address (error ${p.status}). Check that the address is correct.`,
    statusDenied: (p) => `The site’s server refused my request (code ${p.status}). Some sites block automated checks.`,
    statusServer: (p) => `The site’s server returns error ${p.status}, so I could not check it. Try again later.`,
    statusOther: (p) => `The site returned error ${p.status}, so I could not check it.`,
    edgeDown: "The site’s server is down or not responding. Try again later.",
    edgeUnreachable: "The site’s server is unreachable. Try again later.",
    edgeDns: "The domain does not point to a working server. Check that the address is correct.",
  },
  checks: {
    https: {
      title: "Secure connection (HTTPS)",
      finding: {
        pass: () => "The site opens over an encrypted HTTPS connection.",
        tls: () => "The site does not open over HTTPS because its security certificate (SSL) is not working. Browsers may warn visitors that the site is not secure.",
        downgrade: () => "The https:// address redirects back to an insecure http:// connection. Browsers mark such sites as “Not secure”.",
        httpOnly: () => "The site only opens over an insecure http:// connection. Browsers mark such sites as “Not secure”.",
      },
      fix: { ssl: () => fixSsl },
    },
    "http-redirect": {
      title: "Redirect from http to https",
      finding: {
        pass: () => "The http:// address immediately redirects to the secure https:// version.",
        noHttp: () => "The http:// address did not respond, so there was nothing to redirect.",
        indirect: () => "The http:// address redirects, but first to another unencrypted address instead of straight to https://.",
        servesHttp: () => "The http:// address serves the site unencrypted instead of redirecting to https://. Some visitors and Google may land on the insecure version.",
        error: (p) => `The http:// address returns error ${p.status} instead of redirecting to https://.`,
      },
      fix: {
        indirect: () => "Make the http:// redirect go straight to the https:// address, with no steps in between.",
        redirect: () => "Set up a permanent (301) redirect from http:// to https:// on the server. The hosting company or whoever runs the site can do it.",
      },
    },
    "mixed-content": {
      title: "Everything loaded over HTTPS",
      finding: {
        pass: () => "All images, scripts and styles load over a secure connection.",
        active: (p, f) =>
          `${f.n(p.total, ["resource is", "resources are"])} loaded over insecure http://${p.example ? ` (for example from ${p.example})` : ""}. Browsers may block them or mark the site as not secure.`,
        passive: (p, f) =>
          `${f.n(p.total, ["image is", "images are"])} loaded over http://${p.example ? ` (for example from ${p.example})` : ""}. Browsers will try to load them securely, and hide them if that fails.`,
      },
      fix: {
        active: () => "Change the addresses of these files from http:// to https:// in the site’s content and settings.",
        passive: () => "Change the addresses of these images from http:// to https://.",
      },
    },
    hsts: {
      title: "Enforced HTTPS (HSTS)",
      finding: {
        pass: () => "The server tells browsers to always connect securely (HSTS header).",
        missing: () => "The server does not send the HSTS header that tells browsers to always use HTTPS. It is an extra safeguard, not a serious error.",
      },
      fix: { missing: () => "Ask the hosting company or whoever runs the site to enable the Strict-Transport-Security header." },
    },
    viewport: {
      title: "Fits the phone screen",
      finding: {
        missing: () => "The page has no viewport tag. Without it, phones show the page as a shrunk desktop version with tiny text.",
        fixed: (p) => `The page has a fixed width of ${p.width} px, so phones show it as a shrunk desktop version.`,
        noDeviceWidth: () => "The page has a viewport tag without width=device-width, so phones may pick the wrong width.",
        noZoom: () => "The page fits the phone screen but blocks pinch-to-zoom. People with weaker eyesight will struggle to read it.",
        pass: () => "The page tells phones to fit the screen width (viewport tag).",
      },
      fix: {
        missing: () =>
          'Add <meta name="viewport" content="width=device-width, initial-scale=1"> to the <head>. An old site may also need a rebuild to work on mobile.',
        fixed: () => "Change the viewport tag to width=device-width, initial-scale=1 and check that the layout adapts to phones.",
        noDeviceWidth: () => "Set the viewport tag to width=device-width, initial-scale=1.",
        noZoom: () => "Remove user-scalable=no and maximum-scale from the viewport tag.",
      },
    },
    responsive: {
      title: "Mobile-friendly layout",
      finding: {
        pass: (p) => {
          const signal = p.kind === "builder" ? `the ${p.name} platform` : p.kind === "media" ? "rules for different screen widths" : p.kind === "wpBlocks" ? "WordPress blocks" : p.name
          return `The page shows signs of a layout that adapts to phones (${signal}).`
        },
        external: () => "The styles are in separate files I did not check, so I cannot confirm that the layout adapts to phones.",
        noSigns: () => "I see no signs that the layout adapts to phones.",
      },
      fix: {
        noSigns: () => "Open the site on a phone and check whether you have to scroll sideways. If you do, the site needs a responsive layout that adapts to the screen.",
      },
    },
    "fixed-width": {
      title: "Width fits the screen",
      finding: {
        tables: (p) => `The page is built from fixed-width tables (${p.width} px), typical of old sites. On a phone it has to be scrolled sideways or zoomed.`,
        elements: (p) => `Some elements have a fixed width (${p.width} px), wider than a phone screen. On a phone this may require sideways scrolling.`,
        pass: () => "No elements have a fixed width wider than a phone screen.",
      },
      fix: { width: () => "Replace fixed widths with flexible ones, or rebuild the layout so it adapts to the screen." },
    },
    "tel-link": {
      title: "Tappable phone number",
      finding: {
        pass: () => "The phone number is tappable, so on a phone one tap starts a call.",
        notTappable: (p) => `The phone number (${p.phone}) is on the page but cannot be tapped. On a phone, customers have to type it in by hand.`,
        noPhone: () => "I found no phone number, so there was nothing to check.",
      },
      fix: { notTappable: (p) => `Turn the number into a tel: link, for example <a href="tel:${p.href}">${p.phone}</a>.` },
    },
    ttfb: {
      title: "Server response time",
      finding: {
        pass: (p, f) => `The server responded in ${f.seconds(p.ms)}. That is a good result.`,
        slow: (p, f) => `The server responded in ${f.seconds(p.ms)}. That is a bit slow, visitors wait longer for the first view of the page.`,
        verySlow: (p, f) => `The server took ${f.seconds(p.ms)} to respond. Some visitors may leave before the page opens.`,
      },
      fix: {
        slow: () => "Check whether the hosting is overloaded and turn on page caching. On WordPress a caching plugin helps.",
        verySlow: () => "Move the site to faster hosting or turn on page caching. On WordPress a caching plugin often helps.",
      },
    },
    "html-size": {
      title: "Page weight",
      finding: {
        truncated: (p, f) => `The HTML alone (without images) weighs over ${f.size(p.bytes)}. That is a lot, especially on mobile.`,
        pass: (p, f) => `The HTML weighs ${f.size(p.bytes)}. The page is light.`,
        large: (p, f) => `The HTML weighs ${f.size(p.bytes)}, more than usual. On a weak mobile connection the page may open slowly.`,
        huge: (p, f) => `The HTML alone (without images) weighs ${f.size(p.bytes)}. That is a lot, especially on mobile.`,
      },
      fix: { heavy: () => "Look for unnecessary plugins, pasted scripts or images embedded directly in the HTML." },
    },
    compression: {
      title: "Compressed transfer",
      finding: {
        pass: (p) => `The server compresses the page (${p.encoding}), so it sends less data.`,
        tiny: () => "The page is so small that compression does not matter.",
        missing: () => "The server reported no compression (neither gzip nor brotli), so it may send more data than needed.",
      },
      fix: { missing: () => "Ask the hosting company to enable gzip or brotli compression. It is usually a single setting." },
    },
    "render-blocking": {
      title: "Render-blocking files",
      finding: {
        none: () => "The browser does not have to wait for extra files before showing the page.",
        few: (p, f) => `The browser waits for only ${f.n(p.count, FILES)} before showing the page. That is reasonable.`,
        many: (p, f) => `The browser has to download ${f.n(p.count, FILES)} (styles: ${p.styles}, scripts: ${p.scripts}) before it shows anything.`,
      },
      fix: { many: () => "Combine stylesheets and defer scripts (the defer attribute). On WordPress an optimisation plugin such as Autoptimize helps." },
    },
    "lazy-images": {
      title: "Lazy-loaded images",
      finding: {
        few: () => "There are only a few images, so this does not matter.",
        pass: (p) => `${p.lazy} of ${p.total} images load only when the visitor scrolls to them.`,
        some: (p) => `Only ${p.lazy} of ${p.total} images load lazily, the rest download immediately, including those at the bottom of the page.`,
        none: (p) => `None of the ${p.total} images load lazily, so the browser downloads them all at once, including those at the bottom of the page.`,
      },
      fix: { lazy: () => 'Add loading="lazy" to images below the first screen. Recent WordPress versions do this automatically.' },
    },
    "image-dimensions": {
      title: "Image dimensions",
      finding: {
        noImages: () => "There are no images in the HTML.",
        pass: (p) => `${p.sized} of ${p.total} images have dimensions set, so content does not jump while loading.`,
        none: (p) => `${p.total === 1 ? "The only image has" : `None of the ${p.total} images have`} dimensions set. Without them the content may jump while the page loads.`,
        some: (p) => `Only ${p.sized} of ${p.total} images have dimensions set. Without them the content may jump while the page loads.`,
      },
      fix: { size: () => "Add width and height attributes with the real dimensions to the images." },
    },
    "image-formats": {
      title: "Modern image formats",
      finding: {
        unknown: () => "The image addresses do not reveal their format, so I could not assess this.",
        few: () => "There are too few images to assess this.",
        pass: () => "Images use modern formats (WebP or AVIF) or are served by a platform that optimises them.",
        some: (p) => `Only ${p.modern} of ${p.total} images use a modern format (WebP or AVIF), the rest are JPG or PNG.`,
        none: (p) =>
          p.legacy >= 5 ? `All ${p.legacy} checked images are JPG or PNG files instead of lighter WebP or AVIF.` : `The images (${p.legacy}) are JPG or PNG files instead of lighter WebP or AVIF.`,
      },
      fix: { webp: () => "Save photos as WebP. At the same quality the files are usually much smaller." },
    },
    "asset-cache": {
      title: "Browser caching",
      finding: {
        noAsset: () => "Not checked, because the site has no own stylesheets or scripts, or they could not be downloaded.",
        pass: (p, f) => `Browsers can keep the site’s files for ${f.n(p.days, DAYS)}, so repeat visits are faster.`,
        short: (p, f) =>
          `Browsers can keep the site’s files for only ${p.days >= 1 ? f.n(p.days, DAYS) : f.n(p.hours, ["hour", "hours"])}, so repeat visits often download them again.`,
        revalidate: () => "The site’s files have no cache lifetime, so on repeat visits the browser has to ask the server whether they changed.",
        none: () => "The site’s files are not cached by the browser at all, so they are downloaded again on every visit.",
      },
      fix: { cache: () => "Ask the hosting company or whoever runs the site to set Cache-Control headers for CSS, JS and images (for example one year)." },
    },
    redirects: {
      title: "Redirects",
      finding: {
        none: () => "The address opens directly, with no redirects.",
        one: () => "The address opens after one redirect. That is normal.",
        many: (p) => `The address redirects ${p.count} times before the page opens. Each redirect adds waiting time.`,
      },
      fix: { chain: () => "Use a single redirect straight to the final address (with https://, with or without www)." },
    },
    title: {
      title: "Page title",
      finding: {
        missing: () => "The page has no title. The title is the blue link in Google results and the text on the browser tab.",
        generic: (p, f) => `The page title is ${f.quote(p.title)}. It says nothing about the business or what it does.`,
        short: (p, f) => `The page title (${f.quote(p.title)}) is very short. Google shows it as the link in search results, so it should say more.`,
        long: (p, f) => `The page title has ${f.n(p.length, CHARS)}, so Google will cut it off in search results.`,
        pass: (p, f) => `Page title: ${f.quote(p.title)} (${f.n(p.length, CHARS)}).`,
      },
      fix: {
        describe: () => "Use a title that says what the business does and where, for example “Hair Salon in Brooklyn – Anna’s Studio”.",
        long: () => "Shorten the title to about 60 characters and start with the most important words.",
      },
    },
    "meta-description": {
      title: "Description in Google results",
      finding: {
        missing: () => "The page has no meta description. Google will pick a snippet of text for search results itself, often a random one.",
        short: (p, f) => `The description has only ${f.n(p.length, CHARS)}. It appears under the link in Google, so it is worth expanding.`,
        long: (p, f) => `The description has ${f.n(p.length, CHARS)}, so Google will cut it off.`,
        pass: (p, f) => `The page has a description for Google results (${f.n(p.length, CHARS)}).`,
      },
      fix: {
        write: () => "Add 1–2 sentences (up to about 155 characters) about what the business offers, where it works and how to get in touch.",
        long: () => "Shorten the description to about 155 characters.",
      },
    },
    h1: {
      title: "Main heading (H1)",
      finding: {
        missing: () => "The page has no main heading (H1). Google and screen readers use it to understand what the page is about.",
        multiple: (p, f) => `The page has ${f.n(p.count, ["main heading", "main headings"])} (H1). It is best to have one that says what the page is about.`,
        empty: () => "The main heading (H1) contains no text, for example only a logo. Google cannot learn from it what the page is about.",
        pass: (p, f) => `The page has one main heading: ${f.quote(p.text)}.`,
      },
      fix: {
        missing: () => "Add one clear H1 heading, for example “Car Repair in Leeds”.",
        multiple: () => "Keep one H1 heading and change the others to H2.",
        empty: () => "Put text in the H1 heading that says what the business does.",
      },
    },
    lang: {
      title: "Page language",
      finding: {
        missing: () => "The page does not tell the browser what language it is in (lang attribute). This can confuse browser translation and screen readers.",
        mismatch: (p, f) =>
          `The page language is set to ${f.quote(p.lang, 20)}, but the content is in ${p.content === "pl" ? "Polish" : "English"}. Browsers may offer visitors a translation.`,
        pass: (p) => `The page language is set (${p.lang}).`,
      },
      fix: {
        missing: (p) => `Add a lang attribute to the <html> tag, for example lang="${p.suggested ?? "en"}".`,
        mismatch: (p) => `Change the page language to lang="${p.suggested}". In WordPress it is the “Site Language” field in General Settings.`,
      },
    },
    canonical: {
      title: "Canonical address",
      finding: {
        missing: () => "The page does not declare its main address (canonical link). Google may treat different versions of the address as separate pages.",
        otherDomain: (p) => `The canonical address points to another domain (${p.host}). Google may show that page in results instead of this one.`,
        pass: () => "The page tells Google its main address.",
      },
      fix: {
        missing: () => 'Add a <link rel="canonical"> tag with the page’s main address. SEO plugins such as Yoast do this too.',
        otherDomain: () => "Check whether this is intended. Usually the canonical address should point to the same page.",
      },
    },
    indexing: {
      title: "Visible to Google",
      finding: {
        noindex: () => "The page tells Google not to show it (noindex). As long as this is on, it will not appear in search results.",
        robotsBlock: () => "The robots.txt file blocks Google from the whole site (Disallow: /).",
        pass: () => "Nothing blocks the page from appearing in Google.",
      },
      fix: {
        noindex: () => "Remove the noindex setting. In WordPress it is “Discourage search engines from indexing this site” in Reading Settings.",
        robotsBlock: () => "Remove the Disallow: / rule from robots.txt, or ask whoever runs the site to do it.",
      },
    },
    "img-alt": {
      title: "Image descriptions",
      finding: {
        noImages: () => "There are no images in the HTML.",
        pass: (p) => `${p.withAlt} of ${p.total} images have a description (alt attribute).`,
        some: (p) => `Only ${p.withAlt} of ${p.total} images have a description (alt attribute). Google does not know what the others show, and blind visitors will not either.`,
        none: (p) =>
          `${p.total === 1 ? "The only image has" : `None of the ${p.total} images have`} a description (alt attribute). Google does not know what ${p.total === 1 ? "it shows" : "they show"}, and blind visitors will not either.`,
      },
      fix: { alt: () => "Add short descriptions to photos, for example “Inside the hair salon”. In WordPress it is the “Alternative Text” field in the Media Library." },
    },
    "open-graph": {
      title: "Link preview on social media",
      finding: {
        pass: () => "The page has a title and image for previews when someone shares the link on Facebook, WhatsApp or Messenger.",
        partial: (p) => `The page has only part of the link preview settings (the ${p.missing === "image" ? "image" : "title"} is missing), so shared links may look incomplete.`,
        missing: () => "The page has no Open Graph tags. A link shared on Facebook, WhatsApp or Messenger may appear without an image and with a random description.",
      },
      fix: { og: () => "Add og:title, og:description and og:image tags. SEO plugins such as Yoast do this automatically." },
    },
    "local-business": {
      title: "Business details for Google",
      finding: {
        notLocal: (p) => `The page has structured data for ${p.type}. It is not a local business, so address and opening hours do not apply.`,
        local: (p) => `The page has structured business data (${p.type}) that Google can use for the address, hours and phone number.`,
        orgWithAddress: (p) => `The page has structured business data (${p.type}) including the address.`,
        orgOnly: (p) => `The page has general business data (${p.type}), but no local business details such as address and opening hours.`,
        missing: () => "The page has no structured business data (schema.org). It helps Google show the address, hours and phone number in search results.",
      },
      fix: {
        schema: () =>
          "Add schema.org LocalBusiness data with the name, address, phone number and opening hours. An SEO plugin or a ready-made snippet is the easiest way.",
      },
    },
    "robots-txt": {
      title: "robots.txt file",
      finding: {
        unchecked: () => "The robots.txt file could not be checked.",
        blocksAll: () => "The robots.txt file exists but blocks the whole site from Google.",
        pass: () => "The site has a robots.txt file with instructions for search engines.",
        serverError: (p) => `The server returned error ${p.status} for robots.txt, so I could not check it.`,
        missing: () => "The site has no robots.txt file. It is not a serious error, but the file tells search engines where to find pages.",
      },
      fix: {
        blocksAll: () => "Remove the Disallow: / rule from robots.txt.",
        missing: () => "Add a simple robots.txt file with a link to the sitemap. SEO plugins do this automatically.",
      },
    },
    sitemap: {
      title: "Sitemap for Google",
      finding: {
        pass: (p) => `The site has a sitemap for search engines${p.fromRobots ? ", listed in robots.txt" : ""}.`,
        inRobots: () => "The robots.txt file points search engines to a sitemap.",
        unchecked: () => "The sitemap could not be checked.",
        missing: () => "I found no sitemap (sitemap.xml). It helps Google find all the pages.",
      },
      fix: { missing: () => "Add a sitemap and submit it in Google Search Console. SEO plugins create one automatically." },
    },
    favicon: {
      title: "Site icon (favicon)",
      finding: {
        pass: () => "The site has an icon that shows on the browser tab and in Google results.",
        unchecked: () => "The page does not link an icon, and /favicon.ico could not be checked.",
        missing: () => "The site has no icon (favicon). The browser tab and mobile Google results will show a blank default icon.",
      },
      fix: { missing: () => "Add an icon with the business logo. In WordPress it is “Site Icon” in the Customizer." },
    },
    phone: {
      title: "Phone number",
      finding: {
        notLocal: (p) => `Not applicable: the page describes ${p.type}, not a local business.`,
        pass: (p) => `The page shows a phone number: ${p.phone}.`,
        missing: (p) => (p.thin ? `I found no phone number.${THIN}` : "I found no phone number on this page. Customers who want to call quickly may give up."),
        contactPage: () => "I found no phone number on this page. There is a link to a contact page, but many people want to call straight away.",
      },
      fix: { show: () => "Put the phone number somewhere visible, ideally in the header, and make it tappable." },
    },
    "email-or-form": {
      title: "Email or contact form",
      finding: {
        contactLink: () => "The page links to a contact page, which is enough for a site that is not a local business.",
        both: (p) => `The page has an email address (${p.email}) and a contact form.`,
        email: (p) => `The page has an email address: ${p.email}.`,
        form: () => "The page has a contact form.",
        missing: (p) => (p.thin ? `I found no email address or form.${THIN}` : "I found no email address or contact form on the page."),
        contactPage: () => "This page has no email address or form, only a link to a contact page.",
      },
      fix: { add: () => "Add an email address or a simple form so customers can get in touch at any time." },
    },
    address: {
      title: "Business address",
      finding: {
        notLocal: (p) => `Not applicable: the page describes ${p.type}, not a local business.`,
        pass: (p) => `The page shows an address: ${p.address}.`,
        inData: () => "The business address is in the page’s structured data (schema.org).",
        missing: (p) => `I found no business address on this page.${thin(p)}`,
      },
      fix: { missing: () => "If customers visit in person, show the full address with the postal code, ideally in the footer of every page." },
    },
    hours: {
      title: "Opening hours",
      finding: {
        notLocal: (p) => `Not applicable: the page describes ${p.type}, not a local business.`,
        pass: () => "The page shows opening or business hours.",
        missing: (p) => `I found no opening hours on the page.${thin(p)}`,
      },
      fix: { missing: () => "If the business serves customers at set times, list the hours next to the contact details." },
    },
    map: {
      title: "Map and directions",
      finding: {
        notLocal: (p) => `Not applicable: the page describes ${p.type}, not a local business.`,
        pass: () => "The page has a map or a link to directions.",
        missing: (p) => `I found no map or link to Google Maps.${thin(p)}`,
      },
      fix: { missing: () => "If customers visit in person, embed a map or link to the business listing on Google Maps." },
    },
    social: {
      title: "Social media",
      finding: {
        pass: (p, f) => `The page links to these profiles: ${f.list(p.profiles)}.`,
        missing: (p) => `I found no links to the business’s social media profiles.${thin(p)}`,
      },
      fix: { missing: () => "If the business has a Facebook or Instagram profile, link to it, for example in the footer. Customers often check photos and reviews there." },
    },
    copyright: {
      title: "Up-to-date footer",
      finding: {
        noYear: () => "I found no year next to the copyright notice, so there was nothing to check.",
        pass: (p) => `The copyright notice (©) shows the current year (${p.year}).`,
        stale: (p) => `The copyright notice (©) shows ${p.year}. Visitors may think the site is abandoned.`,
      },
      fix: { stale: () => "Update the year in the footer, or make it update automatically." },
    },
    trackers: {
      title: "Tracking tools and cookie consent",
      finding: {
        none: () => "I found no tracking tools such as Google Analytics or Meta Pixel.",
        withConsent: (p, f) => `The site uses ${f.list(p.trackers)}. It also has a cookie consent tool (${p.tool}).`,
        unclear: (p, f) =>
          `The site uses ${f.list(p.trackers)}. There is also a cookie-related element, but I could not tell whether these tools wait for the visitor’s consent. Such tools may require prior consent.`,
        gtmOnly: () =>
          "The site uses Google Tag Manager and I found no cookie consent banner in the page. The banner may be loaded by Tag Manager itself, but it is worth checking.",
        noConsent: (p, f) => `The site uses ${f.list(p.trackers)}, and I found no cookie consent banner. Such tools may require visitors’ prior consent.`,
      },
      fix: {
        unclear: () => "Check that the tracking tools start only after the visitor clicks consent, not immediately on page load.",
        gtmOnly: () => "Check that a consent banner appears before any tracking starts. If not, add one.",
        banner: () =>
          "Add a cookie consent banner (for example Cookiebot, CookieYes or Complianz) that loads tracking only after consent, and review its settings with someone who knows the regulations.",
      },
    },
    "privacy-policy": {
      title: "Privacy policy",
      finding: {
        pass: () => "The page links to a privacy policy.",
        collects: (p) =>
          `I found no link to a privacy policy, but the site ${p.collects === "form" ? "collects data through a form" : "uses tracking tools"}. In that case a privacy notice may be required.`,
        missing: (p) => `I found no link to a privacy policy.${thin(p)}`,
      },
      fix: { add: () => "Add a privacy policy page and link to it in the footer. It is best written with someone who knows GDPR or your local privacy law." },
    },
    "form-consent": {
      title: "Notice next to the form",
      finding: {
        noForm: () => "There is no form that collects personal data.",
        pass: () => "The form has a data processing notice or a consent checkbox.",
        missing: () => "The form collects data (for example an email or a message), but I see no notice about who processes it and why. Such a notice may be required.",
      },
      fix: { missing: () => "Add a short note under the form naming the data controller, with a link to the privacy policy." },
    },
    "form-labels": {
      title: "Form field labels",
      finding: {
        noFields: () => "There are no form fields on the page.",
        pass: (p, f) => `All ${f.n(p.total, ["form field has", "form fields have"])} a label that screen readers can announce.`,
        missing: (p) =>
          `${p.missing} of ${p.total} form fields ${p.missing === 1 ? "has" : "have"} no label${p.placeholderOnly ? `, and ${p.placeholderOnly === 1 ? "one relies" : `${p.placeholderOnly} rely`} only on placeholder text, which disappears while typing and is not read reliably` : ""}. Screen reader users will not know what to type.`,
      },
      fix: { label: () => 'Give every field a visible <label for="field-id">, or wrap the field in a <label>. Use aria-label only when a visible label really does not fit.' },
    },
    "heading-order": {
      title: "Heading order",
      finding: {
        few: () => "The page has too few headings to check their order.",
        pass: (p, f) => `The ${f.n(p.count, ["heading", "headings"])} follow a logical order without skipped levels.`,
        skipped: (p) => `The headings skip a level (H${p.from} is followed by H${p.to}). Screen reader users navigate by headings and may think something is missing.`,
      },
      fix: { order: () => "Use heading levels in order (H1, then H2, then H3) and style them with CSS instead of picking a level for its size." },
    },
    "link-names": {
      title: "Link text",
      finding: {
        noLinks: () => "There are no links on the page.",
        pass: (p, f) => `All ${f.n(p.total, ["link has", "links have"])} text or a description.`,
        unnamed: (p, f) =>
          `${f.n(p.count, ["link has", "links have"])} no text or description${p.example ? ` (for example ${f.quote(p.example, 50)})` : ""}, often an icon or image without alt text. Screen readers announce them as just “link”.`,
      },
      fix: { name: () => "Add visible text to the link, alt text to the image inside it, or an aria-label such as “Facebook profile”." },
    },
    "button-names": {
      title: "Button text",
      finding: {
        noButtons: () => "There are no buttons on the page.",
        pass: (p, f) => `All ${f.n(p.total, ["button has", "buttons have"])} text or a description.`,
        unnamed: (p, f) => `${f.n(p.count, ["button has", "buttons have"])} no text or description, often an icon-only button such as a menu or close button. Screen readers announce them as just “button”.`,
      },
      fix: { name: () => "Add text or an aria-label to icon-only buttons, for example aria-label=\"Open menu\"." },
    },
    "iframe-title": {
      title: "Embedded content titles",
      finding: {
        noFrames: () => "There is no embedded content (iframes) on the page.",
        pass: () => "All embedded content (maps, videos) has a title.",
        missing: (p, f) => `${f.n(p.count, ["embedded element (map, video) has", "embedded elements (maps, videos) have"])} no title, so screen reader users do not know what it is.`,
      },
      fix: { missing: () => 'Add a title to each iframe, for example title="Map to our salon" or title="Video: how we work".' },
    },
    pagespeed: {
      title: "PageSpeed Insights",
      finding: {
        off: () => "Not measured. Set AWNING_PSI_KEY to a free PageSpeed Insights API key to add Google's Lighthouse score and Core Web Vitals.",
        unavailable: (p) => `PageSpeed Insights did not respond: ${p.message}`,
        pass: (p) => `Google's Lighthouse gives the page ${p.performance}/100 on mobile${p.lcp !== null ? `. The main content appears after ${p.lcp} s` : ""}.`,
        slow: (p) =>
          `Google's Lighthouse gives the page ${p.performance}/100 on mobile${p.lcp !== null ? `. The main content appears after ${p.lcp} s (good is under 2.5 s)` : ""}${p.cls !== null && Number(p.cls) > 0.1 ? `, and the layout shifts while loading (${p.cls}, good is under 0.1)` : ""}${p.inp ? `. Real visitors wait ${p.inp} ms for the page to react to a tap (good is under 200 ms)` : ""}.`,
      },
      fix: { slow: () => "Start with the biggest image on the first screen: compress it, serve it as WebP and do not lazy-load it. Then remove scripts that are not needed, and reserve space for images and embeds so the layout does not jump." },
    },
    "browser-scan": {
      title: "Browser accessibility scan",
      finding: {
        pass: () => "A scan in a real browser (axe-core) found no accessibility problems, including colour contrast.",
        unavailable: (p) =>
          p.reason === "missing"
            ? "The browser scan did not run because Playwright is not installed. Run: npm i -D playwright axe-core && npx playwright install chromium"
            : `The browser scan did not run: ${p.message}`,
        issues: (p, f) =>
          `A scan in a real browser (axe-core) found ${f.n(p.count, ["type of problem", "types of problems"])}${p.severe ? `, ${p.severe} of them serious` : ""}${p.contrast ? `, including ${f.n(p.contrast, ["element", "elements"])} with too little colour contrast` : ""}: ${p.rules.join("; ")}.`,
      },
      fix: { issues: () => "Fix the listed problems, starting with the serious ones. Run the audit with --browser --json to see every rule and the number of affected elements." },
    },
  },
}
