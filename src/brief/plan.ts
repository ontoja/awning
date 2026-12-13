import type { Lang } from "../core/types.ts"
import { sitePlanSchema } from "./types.ts"
import type { Brief, Industry, SitePlan, SitePlanPage, SitePlanSection } from "./types.ts"

type L = Record<Lang, string>
const t = (en: string, pl: string): L => ({ en, pl })

const OFFER_PAGE: Partial<Record<Industry, { slug: L; name: L }>> = {
  food: { slug: t("menu", "menu"), name: t("Menu", "Menu") },
  lodging: { slug: t("rooms", "pokoje"), name: t("Rooms", "Pokoje") },
  fitness: { slug: t("classes", "zajecia"), name: t("Classes", "Zajęcia") },
  retail: { slug: t("products", "produkty"), name: t("Products", "Produkty") },
}

const PAGE = {
  home: { slug: "", name: t("Home", "Strona główna") },
  services: { slug: t("services", "uslugi"), name: t("Services", "Usługi") },
  pricing: { slug: t("pricing", "cennik"), name: t("Prices", "Cennik") },
  about: { slug: t("about", "o-nas"), name: t("About us", "O nas") },
  gallery: { slug: t("work", "realizacje"), name: t("Our work", "Realizacje") },
  reviews: { slug: t("reviews", "opinie"), name: t("Reviews", "Opinie") },
  faq: { slug: t("faq", "pytania"), name: t("FAQ", "Najczęstsze pytania") },
  blog: { slug: t("news", "aktualnosci"), name: t("News", "Aktualności") },
  careers: { slug: t("careers", "praca"), name: t("Careers", "Praca") },
  contact: { slug: t("contact", "kontakt"), name: t("Contact", "Kontakt") },
  privacy: { slug: t("privacy-policy", "polityka-prywatnosci"), name: t("Privacy policy", "Polityka prywatności") },
}

const S = {
  hero: t("Hero: what you do, where, and one clear call to action (call or book).", "Hero: co robicie, gdzie i jedno wyraźne wezwanie do działania (zadzwoń albo umów się)."),
  why: t("Why choose us: three or four concrete reasons, based on what makes the business different.", "Dlaczego my: trzy lub cztery konkretne powody, oparte na tym, co wyróżnia firmę."),
  servicesTeaser: t("Main services: short cards with a link to the full list.", "Główne usługi: krótkie karty z linkiem do pełnej listy."),
  reviews: t("Reviews: three real customer reviews, ideally from Google, with names.", "Opinie: trzy prawdziwe opinie klientów, najlepiej z Google, z imionami."),
  area: t("Where we work: city and area served, map or list of towns.", "Gdzie działamy: miasto i obszar działania, mapa albo lista miejscowości."),
  cta: t("Call to action: phone number as a tap-to-call link, opening hours, booking or contact button.", "Wezwanie do działania: telefon jako klikalny link, godziny otwarcia, przycisk rezerwacji lub kontaktu."),
  serviceItem: t("One service: what it is, who it is for, what the customer gets, price if public.", "Jedna usługa: co to jest, dla kogo, co klient dostaje, cena, jeśli ma być publiczna."),
  priceTable: t("Price list grouped by category, with a note on what affects the price.", "Cennik pogrupowany w kategorie, z informacją, od czego zależy cena."),
  story: t("Our story: who runs the business, since when, and why.", "Nasza historia: kto prowadzi firmę, od kiedy i dlaczego."),
  team: t("Team: photo, name and speciality of each person.", "Zespół: zdjęcie, imię i specjalizacja każdej osoby."),
  trust: t("Trust: qualifications, certificates, insurance, years of experience.", "Zaufanie: uprawnienia, certyfikaty, ubezpieczenie, lata doświadczenia."),
  gallery: t("Gallery of real work, each photo with a short caption.", "Galeria prawdziwych realizacji, każde zdjęcie z krótkim podpisem."),
  faq: t("Five to eight questions customers really ask, with short answers.", "Pięć do ośmiu pytań, które klienci naprawdę zadają, z krótkimi odpowiedziami."),
  blog: t("List of posts. Plan the first three posts around common customer questions.", "Lista wpisów. Zaplanuj pierwsze trzy wpisy wokół częstych pytań klientów."),
  careers: t("Open positions, what it is like to work here, how to apply.", "Otwarte stanowiska, jak się tu pracuje, jak aplikować."),
  contactDetails: t("Name, address, phone and email exactly as in the Google Business Profile, opening hours.", "Nazwa, adres, telefon i e-mail dokładnie jak w Profilu Firmy w Google, godziny otwarcia."),
  contactForm: t("Short contact form (name, phone or email, message) with a consent note and a link to the privacy policy.", "Krótki formularz (imię, telefon lub e-mail, wiadomość) z informacją o przetwarzaniu danych i linkiem do polityki prywatności."),
  map: t("Map with directions and parking information.", "Mapa z dojazdem i informacją o parkingu."),
  privacy: t("Privacy policy: data controller, what data the form and analytics collect, why, how long, and the user's rights.", "Polityka prywatności: administrator danych, jakie dane zbiera formularz i analityka, po co, jak długo i jakie prawa ma użytkownik."),
  booking: t("Booking: embedded booking widget or a clear button to the booking system.", "Rezerwacja: osadzony widżet rezerwacji albo wyraźny przycisk do systemu rezerwacji."),
}

const sec = (id: string, heading: string, purpose: L, lang: Lang): SitePlanSection => ({ id, heading, purpose: purpose[lang] })

function clip(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).trim()}…`
}

function seoTitle(parts: (string | undefined)[], name: string, max = 60): string {
  const joined = parts.filter(Boolean).join(" ")
  const head = joined ? joined[0].toUpperCase() + joined.slice(1) : joined
  const full = head ? `${head} – ${name}` : name
  if (full.length <= max) return full
  if (head && head.length <= max) return head
  return clip(full, max)
}

const wants = (brief: Brief, ...keys: string[]) => keys.some((k) => brief.pages.includes(k) || brief.features.includes(k))

export function buildSitePlan(brief: Brief): SitePlan {
  const lang = brief.lang
  const name = brief.business.name ?? (lang === "pl" ? "Firma" : "Business")
  const city = brief.business.city ?? brief.business.areaServed?.split(/[,;]/)[0]?.trim()
  const what = brief.business.type ?? brief.services[0]?.name
  const services = brief.services.map((s) => s.name)
  const firstServices = services.slice(0, 3).join(", ")
  const offer = OFFER_PAGE[brief.industry]
  const pages: SitePlanPage[] = []
  const add = (key: keyof typeof PAGE | "offer", sections: SitePlanSection[], title: string, description: string) => {
    const def = key === "offer" ? offer ?? { slug: PAGE.services.slug, name: PAGE.services.name } : PAGE[key]
    const slug = typeof def.slug === "string" ? def.slug : def.slug[lang]
    pages.push({ slug: `/${slug}`, name: def.name[lang], seoTitle: title, seoDescription: clip(description, 155), sections })
  }
  const inCity = city ? (lang === "pl" ? ` (${city})` : ` in ${city}`) : ""

  const home = [sec("hero", lang === "pl" ? "Główny nagłówek" : "Hero", S.hero, lang), sec("why", lang === "pl" ? "Dlaczego my" : "Why us", S.why, lang)]
  if (services.length) home.push(sec("services", lang === "pl" ? "Usługi" : "Services", S.servicesTeaser, lang))
  if (wants(brief, "reviews") || brief.goals.includes("trust")) home.push(sec("reviews", lang === "pl" ? "Opinie" : "Reviews", S.reviews, lang))
  if (brief.business.areaServed || city) home.push(sec("area", lang === "pl" ? "Gdzie działamy" : "Where we work", S.area, lang))
  if (wants(brief, "booking")) home.push(sec("booking", lang === "pl" ? "Rezerwacja" : "Booking", S.booking, lang))
  home.push(sec("cta", lang === "pl" ? "Kontakt" : "Get in touch", S.cta, lang))
  add(
    "home",
    home,
    seoTitle([what, city], name),
    `${name}${what ? ` – ${what}` : ""}${inCity}.${firstServices ? ` ${firstServices}.` : ""}${brief.business.phone ? ` ${lang === "pl" ? "Zadzwoń" : "Call"}: ${brief.business.phone}.` : ""}`,
  )

  if (services.length || wants(brief, "services")) {
    const items = (services.length ? services : [lang === "pl" ? "Usługa" : "Service"]).slice(0, 12).map((s, i) => sec(`service-${i + 1}`, s, S.serviceItem, lang))
    const offerName = offer?.name[lang] ?? PAGE.services.name[lang]
    add("offer", [...items, sec("cta", lang === "pl" ? "Kontakt" : "Get in touch", S.cta, lang)], seoTitle([offerName, city], name), `${offerName}: ${firstServices || name}${inCity}.`)
  }
  if (wants(brief, "pricing")) add("pricing", [sec("prices", lang === "pl" ? "Cennik" : "Prices", S.priceTable, lang), sec("cta", lang === "pl" ? "Kontakt" : "Get in touch", S.cta, lang)], seoTitle([PAGE.pricing.name[lang], city], name), `${PAGE.pricing.name[lang]} – ${name}${inCity}.${firstServices ? ` ${firstServices}.` : ""}`)
  if (wants(brief, "about", "team") || !brief.pages.length) {
    const about = [sec("story", lang === "pl" ? "Nasza historia" : "Our story", S.story, lang)]
    if (wants(brief, "team") || brief.industryAnswers.team || brief.industryAnswers.specialists || brief.industryAnswers.trainers) about.push(sec("team", lang === "pl" ? "Zespół" : "Team", S.team, lang))
    if (["trades", "health", "professional", "auto"].includes(brief.industry)) about.push(sec("trust", lang === "pl" ? "Uprawnienia i doświadczenie" : "Qualifications and experience", S.trust, lang))
    add("about", about, seoTitle([PAGE.about.name[lang]], name), `${PAGE.about.name[lang]}: ${name}${inCity}. ${brief.differentiators ? clip(brief.differentiators, 100) : ""}`.trim())
  }
  if (wants(brief, "gallery") || brief.goals.includes("portfolio")) add("gallery", [sec("gallery", PAGE.gallery.name[lang], S.gallery, lang)], seoTitle([PAGE.gallery.name[lang], city], name), `${PAGE.gallery.name[lang]} – ${name}${inCity}.`)
  if (brief.pages.includes("reviews")) add("reviews", [sec("reviews", PAGE.reviews.name[lang], S.reviews, lang)], seoTitle([PAGE.reviews.name[lang]], name), `${PAGE.reviews.name[lang]} – ${name}.`)
  if (wants(brief, "faq")) add("faq", [sec("faq", PAGE.faq.name[lang], S.faq, lang)], seoTitle([PAGE.faq.name[lang]], name), `${PAGE.faq.name[lang]} – ${name}${inCity}.`)
  if (wants(brief, "blog")) add("blog", [sec("posts", PAGE.blog.name[lang], S.blog, lang)], seoTitle([PAGE.blog.name[lang]], name), `${PAGE.blog.name[lang]} – ${name}.`)
  if (wants(brief, "careers") || brief.goals.includes("hiring")) add("careers", [sec("jobs", PAGE.careers.name[lang], S.careers, lang)], seoTitle([PAGE.careers.name[lang], city], name), `${PAGE.careers.name[lang]} – ${name}${inCity}.`)
  const contact = [sec("details", lang === "pl" ? "Dane kontaktowe" : "Contact details", S.contactDetails, lang)]
  if (wants(brief, "form") || brief.goals.includes("enquiries") || !brief.features.length) contact.push(sec("form", lang === "pl" ? "Formularz" : "Contact form", S.contactForm, lang))
  if (wants(brief, "map") || brief.business.address) contact.push(sec("map", lang === "pl" ? "Dojazd" : "Directions", S.map, lang))
  add("contact", contact, seoTitle([PAGE.contact.name[lang], city], name), `${PAGE.contact.name[lang]}: ${name}${brief.business.address ? `, ${brief.business.address}` : inCity}${brief.business.phone ? `, ${brief.business.phone}` : ""}.`)
  add("privacy", [sec("policy", PAGE.privacy.name[lang], S.privacy, lang)], seoTitle([PAGE.privacy.name[lang]], name), `${PAGE.privacy.name[lang]} – ${name}.`)

  const status = (value: string | undefined, have: string[], need: string[]) => (value && have.includes(value) ? "have" : value && need.includes(value) ? "need" : "unknown") as "have" | "need" | "unknown"
  const assets: SitePlan["assets"] = [
    { item: lang === "pl" ? "Logo" : "Logo", status: status(brief.branding, ["full", "logo"], ["none"]) },
    { item: lang === "pl" ? "Zdjęcia (lokal, zespół, realizacje)" : "Photos (place, team, work)", status: status(brief.assets.photos, ["pro", "phone"], ["need"]) },
    { item: lang === "pl" ? "Teksty (szkice w tym planie do akceptacji klienta)" : "Texts (drafts in this plan, for the client to approve)", status: status(brief.assets.texts, ["have"], ["help"]) },
    { item: lang === "pl" ? "Domena" : "Domain", status: brief.business.domain ? "have" : "unknown" },
    { item: lang === "pl" ? "Profil Firmy w Google (dostęp)" : "Google Business Profile access", status: "unknown" },
    { item: lang === "pl" ? "Opinie klientów do pokazania" : "Customer reviews to show", status: "unknown" },
  ]
  if (brief.industry === "food") assets.push({ item: lang === "pl" ? "Aktualne menu" : "Current menu", status: brief.industryAnswers.menu ? "have" : "need" })
  if (wants(brief, "pricing")) assets.push({ item: lang === "pl" ? "Aktualny cennik" : "Current price list", status: brief.services.some((s) => s.price) ? "have" : "need" })
  if (pages.some((p) => p.sections.some((s) => s.id === "team"))) assets.push({ item: lang === "pl" ? "Zdjęcia i opisy zespołu" : "Team photos and bios", status: "unknown" })

  const QUESTION: Record<string, L> = {
    "business.name": t("What is the exact business name?", "Jaka jest dokładna nazwa firmy?"),
    "business.description": t("What does the business do, in 2–3 sentences?", "Czym zajmuje się firma, w 2–3 zdaniach?"),
    "business.city": t("Which city and area does the business serve?", "Jakie miasto i obszar obsługuje firma?"),
    "business.phone": t("Which phone number and email should be on the site?", "Jaki telefon i e-mail mają być na stronie?"),
    goals: t("What should the website achieve (calls, bookings, enquiries)?", "Co strona ma osiągnąć (telefony, rezerwacje, zapytania)?"),
    audience: t("Who are the typical customers?", "Kim są typowi klienci?"),
    services: t("What are the main services, and should prices be public?", "Jakie są główne usługi i czy ceny mają być publiczne?"),
    differentiators: t("Why do customers choose this business over competitors?", "Dlaczego klienci wybierają tę firmę, a nie konkurencję?"),
    tone: t("Should the site sound friendly, professional or premium?", "Czy strona ma brzmieć przyjaźnie, profesjonalnie czy elegancko?"),
    "assets.photos": t("Are there photos of the place, team and work, or is a photo session needed?", "Czy są zdjęcia lokalu, zespołu i realizacji, czy potrzebna jest sesja?"),
  }
  const openQuestions = brief.missing.map((key) => QUESTION[key]?.[lang] ?? key)

  const notes: string[] = []
  if (brief.tone) notes.push(lang === "pl" ? `Ton tekstów: ${brief.tone}.` : `Tone of voice: ${brief.tone}.`)
  if (brief.features.includes("click-to-call") || brief.goals.includes("calls")) notes.push(lang === "pl" ? "Na telefonach przyklejony przycisk „Zadzwoń”." : "Sticky call button on phones.")
  const bookingTool = brief.industryAnswers.booking ?? brief.industryAnswers.reservations
  if (wants(brief, "booking") || bookingTool) notes.push(lang === "pl" ? `Rezerwacje: ${bookingTool ?? "do ustalenia, który system"}.` : `Booking: ${bookingTool ?? "booking system to be decided"}.`)
  if (brief.features.includes("multilingual")) notes.push(lang === "pl" ? "Strona w więcej niż jednym języku: ustal języki i kto tłumaczy." : "More than one language: agree on languages and who translates.")
  if (brief.styleLikes.length) notes.push(`${lang === "pl" ? "Inspiracje" : "Inspiration"}: ${brief.styleLikes.join(", ")}`)
  if (brief.styleDislikes) notes.push(`${lang === "pl" ? "Unikać" : "Avoid"}: ${brief.styleDislikes}`)
  if (brief.deadline) notes.push(`${lang === "pl" ? "Termin" : "Deadline"}: ${brief.deadline}`)
  notes.push(lang === "pl" ? "Lokalne SEO: po zebraniu danych uruchom awning init i awning seo schema." : "Local SEO: once the details are confirmed, run awning init and awning seo schema.")

  return sitePlanSchema.parse({ version: 1, lang, business: name, pages, assets, openQuestions, notes })
}

const HEAD = {
  en: { plan: "Site plan", pages: "Pages", seo: "SEO", title: "Title", description: "Description", assets: "Materials to collect", have: "have", need: "needed", unknown: "to confirm", questions: "Open questions for the client", notes: "Notes", draft: "Draft" },
  pl: { plan: "Plan strony", pages: "Podstrony", seo: "SEO", title: "Tytuł", description: "Opis", assets: "Materiały do zebrania", have: "jest", need: "brak", unknown: "do potwierdzenia", questions: "Pytania do klienta", notes: "Uwagi", draft: "Szkic" },
} as const

export function sitePlanToMarkdown(plan: SitePlan): string {
  const h = HEAD[plan.lang]
  const out = [`# ${h.plan}: ${plan.business}`, "", `## ${h.pages}`, "", ...plan.pages.map((p) => `- \`${p.slug}\` ${p.name}`)]
  for (const page of plan.pages) {
    out.push("", `## ${page.name} (\`${page.slug}\`)`, "", `- **${h.seo} ${h.title.toLowerCase()}:** ${page.seoTitle}`, `- **${h.seo} ${h.description.toLowerCase()}:** ${page.seoDescription}`)
    for (const section of page.sections) {
      out.push("", `### ${section.heading}`, "", `_${section.purpose}_`)
      if (section.copy) out.push("", section.copy)
    }
  }
  out.push("", `## ${h.assets}`, "", ...plan.assets.map((a) => `- [${a.status === "have" ? "x" : " "}] ${a.item} (${h[a.status]})`))
  if (plan.openQuestions.length) out.push("", `## ${h.questions}`, "", ...plan.openQuestions.map((q) => `- ${q}`))
  if (plan.notes.length) out.push("", `## ${h.notes}`, "", ...plan.notes.map((n) => `- ${n}`))
  return `${out.join("\n")}\n`
}
