import type { Lang } from "../core/types.ts"
import type { Industry } from "./types.ts"

export type Text = Record<Lang, string>
export type Option = { value: string; label: Text }
export type QuestionKind = "text" | "textarea" | "choice" | "multi" | "email" | "tel" | "url"
export type Question = { id: string; kind: QuestionKind; label: Text; help?: Text; options?: Option[]; required?: boolean }
export type Section = { id: string; title: Text; intro?: Text; industry?: Industry; questions: Question[] }

const t = (en: string, pl: string): Text => ({ en, pl })
const o = (value: string, en: string, pl: string): Option => ({ value, label: t(en, pl) })

export const INDUSTRY_LABEL: Record<Industry, Text> = {
  food: t("Restaurant, café or bakery", "Restauracja, kawiarnia lub piekarnia"),
  beauty: t("Hair, beauty or wellness", "Fryzjer, uroda lub wellness"),
  health: t("Health: dentist, clinic, physio, vet", "Zdrowie: dentysta, przychodnia, fizjoterapia, weterynarz"),
  trades: t("Trades: plumber, electrician, builder", "Usługi domowe: hydraulik, elektryk, remonty"),
  auto: t("Car services", "Motoryzacja"),
  professional: t("Professional services: law, accounting, consulting", "Usługi profesjonalne: prawo, księgowość, doradztwo"),
  lodging: t("Hotel, guest house or B&B", "Hotel, pensjonat lub apartamenty"),
  fitness: t("Gym, fitness or sport", "Siłownia, fitness lub sport"),
  retail: t("Shop or store", "Sklep"),
  other: t("Something else", "Coś innego"),
}

export const COMMON_SECTIONS: Section[] = [
  {
    id: "about",
    title: t("About the business", "O firmie"),
    intro: t("The basics that go on every page of the website.", "Podstawowe dane, które będą na każdej podstronie."),
    questions: [
      { id: "name", kind: "text", required: true, label: t("Business name, exactly as on your sign", "Nazwa firmy, dokładnie jak na szyldzie") },
      { id: "industry", kind: "choice", required: true, label: t("What kind of business is it?", "Czym zajmuje się firma?"), options: (Object.keys(INDUSTRY_LABEL) as Industry[]).map((k) => ({ value: k, label: INDUSTRY_LABEL[k] })) },
      { id: "type", kind: "text", label: t("In your own words, what type of business? (for example: barber shop, family dentist)", "Własnymi słowami: jaki to rodzaj firmy? (np. barber, stomatologia rodzinna)") },
      { id: "description", kind: "textarea", required: true, label: t("What do you do, in 2–3 sentences?", "Czym się zajmujecie, w 2–3 zdaniach?") },
      { id: "city", kind: "text", required: true, label: t("City or town", "Miasto") },
      { id: "address", kind: "text", label: t("Full address (leave empty if customers don't visit you)", "Pełny adres (zostaw puste, jeśli klienci do was nie przychodzą)") },
      { id: "areaServed", kind: "text", label: t("Area you serve (towns, districts or radius)", "Obszar działania (miejscowości, dzielnice albo promień w km)") },
      { id: "phone", kind: "tel", label: t("Phone number for customers", "Telefon dla klientów") },
      { id: "email", kind: "email", label: t("Email for customers", "E-mail dla klientów") },
      { id: "hours", kind: "textarea", label: t("Opening hours", "Godziny otwarcia"), help: t("For example: Mon–Fri 9–17, Sat 10–14, Sun closed", "Np. pon–pt 9–17, sob 10–14, niedz nieczynne") },
      { id: "social", kind: "textarea", label: t("Links to Facebook, Instagram, Google Maps or other profiles (one per line)", "Linki do Facebooka, Instagrama, Map Google lub innych profili (każdy w nowej linii)") },
    ],
  },
  {
    id: "goals",
    title: t("Goals and customers", "Cele i klienci"),
    questions: [
      {
        id: "goals",
        kind: "multi",
        required: true,
        label: t("What should the website do for you?", "Co strona ma dla was robić?"),
        options: [
          o("calls", "Bring more phone calls", "Przynosić więcej telefonów"),
          o("bookings", "Bring bookings or appointments", "Przynosić rezerwacje lub wizyty"),
          o("enquiries", "Bring enquiries through a form", "Przynosić zapytania przez formularz"),
          o("visits", "Bring people to the shop or office", "Przyprowadzać ludzi do lokalu"),
          o("trust", "Look professional and build trust", "Budować zaufanie i profesjonalny wizerunek"),
          o("portfolio", "Show our work", "Pokazywać nasze realizacje"),
          o("hiring", "Help with hiring", "Pomagać w rekrutacji"),
        ],
      },
      { id: "goalsOther", kind: "text", label: t("Anything else the website should achieve?", "Coś jeszcze, co strona ma osiągnąć?") },
      { id: "audience", kind: "textarea", required: true, label: t("Who are your typical customers?", "Kim są wasi typowi klienci?"), help: t("Age, where they live, what they need, how they find you now", "Wiek, skąd są, czego potrzebują, jak was teraz znajdują") },
      { id: "differentiators", kind: "textarea", required: true, label: t("Why do customers choose you over others?", "Dlaczego klienci wybierają was, a nie konkurencję?") },
      { id: "competitors", kind: "textarea", label: t("Competitors or similar businesses (names or links, one per line)", "Konkurencja lub podobne firmy (nazwy albo linki, każda w nowej linii)") },
    ],
  },
  {
    id: "offer",
    title: t("Services and prices", "Usługi i ceny"),
    questions: [
      {
        id: "services",
        kind: "textarea",
        required: true,
        label: t("Your main services or products, one per line", "Główne usługi lub produkty, każda w nowej linii"),
        help: t("Add a price if you want it on the site, for example: Men's haircut – $30", "Dopisz cenę, jeśli ma być na stronie, np. Strzyżenie męskie – 60 zł"),
      },
    ],
  },
  {
    id: "look",
    title: t("Look and feel", "Wygląd i styl"),
    questions: [
      {
        id: "tone",
        kind: "choice",
        label: t("How should the website sound?", "Jak strona ma brzmieć?"),
        options: [
          o("friendly", "Friendly and warm", "Przyjaźnie i ciepło"),
          o("professional", "Professional and calm", "Profesjonalnie i spokojnie"),
          o("premium", "Premium and elegant", "Elegancko, premium"),
          o("bold", "Bold and energetic", "Wyraziście i z energią"),
          o("simple", "Simple and down to earth", "Prosto i konkretnie"),
        ],
      },
      { id: "styleLikes", kind: "textarea", label: t("Websites you like (links, one per line) and what you like about them", "Strony, które wam się podobają (linki, każda w nowej linii), i co w nich lubicie") },
      { id: "styleDislikes", kind: "textarea", label: t("Anything you don't want on the website?", "Czego nie chcecie na stronie?") },
      {
        id: "branding",
        kind: "choice",
        label: t("Do you have a logo and brand colours?", "Czy macie logo i kolory firmowe?"),
        options: [o("full", "Yes, logo and colours", "Tak, logo i kolory"), o("logo", "Only a logo", "Tylko logo"), o("none", "No, we need help", "Nie, potrzebujemy pomocy")],
      },
    ],
  },
  {
    id: "site",
    title: t("The website", "Strona"),
    questions: [
      {
        id: "pages",
        kind: "multi",
        label: t("Which pages do you want?", "Jakie podstrony chcecie?"),
        options: [
          o("services", "Services", "Usługi"),
          o("pricing", "Prices", "Cennik"),
          o("about", "About us", "O nas"),
          o("team", "Team", "Zespół"),
          o("gallery", "Gallery or portfolio", "Galeria lub realizacje"),
          o("reviews", "Reviews", "Opinie"),
          o("faq", "FAQ", "Najczęstsze pytania"),
          o("blog", "Blog or news", "Blog lub aktualności"),
          o("careers", "Careers", "Praca"),
          o("contact", "Contact", "Kontakt"),
        ],
      },
      {
        id: "features",
        kind: "multi",
        label: t("What should the website have?", "Co ma mieć strona?"),
        options: [
          o("form", "Contact form", "Formularz kontaktowy"),
          o("booking", "Online booking", "Rezerwacje online"),
          o("map", "Map with directions", "Mapa z dojazdem"),
          o("reviews", "Google reviews", "Opinie z Google"),
          o("click-to-call", "Big call button on phones", "Duży przycisk „Zadzwoń” na telefonie"),
          o("multilingual", "More than one language", "Więcej niż jeden język"),
          o("newsletter", "Newsletter sign-up", "Zapis na newsletter"),
        ],
      },
      { id: "existingSite", kind: "url", label: t("Current website, if you have one", "Obecna strona, jeśli jest") },
      { id: "domain", kind: "text", label: t("Do you own a domain? Which one?", "Czy macie domenę? Jaką?") },
      { id: "deadline", kind: "text", label: t("When do you need the website?", "Na kiedy potrzebujecie strony?") },
    ],
  },
  {
    id: "materials",
    title: t("Materials", "Materiały"),
    questions: [
      {
        id: "photos",
        kind: "choice",
        label: t("Photos", "Zdjęcia"),
        options: [o("pro", "We have professional photos", "Mamy profesjonalne zdjęcia"), o("phone", "We have phone photos", "Mamy zdjęcia z telefonu"), o("need", "We need photos", "Potrzebujemy zdjęć")],
      },
      { id: "texts", kind: "choice", label: t("Texts", "Teksty"), options: [o("have", "We will write them", "Napiszemy sami"), o("help", "We need help writing them", "Potrzebujemy pomocy z tekstami")] },
      { id: "notes", kind: "textarea", label: t("Anything else we should know?", "Coś jeszcze, co powinniśmy wiedzieć?") },
    ],
  },
]

export const INDUSTRY_SECTIONS: Section[] = [
  {
    id: "industry-food",
    industry: "food",
    title: t("Food and drinks", "Jedzenie i napoje"),
    questions: [
      { id: "menu", kind: "textarea", label: t("Where is your menu? (paste it, add a link, or say you will send a PDF)", "Gdzie jest menu? (wklej je, dodaj link albo napisz, że wyślecie PDF)") },
      { id: "reservations", kind: "text", label: t("How do guests book a table? (phone, a booking system, not at all)", "Jak goście rezerwują stolik? (telefon, system rezerwacji, wcale)") },
      { id: "delivery", kind: "text", label: t("Delivery or takeaway, and through which apps?", "Dowóz lub wynos, i przez jakie aplikacje?") },
      { id: "dietary", kind: "text", label: t("Vegetarian, vegan or gluten-free options?", "Opcje wegetariańskie, wegańskie lub bezglutenowe?") },
      { id: "events", kind: "text", label: t("Private events, catering or special offers?", "Imprezy okolicznościowe, catering albo oferty specjalne?") },
    ],
  },
  {
    id: "industry-beauty",
    industry: "beauty",
    title: t("Salon details", "Szczegóły salonu"),
    questions: [
      { id: "booking", kind: "text", label: t("How do clients book? (Fresha, Booksy, Treatwell, phone, Instagram)", "Jak klienci się umawiają? (Booksy, Fresha, Moment, telefon, Instagram)") },
      { id: "team", kind: "textarea", label: t("Team members to show, with their specialities", "Osoby z zespołu do pokazania i ich specjalizacje") },
      { id: "beforeAfter", kind: "text", label: t("Can we show before and after photos?", "Czy możemy pokazać zdjęcia przed i po?") },
      { id: "products", kind: "text", label: t("Product brands you use or sell", "Marki kosmetyków, których używacie lub które sprzedajecie") },
    ],
  },
  {
    id: "industry-health",
    industry: "health",
    title: t("Practice details", "Szczegóły gabinetu"),
    questions: [
      { id: "specialists", kind: "textarea", label: t("Specialists to show, with their qualifications", "Specjaliści do pokazania i ich kwalifikacje") },
      { id: "insurance", kind: "text", label: t("Insurance or public health plans you accept", "Czy przyjmujecie na NFZ lub w ramach ubezpieczeń?") },
      { id: "booking", kind: "text", label: t("How do patients book? (phone, online system)", "Jak pacjenci się umawiają? (telefon, ZnanyLekarz, inny system)") },
      { id: "firstVisit", kind: "textarea", label: t("What should a patient know before the first visit?", "Co pacjent powinien wiedzieć przed pierwszą wizytą?") },
      { id: "emergency", kind: "text", label: t("Do you handle urgent cases?", "Czy przyjmujecie w nagłych przypadkach?") },
    ],
  },
  {
    id: "industry-trades",
    industry: "trades",
    title: t("Jobs and service area", "Zlecenia i obszar działania"),
    questions: [
      { id: "jobs", kind: "textarea", label: t("Typical jobs you want more of", "Typowe zlecenia, których chcecie więcej") },
      { id: "emergency", kind: "text", label: t("Emergency or 24/7 call-outs?", "Wyjazdy awaryjne lub całodobowe?") },
      { id: "quotes", kind: "text", label: t("Free quotes or inspections?", "Darmowa wycena lub oględziny?") },
      { id: "qualifications", kind: "text", label: t("Licences, certificates, insurance or guarantees", "Uprawnienia, certyfikaty, ubezpieczenie lub gwarancja") },
      { id: "portfolio", kind: "text", label: t("Photos of finished jobs you can share?", "Czy macie zdjęcia wykonanych prac?") },
    ],
  },
  {
    id: "industry-auto",
    industry: "auto",
    title: t("Car services", "Usługi motoryzacyjne"),
    questions: [
      { id: "brands", kind: "text", label: t("Car makes you specialise in", "Marki, w których się specjalizujecie") },
      { id: "extras", kind: "text", label: t("Courtesy car, pick-up, waiting room?", "Auto zastępcze, odbiór auta, poczekalnia?") },
      { id: "booking", kind: "text", label: t("How do customers book a slot?", "Jak klienci umawiają termin?") },
      { id: "warranty", kind: "text", label: t("Warranty on repairs or parts?", "Gwarancja na naprawy lub części?") },
    ],
  },
  {
    id: "industry-professional",
    industry: "professional",
    title: t("Practice areas", "Zakres usług"),
    questions: [
      { id: "areas", kind: "textarea", label: t("Practice areas or specialisms", "Specjalizacje lub obszary praktyki") },
      { id: "qualifications", kind: "text", label: t("Qualifications, memberships, years of experience", "Uprawnienia, członkostwa, lata doświadczenia") },
      { id: "consultation", kind: "text", label: t("Free first consultation? Online meetings?", "Darmowa pierwsza konsultacja? Spotkania online?") },
      { id: "languages", kind: "text", label: t("Languages you work in", "Języki, w których pracujecie") },
      { id: "clients", kind: "text", label: t("Client types (individuals, companies, industries)", "Rodzaje klientów (osoby prywatne, firmy, branże)") },
    ],
  },
  {
    id: "industry-lodging",
    industry: "lodging",
    title: t("Stay details", "Szczegóły pobytu"),
    questions: [
      { id: "rooms", kind: "textarea", label: t("Room types and prices", "Rodzaje pokoi i ceny") },
      { id: "amenities", kind: "text", label: t("Amenities (parking, breakfast, pets, Wi-Fi)", "Udogodnienia (parking, śniadania, zwierzęta, Wi-Fi)") },
      { id: "booking", kind: "text", label: t("Booking: direct, Booking.com, Airbnb?", "Rezerwacje: bezpośrednio, Booking.com, Airbnb?") },
      { id: "nearby", kind: "text", label: t("Attractions nearby", "Atrakcje w okolicy") },
    ],
  },
  {
    id: "industry-fitness",
    industry: "fitness",
    title: t("Classes and memberships", "Zajęcia i karnety"),
    questions: [
      { id: "classes", kind: "textarea", label: t("Classes or schedule", "Zajęcia lub grafik") },
      { id: "memberships", kind: "textarea", label: t("Memberships and prices", "Karnety i ceny") },
      { id: "trainers", kind: "text", label: t("Trainers to show", "Trenerzy do pokazania") },
      { id: "trial", kind: "text", label: t("Free trial or first visit offer?", "Darmowe wejście próbne lub oferta na start?") },
    ],
  },
  {
    id: "industry-retail",
    industry: "retail",
    title: t("Products", "Produkty"),
    questions: [
      { id: "categories", kind: "textarea", label: t("Product categories and brands", "Kategorie produktów i marki") },
      { id: "online", kind: "text", label: t("Do you want to sell online, or only show products?", "Chcecie sprzedawać online, czy tylko pokazać produkty?") },
      { id: "delivery", kind: "text", label: t("Delivery, click and collect, returns?", "Dostawa, odbiór osobisty, zwroty?") },
    ],
  },
]

export const ALL_SECTIONS = [...COMMON_SECTIONS, ...INDUSTRY_SECTIONS]

export const answerKey = (section: Section, question: Question) => (section.industry ? `${section.industry}.${question.id}` : question.id)

export function questionMap(): Map<string, { question: Question; section: Section }> {
  const map = new Map<string, { question: Question; section: Section }>()
  for (const section of ALL_SECTIONS) for (const question of section.questions) map.set(answerKey(section, question), { question, section })
  return map
}
