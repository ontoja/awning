import type { Catalog } from "./types.ts"

const CHARS = ["znak", "znaki", "znaków"] as const
const FILES = ["plik", "pliki", "plików"] as const
const DAYS = ["dzień", "dni", "dni"] as const
const THIN = " Strona ma w kodzie bardzo mało tekstu (część treści może wczytywać się dopiero skryptem), więc mogłem coś przeoczyć."
const thin = (p: { thin?: unknown }) => (p.thin ? THIN : "")
const fixSsl =
  "Warto poprosić firmę hostingową albo osobę, która prowadzi stronę, o włączenie lub odnowienie certyfikatu SSL. U większości firm hostingowych jest darmowy (np. Let’s Encrypt)."

export const pl: Catalog = {
  lang: "pl",
  categories: {
    security: "Bezpieczeństwo",
    mobile: "Telefony",
    speed: "Szybkość",
    seo: "Widoczność w Google",
    contact: "Kontakt",
    privacy: "Prywatność",
    accessibility: "Dostępność",
  },
  grades: { good: "Dobra", medium: "Średnia", weak: "Słaba" },
  common: {
    notHttps: "Nie dotyczy, bo strona nie działa przez HTTPS.",
    skipped: "Nie udało się tego sprawdzić w wyznaczonym czasie.",
    thin: THIN,
    local: "Nie dotyczy, bo to lokalny serwer deweloperski.",
    browserOff: "Nie sprawdzone. Uruchom audyt z opcją --browser, żeby sprawdzić kontrast kolorów i inne problemy, które wymagają prawdziwej przeglądarki.",
  },
  summary: (grade, fails, warns, f) => {
    const problems = fails ? f.n(fails, ["wyraźny problem", "wyraźne problemy", "wyraźnych problemów"]) : ""
    const smaller = warns ? `${f.n(warns, ["rzecz", "rzeczy", "rzeczy"])} do poprawy` : ""
    const list = [problems, smaller].filter(Boolean).join(" i ") || "kilka rzeczy do poprawy"
    if (grade === "good") {
      if (!fails && !warns) return "Strona jest w bardzo dobrej formie i nie znalazłem w niej problemów."
      if (!fails) return "Strona jest w dobrej formie, do dopracowania zostały drobiazgi."
      return `Strona jest w dobrej formie, ale ma ${problems}, ${fails === 1 ? "który" : "które"} warto poprawić w pierwszej kolejności.`
    }
    if (grade === "medium") return `Strona działa, ale ma ${list}, a to może zniechęcać klientów i osłabiać jej widoczność w Google.`
    return `Strona ma ${list}, a to może kosztować ją klientów i widoczność w Google.`
  },
  failures: {
    invalid_url: "To nie wygląda na adres strony. Wpisz go w formie np. mojafirma.pl.",
    blocked: "Tego adresu nie mogę sprawdzić. Audyt działa tylko dla publicznych stron pod zwykłą domeną. Lokalny serwer sprawdzisz z opcją --allow-local.",
    unreachable: "Nie udało mi się połączyć z tą stroną. Sprawdź, czy adres jest poprawny i czy strona działa.",
    timeout: "Strona nie odpowiedziała w wyznaczonym czasie. Spróbuj ponownie za chwilę.",
    not_html: "Pod tym adresem nie ma zwykłej strony internetowej, tylko inny rodzaj pliku.",
    too_many_redirects: "Strona przekierowuje zbyt wiele razy, więc nie mogłem do niej dotrzeć. Przeglądarki też mogą mieć z nią problem.",
    engine: "Coś poszło nie tak podczas sprawdzania strony. Spróbuj ponownie za chwilę.",
    dns: "Nie mogę znaleźć tej domeny. Sprawdź, czy adres jest wpisany poprawnie.",
    tls: "Strona ma problem z certyfikatem bezpieczeństwa (SSL), więc nie mogłem się z nią połączyć.",
    redirectBlocked: "Strona przekierowuje na adres, którego nie mogę sprawdzić.",
    notHtmlType: (p) => `Pod tym adresem jest plik (${p.type || "nieznany"}), a nie zwykła strona internetowa.`,
    status404: (p) => `Pod tym adresem nie ma strony (błąd ${p.status}). Sprawdź, czy adres jest wpisany poprawnie.`,
    statusDenied: (p) => `Serwer strony nie wpuścił mojego narzędzia (kod ${p.status}). Niektóre strony blokują automatyczne sprawdzanie.`,
    statusServer: (p) => `Serwer strony zwraca błąd ${p.status}, więc nie mogłem jej sprawdzić. Spróbuj ponownie później.`,
    statusOther: (p) => `Strona zwróciła błąd ${p.status}, więc nie mogłem jej sprawdzić.`,
    edgeDown: "Serwer strony jest wyłączony albo nie odpowiada. Spróbuj ponownie później.",
    edgeUnreachable: "Serwer strony jest nieosiągalny. Spróbuj ponownie później.",
    edgeDns: "Domena nie wskazuje na działający serwer. Sprawdź, czy adres jest wpisany poprawnie.",
  },
  checks: {
    https: {
      title: "Bezpieczne połączenie (HTTPS)",
      finding: {
        pass: () => "Strona otwiera się przez szyfrowane połączenie HTTPS.",
        tls: () =>
          "Strona nie otwiera się przez HTTPS, bo jej certyfikat bezpieczeństwa (SSL) nie działa poprawnie. Przeglądarka może ostrzegać odwiedzających, że strona nie jest bezpieczna.",
        downgrade: () => "Adres z https:// przekierowuje z powrotem na niezabezpieczone połączenie http://. Przeglądarki oznaczają taką stronę jako „Niezabezpieczona”.",
        httpOnly: () => "Strona otwiera się tylko przez niezabezpieczone połączenie http://. Przeglądarki oznaczają taką stronę jako „Niezabezpieczona”.",
      },
      fix: { ssl: () => fixSsl },
    },
    "http-redirect": {
      title: "Przekierowanie z http na https",
      finding: {
        pass: () => "Adres z http:// od razu przekierowuje na bezpieczną wersję z https://.",
        noHttp: () => "Adres z http:// nie odpowiedział, więc nie było czego przekierowywać.",
        indirect: () => "Adres z http:// przekierowuje, ale najpierw na inny adres bez szyfrowania, a nie od razu na https://.",
        servesHttp: () =>
          "Adres z http:// otwiera stronę bez szyfrowania, zamiast przekierować na https://. Część odwiedzających i Google może trafiać na niezabezpieczoną wersję.",
        error: (p) => `Adres z http:// zwraca błąd ${p.status}, zamiast przekierować na https://.`,
      },
      fix: {
        indirect: () => "Warto, żeby przekierowanie z http:// prowadziło od razu na adres z https://, bez kroków pośrednich.",
        redirect: () => "Warto ustawić na serwerze stałe przekierowanie (301) z http:// na https://. Zrobi to firma hostingowa albo osoba, która prowadzi stronę.",
      },
    },
    "mixed-content": {
      title: "Wszystkie elementy przez HTTPS",
      finding: {
        pass: () => "Wszystkie obrazki, skrypty i style ładują się przez bezpieczne połączenie.",
        active: (p, f) =>
          `Na stronie ${f.word(p.total, ["jest", "są", "jest"])} ${f.n(p.total, ["element ładowany", "elementy ładowane", "elementów ładowanych"])} przez niezabezpieczone http://${p.example ? ` (np. z ${p.example})` : ""}. Przeglądarka może je zablokować albo oznaczyć stronę jako niezabezpieczoną.`,
        passive: (p, f) =>
          `Na stronie ${f.word(p.total, ["jest", "są", "jest"])} ${f.n(p.total, ["obrazek ładowany", "obrazki ładowane", "obrazków ładowanych"])} przez http://${p.example ? ` (np. z ${p.example})` : ""}. Przeglądarka spróbuje pobrać je bezpiecznie, ale jeśli się nie uda, nie pokaże ich.`,
      },
      fix: {
        active: () => "Warto zmienić w treści i ustawieniach strony adresy tych plików z http:// na https://.",
        passive: () => "Warto zmienić adresy tych obrazków z http:// na https://.",
      },
    },
    hsts: {
      title: "Wymuszanie HTTPS (HSTS)",
      finding: {
        pass: () => "Serwer każe przeglądarkom zawsze łączyć się ze stroną bezpiecznie (nagłówek HSTS).",
        missing: () => "Serwer nie wysyła nagłówka HSTS, który każe przeglądarkom zawsze używać HTTPS. To dodatkowe zabezpieczenie, a nie poważny błąd.",
      },
      fix: { missing: () => "Można poprosić firmę hostingową albo osobę, która prowadzi stronę, o włączenie nagłówka Strict-Transport-Security." },
    },
    viewport: {
      title: "Dopasowanie do ekranu telefonu",
      finding: {
        missing: () => "W kodzie strony brakuje znacznika viewport. Bez niego telefon pokazuje stronę jak pomniejszoną wersję komputerową, z drobnym tekstem.",
        fixed: (p) => `Strona ma na sztywno ustawioną szerokość ${p.width} px, więc telefon pokazuje ją jak pomniejszoną wersję komputerową.`,
        noDeviceWidth: () => "Strona ma znacznik viewport, ale bez ustawienia width=device-width, więc telefon może źle dobrać jej szerokość.",
        noZoom: () => "Strona dopasowuje się do ekranu telefonu, ale blokuje powiększanie palcami. Osobom ze słabszym wzrokiem trudno będzie przeczytać tekst.",
        pass: () => "Strona każe telefonowi dopasować się do szerokości ekranu (znacznik viewport).",
      },
      fix: {
        missing: () =>
          'Warto dodać w sekcji <head> znacznik <meta name="viewport" content="width=device-width, initial-scale=1">. Jeśli strona jest stara, może też wymagać przebudowy na wersję mobilną.',
        fixed: () => "Warto zmienić znacznik viewport na width=device-width, initial-scale=1 i sprawdzić, czy układ strony dopasowuje się do telefonu.",
        noDeviceWidth: () => "Warto ustawić znacznik viewport na width=device-width, initial-scale=1.",
        noZoom: () => "Warto usunąć ze znacznika viewport ustawienia user-scalable=no i maximum-scale.",
      },
    },
    responsive: {
      title: "Układ dopasowany do telefonu",
      finding: {
        pass: (p) => {
          const signal =
            p.kind === "builder" ? `platforma ${p.name}` : p.kind === "media" ? "reguły dla różnych szerokości ekranu" : p.kind === "wpBlocks" ? "bloki WordPressa" : p.name
          return `W kodzie strony widać elementy układu dopasowanego do telefonu (${signal}).`
        },
        external: () => "Style strony są w osobnych plikach, których nie sprawdzałem, więc nie mogę potwierdzić, że układ dopasowuje się do telefonu.",
        noSigns: () => "Nie widzę w kodzie oznak, że układ strony dopasowuje się do telefonu.",
      },
      fix: {
        noSigns: () =>
          "Warto otworzyć stronę na telefonie i sprawdzić, czy nie trzeba jej przewijać na boki. Jeśli trzeba, potrzebna jest wersja responsywna, czyli taka, która sama dopasowuje się do ekranu.",
      },
    },
    "fixed-width": {
      title: "Szerokość dopasowana do ekranu",
      finding: {
        tables: (p) => `Strona jest zbudowana z tabel o stałej szerokości ${p.width} px, typowych dla starych stron. Na telefonie trzeba ją przewijać na boki albo powiększać.`,
        elements: (p) => `Część elementów strony ma sztywną szerokość (${p.width} px), większą niż ekran telefonu. Na telefonie może to wymagać przewijania na boki.`,
        pass: () => "W kodzie strony nie widać elementów o sztywnej szerokości większej niż ekran telefonu.",
      },
      fix: {
        width: () => "Warto poprosić osobę, która prowadzi stronę, o zamianę stałych szerokości na elastyczne albo o przebudowę układu tak, żeby dopasowywał się do ekranu.",
      },
    },
    "tel-link": {
      title: "Klikalny numer telefonu",
      finding: {
        pass: () => "Numer telefonu jest klikalny, więc na telefonie wystarczy go dotknąć, żeby zadzwonić.",
        notTappable: (p) => `Numer telefonu (${p.phone}) jest na stronie, ale nie da się go kliknąć. Na telefonie klient musi go przepisać ręcznie.`,
        noPhone: () => "Nie znalazłem numeru telefonu, więc nie było czego sprawdzić.",
      },
      fix: { notTappable: (p) => `Warto zamienić numer w odnośnik typu tel:, np. <a href="tel:${p.href}">${p.phone}</a>.` },
    },
    ttfb: {
      title: "Czas odpowiedzi serwera",
      finding: {
        pass: (p, f) => `Serwer odpowiedział po ${f.seconds(p.ms)}. To dobry wynik.`,
        slow: (p, f) => `Serwer odpowiedział po ${f.seconds(p.ms)}. To trochę za długo, odwiedzający dłużej czekają na pierwszy widok strony.`,
        verySlow: (p, f) => `Serwer odpowiedział dopiero po ${f.seconds(p.ms)}. Część odwiedzających może zamknąć stronę, zanim się otworzy.`,
      },
      fix: {
        slow: () => "Warto sprawdzić, czy hosting nie jest przeciążony, i włączyć pamięć podręczną strony (cache). Przy WordPressie pomaga wtyczka do cache.",
        verySlow: () => "Warto przenieść stronę na szybszy hosting albo włączyć pamięć podręczną strony (cache). Przy WordPressie często pomaga wtyczka do cache.",
      },
    },
    "html-size": {
      title: "Waga kodu strony",
      finding: {
        truncated: (p, f) => `Sam kod HTML strony (bez obrazków) waży ponad ${f.size(p.bytes)}. To bardzo dużo, zwłaszcza na telefonie.`,
        pass: (p, f) => `Kod HTML strony waży ${f.size(p.bytes)}. To lekka strona.`,
        large: (p, f) => `Kod HTML strony waży ${f.size(p.bytes)}, więcej niż zwykle. Na słabszym internecie w telefonie strona może otwierać się wolniej.`,
        huge: (p, f) => `Sam kod HTML strony (bez obrazków) waży ${f.size(p.bytes)}. To bardzo dużo, zwłaszcza na telefonie.`,
      },
      fix: { heavy: () => "Warto sprawdzić, czy w kodzie strony nie ma zbędnych wtyczek, wklejonych skryptów albo obrazków osadzonych bezpośrednio w kodzie." },
    },
    compression: {
      title: "Kompresja przesyłanych danych",
      finding: {
        pass: (p) => `Serwer kompresuje stronę (${p.encoding}), więc przesyła mniej danych.`,
        tiny: () => "Strona jest tak mała, że kompresja nie ma znaczenia.",
        missing: () => "Serwer nie zgłosił kompresji strony (gzip ani brotli), więc może przesyłać więcej danych, niż trzeba.",
      },
      fix: { missing: () => "Warto poprosić firmę hostingową o włączenie kompresji gzip lub brotli. Zwykle to jedno ustawienie." },
    },
    "render-blocking": {
      title: "Pliki blokujące wyświetlanie",
      finding: {
        none: () => "Przeglądarka nie musi czekać na dodatkowe pliki, zanim pokaże treść strony.",
        few: (p, f) => `Przeglądarka czeka tylko na ${f.n(p.count, FILES)}, zanim pokaże treść strony. To rozsądna liczba.`,
        many: (p, f) => `Przeglądarka musi pobrać ${f.n(p.count, FILES)} (style: ${p.styles}, skrypty: ${p.scripts}), zanim pokaże cokolwiek na ekranie.`,
      },
      fix: {
        many: () => "Warto połączyć pliki stylów i opóźnić ładowanie skryptów (atrybut defer). Przy WordPressie pomaga wtyczka optymalizująca, np. Autoptimize.",
      },
    },
    "lazy-images": {
      title: "Wczytywanie obrazków na żądanie",
      finding: {
        few: () => "Na stronie jest mało obrazków, więc to nie ma znaczenia.",
        pass: (p) => `${p.lazy} z ${p.total} obrazków wczytuje się dopiero wtedy, gdy odwiedzający do nich przewinie.`,
        some: (p) => `Tylko ${p.lazy} z ${p.total} obrazków wczytuje się na żądanie, reszta pobiera się od razu, także ta na dole strony.`,
        none: (p) => `Żaden z ${p.total} obrazków nie wczytuje się na żądanie, więc przeglądarka pobiera wszystkie od razu, także te na dole strony.`,
      },
      fix: { lazy: () => 'Warto dodać do obrazków poniżej pierwszego ekranu atrybut loading="lazy". Nowsze wersje WordPressa robią to same.' },
    },
    "image-dimensions": {
      title: "Wymiary obrazków",
      finding: {
        noImages: () => "Na stronie nie ma obrazków w kodzie HTML.",
        pass: (p) => `${p.sized} z ${p.total} obrazków ma podane wymiary, więc treść nie przeskakuje podczas wczytywania.`,
        none: (p) =>
          `${p.total === 1 ? "Jedyny obrazek na stronie nie ma" : `Żaden z ${p.total} obrazków nie ma`} podanych wymiarów. Bez nich treść strony może przeskakiwać podczas wczytywania.`,
        some: (p) => `Tylko ${p.sized} z ${p.total} obrazków ma podane wymiary. Bez nich treść strony może przeskakiwać podczas wczytywania.`,
      },
      fix: { size: () => "Warto dodać do obrazków atrybuty width i height z ich rzeczywistymi wymiarami." },
    },
    "image-formats": {
      title: "Nowoczesne formaty obrazków",
      finding: {
        unknown: () => "Adresy obrazków nie zdradzają ich formatu, więc nie mogłem tego ocenić.",
        few: () => "Na stronie jest za mało obrazków, żeby to ocenić.",
        pass: () => "Obrazki są w nowoczesnych formatach (WebP lub AVIF) albo serwuje je platforma, która sama je optymalizuje.",
        some: (p) => `Tylko ${p.modern} z ${p.total} obrazków jest w nowoczesnym formacie (WebP lub AVIF), reszta to JPG lub PNG.`,
        none: (p) =>
          p.legacy >= 5
            ? `Wszystkie sprawdzone obrazki (${p.legacy}) to pliki JPG lub PNG, a nie lżejsze WebP lub AVIF.`
            : `Obrazki na stronie (${p.legacy}) to pliki JPG lub PNG, a nie lżejsze WebP lub AVIF.`,
      },
      fix: { webp: () => "Warto zapisać zdjęcia w formacie WebP. Przy tej samej jakości takie pliki są zwykle wyraźnie mniejsze." },
    },
    "asset-cache": {
      title: "Pamięć podręczna przeglądarki",
      finding: {
        noAsset: () => "Nie sprawdziłem tego, bo strona nie ma własnych plików stylów lub skryptów albo nie udało się ich pobrać.",
        pass: (p, f) => `Pliki strony przeglądarka może trzymać u siebie przez ${f.n(p.days, DAYS)}, więc przy kolejnej wizycie strona otwiera się szybciej.`,
        short: (p, f) =>
          `Pliki strony przeglądarka może trzymać u siebie tylko przez ${p.days >= 1 ? f.n(p.days, DAYS) : f.n(p.hours, ["godzinę", "godziny", "godzin"])}, więc przy kolejnych wizytach często pobiera je od nowa.`,
        revalidate: () =>
          "Pliki strony nie mają ustawionego czasu przechowywania w przeglądarce, więc przy kolejnych wizytach przeglądarka musi sprawdzać na serwerze, czy się nie zmieniły.",
        none: () => "Pliki strony nie mają ustawionego przechowywania w przeglądarce, więc przy każdej wizycie są pobierane od nowa.",
      },
      fix: {
        cache: () =>
          "Warto poprosić firmę hostingową albo osobę, która prowadzi stronę, o ustawienie nagłówków Cache-Control dla plików CSS, JS i obrazków (np. na rok).",
      },
    },
    redirects: {
      title: "Przekierowania",
      finding: {
        none: () => "Adres otwiera się od razu, bez przekierowań.",
        one: () => "Adres otwiera się po jednym przekierowaniu. To normalne.",
        many: (p) => `Zanim strona się otworzy, adres przekierowuje ${p.count} razy. Każde przekierowanie to dodatkowe czekanie.`,
      },
      fix: { chain: () => "Warto ustawić jedno przekierowanie prosto na docelowy adres strony (z https://, z www lub bez)." },
    },
    title: {
      title: "Tytuł strony",
      finding: {
        missing: () => "Strona nie ma tytułu. To on pokazuje się jako niebieski link w wynikach Google i na karcie przeglądarki.",
        generic: (p, f) => `Tytuł strony to ${f.quote(p.title)}. Nic nie mówi o firmie ani o tym, czym się zajmuje.`,
        short: (p, f) => `Tytuł strony (${f.quote(p.title)}) jest bardzo krótki. Google pokazuje go jako link w wynikach wyszukiwania, więc warto, żeby mówił więcej.`,
        long: (p, f) => `Tytuł strony ma ${f.n(p.length, CHARS)}, więc Google utnie go w wynikach wyszukiwania.`,
        pass: (p, f) => `Tytuł strony: ${f.quote(p.title)} (${f.n(p.length, CHARS)}).`,
      },
      fix: {
        describe: () => "Warto ustawić tytuł, który mówi, czym zajmuje się firma i gdzie działa, np. „Fryzjer Kraków Podgórze – Salon Ania”.",
        long: () => "Warto skrócić tytuł do około 60 znaków i zacząć go od najważniejszych słów.",
      },
    },
    "meta-description": {
      title: "Opis w wynikach Google",
      finding: {
        missing: () => "Strona nie ma opisu (meta description). Google sam wybierze fragment tekstu do wyników wyszukiwania, często przypadkowy.",
        short: (p, f) => `Opis strony ma tylko ${f.n(p.length, CHARS)}. Pokazuje się pod linkiem w Google, więc warto go rozwinąć.`,
        long: (p, f) => `Opis strony ma ${f.n(p.length, CHARS)}, więc Google go utnie.`,
        pass: (p, f) => `Strona ma opis do wyników Google (${f.n(p.length, CHARS)}).`,
      },
      fix: {
        write: () => "Warto dodać 1–2 zdania (do około 155 znaków) o tym, co firma oferuje, gdzie działa i jak się z nią skontaktować.",
        long: () => "Warto skrócić opis do około 155 znaków.",
      },
    },
    h1: {
      title: "Główny nagłówek (H1)",
      finding: {
        missing: () => "Strona nie ma głównego nagłówka (H1). Z niego Google i czytniki ekranu dowiadują się, o czym jest strona.",
        multiple: (p, f) =>
          `Strona ma ${f.n(p.count, ["główny nagłówek", "główne nagłówki", "głównych nagłówków"])} (H1). Najlepiej, żeby był jeden, który mówi, o czym jest strona.`,
        empty: () => "Główny nagłówek (H1) nie zawiera tekstu, np. jest w nim tylko logo. Google nie dowie się z niego, o czym jest strona.",
        pass: (p, f) => `Strona ma jeden główny nagłówek: ${f.quote(p.text)}.`,
      },
      fix: {
        missing: () => "Warto dodać jeden wyraźny nagłówek H1, np. „Mechanik samochodowy w Gdańsku”.",
        multiple: () => "Warto zostawić jeden nagłówek H1, a pozostałe zmienić na H2.",
        empty: () => "Warto wpisać w nagłówek H1 tekst, który mówi, czym zajmuje się firma.",
      },
    },
    lang: {
      title: "Język strony",
      finding: {
        missing: () => "Strona nie informuje przeglądarki, w jakim jest języku (atrybut lang). Może to mylić tłumacza w przeglądarce i czytniki ekranu.",
        mismatch: (p, f) =>
          `Strona ma ustawiony język ${f.quote(p.lang, 20)}, a treść jest ${p.content === "pl" ? "po polsku" : "po angielsku"}. Przeglądarka może proponować odwiedzającym tłumaczenie.`,
        pass: (p) => `Strona ma ustawiony język (${p.lang}).`,
      },
      fix: {
        missing: (p) => `Warto dodać do znacznika <html> atrybut lang="${p.suggested ?? "pl"}".`,
        mismatch: (p) => `Warto zmienić język strony na lang="${p.suggested}". W WordPressie to pole „Język witryny” w ustawieniach ogólnych.`,
      },
    },
    canonical: {
      title: "Główny adres strony (canonical)",
      finding: {
        missing: () => "Strona nie wskazuje swojego głównego adresu (link canonical). Google może traktować różne wersje adresu jako osobne strony.",
        otherDomain: (p) => `Główny adres wskazany w kodzie prowadzi do innej domeny (${p.host}). Google może pokazywać w wynikach tamtą stronę zamiast tej.`,
        pass: () => "Strona wskazuje Google swój główny adres.",
      },
      fix: {
        missing: () => 'Warto dodać znacznik <link rel="canonical"> z głównym adresem strony. Robią to też wtyczki SEO, np. Yoast.',
        otherDomain: () => "Warto sprawdzić, czy to zamierzone. Zwykle główny adres powinien wskazywać tę samą stronę.",
      },
    },
    indexing: {
      title: "Widoczność dla Google",
      finding: {
        noindex: () => "Strona ma ustawiony zakaz pokazywania w Google (noindex). Dopóki ten zakaz jest włączony, nie pojawi się w wynikach wyszukiwania.",
        robotsBlock: () => "Plik robots.txt zabrania Google przeglądania całej strony (reguła Disallow: /).",
        pass: () => "Strona nie ma ustawionego zakazu pokazywania w Google.",
      },
      fix: {
        noindex: () => "Warto usunąć ustawienie noindex. W WordPressie to pole „Proś wyszukiwarki o nieindeksowanie witryny” w ustawieniach czytania.",
        robotsBlock: () => "Warto usunąć z pliku robots.txt regułę Disallow: / albo poprosić o to osobę, która prowadzi stronę.",
      },
    },
    "img-alt": {
      title: "Opisy obrazków",
      finding: {
        noImages: () => "Na stronie nie ma obrazków w kodzie HTML.",
        pass: (p) => `${p.withAlt} z ${p.total} obrazków ma opis (atrybut alt).`,
        some: (p) =>
          `Tylko ${p.withAlt} z ${p.total} obrazków ma opis (atrybut alt). Google nie wie, co jest na pozostałych, a osoby niewidome nie dowiedzą się, co przedstawiają.`,
        none: (p) =>
          `${p.total === 1 ? "Jedyny obrazek na stronie nie ma" : `Żaden z ${p.total} obrazków nie ma`} opisu (atrybut alt). Google nie wie, ${p.total === 1 ? "co przedstawia" : "co przedstawiają"}, a osoby niewidome też się tego nie dowiedzą.`,
      },
      fix: {
        alt: () => "Warto dodać do zdjęć krótkie opisy, np. „Wnętrze salonu fryzjerskiego”. W WordPressie to pole „Tekst alternatywny” w bibliotece mediów.",
      },
    },
    "open-graph": {
      title: "Podgląd linku w mediach społecznościowych",
      finding: {
        pass: () => "Strona ma ustawiony tytuł i obrazek do podglądu, gdy ktoś udostępni link na Facebooku czy w Messengerze.",
        partial: (p) => `Strona ma tylko część ustawień podglądu linku (brakuje ${p.missing === "image" ? "obrazka" : "tytułu"}), więc udostępniony link może wyglądać niepełnie.`,
        missing: () => "Strona nie ma znaczników Open Graph. Link udostępniony na Facebooku czy w Messengerze może pojawić się bez obrazka i z przypadkowym opisem.",
      },
      fix: { og: () => "Warto dodać znaczniki og:title, og:description i og:image. Wtyczki SEO, np. Yoast, robią to automatycznie." },
    },
    "local-business": {
      title: "Dane firmy dla Google",
      finding: {
        notLocal: (p) => `Strona ma w kodzie uporządkowane dane typu ${p.type}. To nie lokalna firma, więc adres i godziny otwarcia jej nie dotyczą.`,
        local: (p) => `Strona ma w kodzie uporządkowane dane firmy (${p.type}), z których Google może brać adres, godziny i telefon.`,
        orgWithAddress: (p) => `Strona ma w kodzie uporządkowane dane firmy (${p.type}) razem z adresem.`,
        orgOnly: (p) => `Strona ma w kodzie ogólne dane firmy (${p.type}), ale bez danych lokalnej firmy, takich jak adres i godziny otwarcia.`,
        missing: () =>
          "Strona nie ma w kodzie uporządkowanych danych firmy (schema.org). Takie dane pomagają Google pokazać adres, godziny i telefon przy wynikach wyszukiwania.",
      },
      fix: {
        schema: () =>
          "Warto dodać do kodu dane firmy w formacie schema.org (LocalBusiness) z nazwą, adresem, telefonem i godzinami otwarcia. Najprościej przez wtyczkę SEO albo gotowy fragment kodu.",
      },
    },
    "robots-txt": {
      title: "Plik robots.txt",
      finding: {
        unchecked: () => "Nie udało się sprawdzić pliku robots.txt.",
        blocksAll: () => "Plik robots.txt istnieje, ale blokuje całą stronę przed Google.",
        pass: () => "Strona ma plik robots.txt z instrukcjami dla wyszukiwarek.",
        serverError: (p) => `Serwer zwrócił błąd ${p.status} przy pliku robots.txt, więc nie mogłem go sprawdzić.`,
        missing: () => "Strona nie ma pliku robots.txt. To nie jest poważny błąd, ale ten plik podpowiada wyszukiwarkom, gdzie szukać podstron.",
      },
      fix: {
        blocksAll: () => "Warto usunąć z pliku robots.txt regułę Disallow: /.",
        missing: () => "Warto dodać prosty plik robots.txt z odnośnikiem do mapy strony. Wtyczki SEO robią to automatycznie.",
      },
    },
    sitemap: {
      title: "Mapa strony dla Google",
      finding: {
        pass: (p) => `Strona ma mapę strony (sitemap) dla wyszukiwarek${p.fromRobots ? ", wskazaną w pliku robots.txt" : ""}.`,
        inRobots: () => "Plik robots.txt wskazuje wyszukiwarkom mapę strony (sitemap).",
        unchecked: () => "Nie udało się sprawdzić mapy strony.",
        missing: () => "Nie znalazłem mapy strony (sitemap.xml). Ułatwia ona Google znalezienie wszystkich podstron.",
      },
      fix: { missing: () => "Warto dodać mapę strony i zgłosić ją w Google Search Console. Wtyczki SEO tworzą ją automatycznie." },
    },
    favicon: {
      title: "Ikonka strony (favicon)",
      finding: {
        pass: () => "Strona ma ikonkę, która pokazuje się na karcie przeglądarki i w wynikach Google.",
        unchecked: () => "W kodzie strony nie ma odnośnika do ikonki, a pliku /favicon.ico nie udało się sprawdzić.",
        missing: () => "Strona nie ma ikonki (favicon). Na karcie przeglądarki i w wynikach Google na telefonie pojawi się zwykła, pusta ikona.",
      },
      fix: { missing: () => "Warto dodać ikonkę z logo firmy. W WordPressie to „Ikona witryny” w ustawieniach wyglądu." },
    },
    phone: {
      title: "Numer telefonu",
      finding: {
        notLocal: (p) => `Nie dotyczy: strona opisuje ${p.type}, a nie lokalną firmę.`,
        pass: (p) => `Na stronie jest numer telefonu: ${p.phone}.`,
        missing: (p) =>
          p.thin ? `Nie znalazłem numeru telefonu.${THIN}` : "Na tej stronie nie znalazłem numeru telefonu. Klient, który chce szybko zadzwonić, może zrezygnować.",
        contactPage: () => "Na tej stronie nie znalazłem numeru telefonu. Jest odnośnik do podstrony z kontaktem, ale wiele osób chce zadzwonić od razu.",
      },
      fix: { show: () => "Warto umieścić numer telefonu w widocznym miejscu, najlepiej w nagłówku strony, i zrobić go klikalnym." },
    },
    "email-or-form": {
      title: "E-mail lub formularz kontaktowy",
      finding: {
        contactLink: () => "Strona ma link do strony kontaktowej. Dla strony, która nie jest lokalną firmą, to wystarczy.",
        both: (p) => `Na stronie jest adres e-mail (${p.email}) i formularz kontaktowy.`,
        email: (p) => `Na stronie jest adres e-mail: ${p.email}.`,
        form: () => "Na stronie jest formularz kontaktowy.",
        missing: (p) => (p.thin ? `Nie znalazłem adresu e-mail ani formularza.${THIN}` : "Na stronie nie znalazłem adresu e-mail ani formularza kontaktowego."),
        contactPage: () => "Na tej stronie nie ma adresu e-mail ani formularza, jest tylko odnośnik do podstrony z kontaktem.",
      },
      fix: { add: () => "Warto dodać adres e-mail albo prosty formularz, żeby klient mógł napisać o dowolnej porze." },
    },
    address: {
      title: "Adres firmy",
      finding: {
        notLocal: (p) => `Nie dotyczy: strona opisuje ${p.type}, a nie lokalną firmę.`,
        pass: (p) => `Na stronie jest adres: ${p.address}.`,
        inData: () => "Adres firmy jest w uporządkowanych danych w kodzie strony (schema.org).",
        missing: (p) => `Nie znalazłem na tej stronie adresu firmy.${thin(p)}`,
      },
      fix: { missing: () => "Jeśli klienci przyjeżdżają na miejsce, warto podać pełny adres z kodem pocztowym, najlepiej w stopce każdej podstrony." },
    },
    hours: {
      title: "Godziny otwarcia",
      finding: {
        notLocal: (p) => `Nie dotyczy: strona opisuje ${p.type}, a nie lokalną firmę.`,
        pass: () => "Na stronie jest informacja o godzinach otwarcia lub pracy.",
        missing: (p) => `Nie znalazłem na stronie godzin otwarcia.${thin(p)}`,
      },
      fix: { missing: () => "Jeśli firma przyjmuje klientów w określonych godzinach, warto je podać przy danych kontaktowych." },
    },
    map: {
      title: "Mapa dojazdu",
      finding: {
        notLocal: (p) => `Nie dotyczy: strona opisuje ${p.type}, a nie lokalną firmę.`,
        pass: () => "Na stronie jest mapa albo odnośnik do mapy dojazdu.",
        missing: (p) => `Nie znalazłem mapy ani odnośnika do Map Google.${thin(p)}`,
      },
      fix: { missing: () => "Jeśli klienci przyjeżdżają na miejsce, warto osadzić mapę albo dodać link do wizytówki firmy w Mapach Google." },
    },
    social: {
      title: "Media społecznościowe",
      finding: {
        pass: (p) => `Strona ma odnośniki do profili: ${p.profiles.join(", ")}.`,
        missing: (p) => `Nie znalazłem odnośników do profili firmy w mediach społecznościowych.${thin(p)}`,
      },
      fix: {
        missing: () =>
          "Jeśli firma ma profil na Facebooku lub Instagramie, warto dodać do niego odnośnik, np. w stopce. Klienci często sprawdzają tam zdjęcia i opinie.",
      },
    },
    copyright: {
      title: "Aktualność stopki",
      finding: {
        noYear: () => "Nie znalazłem roku przy informacji o prawach autorskich, więc nie było czego sprawdzić.",
        pass: (p) => `Przy informacji o prawach autorskich (©) jest aktualny rok (${p.year}).`,
        stale: (p) => `Przy informacji o prawach autorskich (©) widnieje rok ${p.year}. Odwiedzający mogą pomyśleć, że strona jest porzucona.`,
      },
      fix: { stale: () => "Warto zaktualizować rok w stopce albo ustawić go tak, żeby zmieniał się automatycznie." },
    },
    trackers: {
      title: "Narzędzia śledzące i zgoda na cookies",
      finding: {
        none: () => "Nie znalazłem na stronie narzędzi śledzących, takich jak Google Analytics czy Meta Pixel.",
        withConsent: (p) => `Strona używa narzędzi: ${p.trackers.join(", ")}. Ma też mechanizm zgody na pliki cookie (${p.tool}).`,
        unclear: (p) =>
          `Strona używa narzędzi: ${p.trackers.join(", ")}. W kodzie jest też element związany z plikami cookie, ale nie rozpoznałem, czy te narzędzia czekają na zgodę odwiedzającego. Takie narzędzia mogą wymagać wcześniejszej zgody.`,
        gtmOnly: () =>
          "Strona używa Google Tag Managera, a w kodzie nie znalazłem okienka zgody na pliki cookie. Okienko może być wczytywane przez sam Tag Manager, ale warto to sprawdzić.",
        noConsent: (p) =>
          `Strona używa narzędzi: ${p.trackers.join(", ")}, a w kodzie strony nie znalazłem okienka zgody na pliki cookie. Takie narzędzia mogą wymagać wcześniejszej zgody odwiedzających.`,
      },
      fix: {
        unclear: () => "Warto sprawdzić, czy narzędzia śledzące uruchamiają się dopiero po kliknięciu zgody, a nie od razu po wejściu na stronę.",
        gtmOnly: () => "Warto sprawdzić, czy przed uruchomieniem narzędzi śledzących pojawia się okienko zgody. Jeśli nie, warto je dodać.",
        banner: () =>
          "Warto dodać baner zgody na pliki cookie (np. Cookiebot, CookieYes albo Complianz), który wczytuje narzędzia śledzące dopiero po zgodzie, a jego ustawienia skonsultować z osobą znającą przepisy.",
      },
    },
    "privacy-policy": {
      title: "Polityka prywatności",
      finding: {
        pass: () => "Strona ma odnośnik do polityki prywatności.",
        collects: (p) =>
          `Nie znalazłem odnośnika do polityki prywatności, a strona ${p.collects === "form" ? "zbiera dane przez formularz" : "używa narzędzi śledzących"}. W takiej sytuacji informacja o przetwarzaniu danych może być wymagana.`,
        missing: (p) => `Nie znalazłem odnośnika do polityki prywatności.${thin(p)}`,
      },
      fix: { add: () => "Warto dodać stronę z polityką prywatności i link do niej w stopce. Treść najlepiej przygotować z kimś, kto zna RODO." },
    },
    "form-consent": {
      title: "Informacja przy formularzu",
      finding: {
        noForm: () => "Na stronie nie ma formularza, który zbiera dane osobowe.",
        pass: () => "Przy formularzu jest informacja o przetwarzaniu danych albo pole zgody.",
        missing: () =>
          "Formularz zbiera dane (np. e-mail albo wiadomość), a nie widzę przy nim informacji, kto i w jakim celu je przetwarza. Taka informacja może być wymagana.",
      },
      fix: { missing: () => "Warto dodać pod formularzem krótką informację o administratorze danych z linkiem do polityki prywatności." },
    },
    "form-labels": {
      title: "Etykiety pól formularza",
      finding: {
        noFields: () => "Na stronie nie ma pól formularza.",
        pass: (p, f) => `${p.total === 1 ? "Jedyne pole formularza ma" : `Wszystkie ${f.n(p.total, ["pole", "pola", "pól"])} formularza mają`} etykietę, którą czytnik ekranu może odczytać.`,
        missing: (p, f) =>
          `${p.missing} z ${f.n(p.total, ["pola", "pól", "pól"])} formularza nie ma etykiety${p.placeholderOnly ? `, a ${p.placeholderOnly} opiera się tylko na podpowiedzi w polu, która znika podczas pisania i nie zawsze jest odczytywana` : ""}. Osoba korzystająca z czytnika ekranu nie będzie wiedziała, co wpisać.`,
      },
      fix: { label: () => 'Warto dodać do każdego pola widoczną etykietę <label for="id-pola"> albo umieścić pole wewnątrz <label>. Atrybut aria-label tylko wtedy, gdy widoczna etykieta naprawdę się nie mieści.' },
    },
    "heading-order": {
      title: "Kolejność nagłówków",
      finding: {
        few: () => "Na stronie jest za mało nagłówków, żeby sprawdzić ich kolejność.",
        pass: (p, f) => `${f.n(p.count, ["nagłówek ma", "nagłówki mają", "nagłówków ma"])} logiczną kolejność, bez pominiętych poziomów.`,
        skipped: (p) => `Nagłówki pomijają poziom (po H${p.from} od razu jest H${p.to}). Osoby z czytnikiem ekranu poruszają się po nagłówkach i mogą pomyśleć, że czegoś brakuje.`,
      },
      fix: { order: () => "Warto używać poziomów nagłówków po kolei (H1, potem H2, potem H3), a ich wielkość ustawiać w CSS, a nie wyborem poziomu." },
    },
    "link-names": {
      title: "Tekst linków",
      finding: {
        noLinks: () => "Na stronie nie ma linków.",
        pass: (p, f) => `${p.total === 1 ? "Jedyny link ma" : `Wszystkie ${f.n(p.total, ["link", "linki", "linków"])} mają`} tekst albo opis.`,
        unnamed: (p, f) =>
          `${f.n(p.count, ["link nie ma", "linki nie mają", "linków nie ma"])} tekstu ani opisu${p.example ? ` (np. ${f.quote(p.example, 50)})` : ""}, zwykle to ikonka albo obrazek bez opisu. Czytnik ekranu odczyta je tylko jako „link”.`,
      },
      fix: { name: () => "Warto dodać do linku widoczny tekst, opis (alt) obrazka w środku albo atrybut aria-label, np. „Profil na Facebooku”." },
    },
    "button-names": {
      title: "Tekst przycisków",
      finding: {
        noButtons: () => "Na stronie nie ma przycisków.",
        pass: (p, f) => `${p.total === 1 ? "Jedyny przycisk ma" : `Wszystkie ${f.n(p.total, ["przycisk", "przyciski", "przycisków"])} mają`} tekst albo opis.`,
        unnamed: (p, f) =>
          `${f.n(p.count, ["przycisk nie ma", "przyciski nie mają", "przycisków nie ma"])} tekstu ani opisu, zwykle to sama ikonka, np. menu albo zamknięcie. Czytnik ekranu odczyta je tylko jako „przycisk”.`,
      },
      fix: { name: () => "Warto dodać do przycisków z samą ikonką tekst albo atrybut aria-label, np. aria-label=\"Otwórz menu\"." },
    },
    "iframe-title": {
      title: "Tytuły osadzonych elementów",
      finding: {
        noFrames: () => "Na stronie nie ma osadzonych elementów (iframe).",
        pass: () => "Wszystkie osadzone elementy (mapy, filmy) mają tytuł.",
        missing: (p, f) => `${f.n(p.count, ["osadzony element (mapa, film) nie ma", "osadzone elementy (mapy, filmy) nie mają", "osadzonych elementów (map, filmów) nie ma"])} tytułu, więc osoba z czytnikiem ekranu nie wie, co to jest.`,
      },
      fix: { missing: () => 'Warto dodać do każdego iframe tytuł, np. title="Mapa dojazdu do salonu" albo title="Film: jak pracujemy".' },
    },
    pagespeed: {
      title: "PageSpeed Insights",
      finding: {
        off: () => "Nie mierzone. Ustaw AWNING_PSI_KEY z darmowym kluczem API PageSpeed Insights, żeby dodać wynik Lighthouse od Google i Core Web Vitals.",
        unavailable: (p) => `PageSpeed Insights nie odpowiedział: ${p.message}`,
        pass: (p) => `Lighthouse od Google daje stronie ${p.performance}/100 na telefonie${p.lcp !== null ? `. Główna treść pojawia się po ${p.lcp} s` : ""}.`,
        slow: (p) =>
          `Lighthouse od Google daje stronie ${p.performance}/100 na telefonie${p.lcp !== null ? `. Główna treść pojawia się po ${p.lcp} s (dobrze to poniżej 2,5 s)` : ""}${p.cls !== null && Number(p.cls) > 0.1 ? `, a układ strony przeskakuje podczas ładowania (${p.cls}, dobrze to poniżej 0,1)` : ""}${p.inp ? `. Prawdziwi użytkownicy czekają ${p.inp} ms na reakcję strony po dotknięciu (dobrze to poniżej 200 ms)` : ""}.`,
      },
      fix: { slow: () => "Warto zacząć od największego obrazka na pierwszym ekranie: skompresować go, zapisać jako WebP i nie ładować go leniwie. Potem usunąć zbędne skrypty i zarezerwować miejsce na obrazki i osadzone elementy, żeby układ nie skakał." },
    },
    "browser-scan": {
      title: "Skan dostępności w przeglądarce",
      finding: {
        pass: () => "Skan w prawdziwej przeglądarce (axe-core) nie znalazł problemów z dostępnością, także z kontrastem kolorów.",
        unavailable: (p) =>
          p.reason === "missing"
            ? "Skan w przeglądarce się nie uruchomił, bo nie ma zainstalowanego Playwright. Uruchom: npm i -D playwright axe-core && npx playwright install chromium"
            : `Skan w przeglądarce się nie uruchomił: ${p.message}`,
        issues: (p, f) =>
          `Skan w prawdziwej przeglądarce (axe-core) znalazł ${f.n(p.count, ["rodzaj problemu", "rodzaje problemów", "rodzajów problemów"])}${p.severe ? `, w tym ${p.severe} poważnych` : ""}${p.contrast ? `, m.in. ${f.n(p.contrast, ["element", "elementy", "elementów"])} ze zbyt słabym kontrastem kolorów` : ""}: ${p.rules.join("; ")}.`,
      },
      fix: { issues: () => "Warto poprawić wymienione problemy, zaczynając od poważnych. Pełną listę reguł i liczbę elementów pokaże audyt z opcjami --browser --json." },
    },
  },
}
