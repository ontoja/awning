import type { AuditResult, Lang } from "../core/types.ts"

export type ChecklistItem = { id: string; text: string; status: "done" | "todo" | "check" }

type T = Record<Lang, string>
const t = (en: string, pl: string): T => ({ en, pl })

const AUTO: [string, string[], T][] = [
  ["https", ["https", "http-redirect"], t("The site works on https:// and http:// redirects to it", "Strona działa na https://, a http:// przekierowuje na https://")],
  ["mobile", ["viewport", "responsive"], t("The site works on phones", "Strona działa na telefonach")],
  ["seo-basics", ["title", "meta-description", "h1", "lang"], t("Every page has a title, description and main heading", "Każda podstrona ma tytuł, opis i główny nagłówek")],
  ["indexing", ["indexing", "robots-txt"], t("Search engines are allowed to index the site", "Wyszukiwarki mogą indeksować stronę")],
  ["sitemap", ["sitemap"], t("A sitemap is published", "Mapa strony (sitemap) jest opublikowana")],
  ["local-business", ["local-business"], t("Business details are marked up for Google (schema.org)", "Dane firmy są oznaczone dla Google (schema.org)")],
  ["contact", ["phone", "tel-link", "email-or-form"], t("Phone and email or a form are easy to find", "Telefon i e-mail albo formularz są łatwe do znalezienia")],
  ["privacy", ["privacy-policy", "trackers", "form-consent"], t("Privacy policy, cookie consent and form notices are in place", "Polityka prywatności, zgoda na cookies i informacje przy formularzach są na miejscu")],
  ["favicon", ["favicon"], t("The site has an icon for browser tabs and phones", "Strona ma ikonę w karcie przeglądarki i na telefonie")],
  ["accessibility", ["form-labels", "link-names", "button-names", "img-alt"], t("Forms, links, buttons and images are readable for screen readers", "Formularze, linki, przyciski i obrazki są czytelne dla czytników ekranu")],
]

const MANUAL: [string, T][] = [
  ["search-console", t("Site added to Google Search Console and the sitemap submitted", "Strona dodana do Google Search Console, a mapa strony zgłoszona")],
  ["gbp", t("Google Business Profile links to the new site, with the same name, address and phone", "Profil Firmy w Google linkuje do nowej strony, z tą samą nazwą, adresem i telefonem")],
  ["forms", t("Every form was tested and the messages arrive", "Każdy formularz przetestowany, a wiadomości dochodzą")],
  ["analytics", t("Analytics set up, loading only after cookie consent", "Analityka ustawiona i ładuje się dopiero po zgodzie na cookies")],
  ["access", t("The client has the logins for the domain, hosting and any services", "Klient ma dostęp do domeny, hostingu i pozostałych usług")],
  ["backup", t("A backup of the site exists, and renewals of the domain and hosting are in the calendar", "Jest kopia zapasowa strony, a odnowienie domeny i hostingu jest w kalendarzu")],
]

export function launchChecklist(after: AuditResult, lang: Lang): ChecklistItem[] {
  const status = new Map(after.checks.map((c) => [c.id, c.status]))
  const items: ChecklistItem[] = AUTO.map(([id, checks, text]) => {
    const states = checks.map((c) => status.get(c)).filter((s) => s !== undefined)
    const bad = states.some((s) => s === "fail" || s === "warn")
    const skipped = states.length === 0 || states.every((s) => s === "info")
    return { id, text: text[lang], status: bad ? "todo" : skipped ? "check" : "done" }
  })
  for (const [id, text] of MANUAL) items.push({ id, text: text[lang], status: "check" })
  return items
}
