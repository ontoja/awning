import { fold } from "../core/format.ts"

const TYPES: [string, string[]][] = [
  ["HairSalon", ["hair salon", "hairdresser", "hair stylist", "barber", "fryzjer", "fryzjerski", "fryzjerka", "barbershop", "barber shop"]],
  ["NailSalon", ["nail salon", "nails", "manicure", "paznokci", "stylizacja paznokci"]],
  ["DaySpa", ["day spa", "spa", "massage", "masaz"]],
  ["BeautySalon", ["beauty salon", "beautician", "cosmetic", "salon kosmetyczny", "kosmetyczka", "kosmetolog", "makeup", "lashes", "rzesy", "brwi"]],
  ["TattooParlor", ["tattoo", "tatuaz"]],
  ["Dentist", ["dentist", "dental", "dentysta", "stomatolog", "stomatologia", "orthodont", "ortodont"]],
  ["Physiotherapy", ["physiotherap", "physical therap", "fizjoterap", "rehabilitacja"]],
  ["Optician", ["optician", "optometrist", "optyk", "okulista"]],
  ["VeterinaryCare", ["veterinar", "vet clinic", "weterynarz", "weterynaryjn"]],
  ["Pharmacy", ["pharmacy", "chemist", "apteka"]],
  ["MedicalClinic", ["clinic", "medical", "doctor", "przychodnia", "klinika", "lekarz", "gabinet lekarski"]],
  ["AutoRepair", ["auto repair", "car repair", "mechanic", "garage", "mechanik", "warsztat samochodowy", "serwis samochodowy", "wulkanizacja", "tire"]],
  ["AutoBodyShop", ["body shop", "blacharstwo", "lakiernictwo", "lakiernik"]],
  ["AutoWash", ["car wash", "myjnia"]],
  ["AutoDealer", ["car dealer", "dealership", "komis samochodowy", "salon samochodowy"]],
  ["Plumber", ["plumber", "plumbing", "hydraulik"]],
  ["Electrician", ["electrician", "electrical", "elektryk"]],
  ["HVACBusiness", ["hvac", "heating", "air conditioning", "klimatyzacja", "ogrzewanie", "pompy ciepla"]],
  ["Locksmith", ["locksmith", "slusarz", "slusarstwo"]],
  ["RoofingContractor", ["roofing", "roofer", "dekarz", "dekarstwo"]],
  ["HousePainter", ["painter", "painting", "malarz", "malowanie"]],
  ["MovingCompany", ["moving company", "removals", "movers", "przeprowadzki"]],
  ["GeneralContractor", ["contractor", "builder", "construction", "renovation", "remonty", "budowlan", "wykonczenia"]],
  ["Bakery", ["bakery", "piekarnia", "cukiernia", "patisserie"]],
  ["CafeOrCoffeeShop", ["cafe", "coffee", "kawiarnia"]],
  ["BarOrPub", ["bar", "pub"]],
  ["Restaurant", ["restaurant", "bistro", "pizzeria", "restauracja", "trattoria", "sushi"]],
  ["Florist", ["florist", "flower shop", "kwiaciarnia", "kwiaty"]],
  ["ExerciseGym", ["gym", "fitness", "silownia", "crossfit", "personal trainer", "trener personalny"]],
  ["Hotel", ["hotel"]],
  ["BedAndBreakfast", ["bed and breakfast", "b&b", "pensjonat", "guest house", "agroturystyka"]],
  ["Attorney", ["lawyer", "attorney", "solicitor", "law firm", "adwokat", "radca prawny", "kancelaria prawna", "prawnik"]],
  ["Notary", ["notary", "notariusz"]],
  ["AccountingService", ["accountant", "accounting", "bookkeeping", "biuro rachunkowe", "ksiegow", "ksiegowa"]],
  ["InsuranceAgency", ["insurance", "ubezpieczen"]],
  ["RealEstateAgent", ["real estate", "realtor", "estate agent", "nieruchomosci", "biuro nieruchomosci"]],
  ["ChildCare", ["childcare", "nursery", "daycare", "przedszkole", "zlobek"]],
  ["DryCleaningOrLaundry", ["dry clean", "laundry", "pralnia"]],
  ["PetStore", ["pet store", "pet shop", "sklep zoologiczny"]],
  ["Store", ["shop", "store", "boutique", "sklep"]],
  ["ProfessionalService", ["photographer", "fotograf", "consultant", "agency", "agencja", "studio", "design", "tutor", "korepetycje", "szkola jezykowa", "language school", "driving school", "szkola jazdy"]],
]

const KNOWN = new Set(["LocalBusiness", ...TYPES.map(([type]) => type)])

export function resolveBusinessType(input: string | undefined): string {
  if (!input?.trim()) return "LocalBusiness"
  const raw = input.trim()
  if (/^[A-Z][A-Za-z]+$/.test(raw)) return raw
  const known = [...KNOWN].find((type) => type.toLowerCase() === raw.toLowerCase().replace(/\s+/g, ""))
  if (known) return known
  const text = ` ${fold(raw).replace(/[^a-z0-9& ]+/g, " ")} `
  for (const [type, words] of TYPES) if (words.some((word) => text.includes(word.length <= 4 ? ` ${word} ` : ` ${word}`))) return type
  return "LocalBusiness"
}

export const BUSINESS_TYPES = [...KNOWN]
