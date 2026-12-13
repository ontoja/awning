import type { Lang } from "../core/types.ts"
import type { BusinessProfile } from "./profile.ts"
import { internationalPhone } from "./schema.ts"

const ITEMS = {
  en: [
    ["Claim and verify", "Claim the profile at business.google.com and finish verification (postcard, phone, email or video)."],
    ["Primary category", "Pick the most specific primary category, then up to 9 secondary ones for other services."],
    ["Name", "Use the real business name as on the sign, with no keywords or city added. Keyword stuffing can get the profile suspended."],
    ["Address and area", "Use exactly the same address as on the website. Businesses that visit customers hide the address and set a service area instead."],
    ["Phone and website", "Use the same phone number as on the website, and link the website's home page."],
    ["Hours", "Set regular hours and add special hours before every public holiday."],
    ["Services and description", "List the services with short descriptions and write a 750-character description of what you do and where."],
    ["Photos", "Add a logo, a cover photo, the outside (so people recognise it), the inside, the team and real work. Add new photos every month."],
    ["Reviews", "Share the review link with every happy customer, and reply to every review, including the negative ones, within a few days."],
    ["Posts and Q&A", "Publish a post about offers, news or recent work at least once a month, and answer questions in the Q&A section."],
    ["Website link back", "Link the Google Business Profile from the website (map or Get directions button) and keep the website's NAP identical."],
  ],
  pl: [
    ["Przejęcie i weryfikacja", "Przejmij profil na business.google.com i dokończ weryfikację (kartka pocztowa, telefon, e-mail albo film)."],
    ["Kategoria główna", "Wybierz najbardziej szczegółową kategorię główną, a potem do 9 dodatkowych dla pozostałych usług."],
    ["Nazwa", "Wpisz prawdziwą nazwę firmy jak na szyldzie, bez słów kluczowych i miasta. Za upychanie słów kluczowych Google może zawiesić profil."],
    ["Adres i obszar", "Wpisz dokładnie ten sam adres co na stronie. Firmy, które dojeżdżają do klientów, ukrywają adres i ustawiają obszar działania."],
    ["Telefon i strona", "Podaj ten sam numer telefonu co na stronie i link do strony głównej."],
    ["Godziny", "Ustaw stałe godziny i dodawaj godziny specjalne przed każdym świętem."],
    ["Usługi i opis", "Dodaj listę usług z krótkimi opisami i opis firmy do 750 znaków: co robicie i gdzie."],
    ["Zdjęcia", "Dodaj logo, zdjęcie w tle, budynek z zewnątrz (żeby klienci go rozpoznali), wnętrze, zespół i prawdziwe realizacje. Nowe zdjęcia co miesiąc."],
    ["Opinie", "Wysyłaj link do opinii każdemu zadowolonemu klientowi i odpowiadaj na każdą opinię, także negatywną, w ciągu kilku dni."],
    ["Wpisy i pytania", "Publikuj wpis o ofercie, nowościach albo realizacjach co najmniej raz w miesiącu i odpowiadaj na pytania klientów."],
    ["Link ze strony", "Podlinkuj Profil Firmy w Google ze strony (mapa albo przycisk Wyznacz trasę) i trzymaj na stronie identyczne dane NAP."],
  ],
} as const

const HEAD = {
  en: { title: "Google Business Profile checklist", data: "Use exactly these details" },
  pl: { title: "Lista kontrolna Profilu Firmy w Google", data: "Wpisz dokładnie te dane" },
} as const

export function gbpChecklist(lang: Lang = "en", profile?: BusinessProfile | null): string {
  const lines = [`# ${HEAD[lang].title}`, ""]
  ITEMS[lang].forEach(([title, body], i) => lines.push(`${i + 1}. [ ] **${title}.** ${body}`))
  if (profile) {
    const data = [
      profile.name,
      profile.address?.street ? [profile.address.street, [profile.address.postalCode, profile.address.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") : null,
      profile.phone ? internationalPhone(profile.phone, profile.address?.country) : null,
      profile.url ?? null,
    ].filter(Boolean)
    if (data.length) lines.push("", `${HEAD[lang].data}:`, "", ...data.map((d) => `- ${d}`))
  }
  return lines.join("\n")
}
