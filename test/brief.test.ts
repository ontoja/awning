import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildBriefForm, industryForType } from "../src/brief/form.ts"
import { answersToBrief, importBrief, parseFormExport, parseServices, validateBrief } from "../src/brief/import.ts"
import { buildSitePlan, sitePlanToMarkdown } from "../src/brief/plan.ts"
import { loadBrief, saveBrief, saveSitePlan } from "../src/brief/store.ts"
import { ALL_SECTIONS, answerKey } from "../src/brief/questions.ts"

const ANSWERS = {
  awning: "brief-form",
  version: 1,
  lang: "pl",
  answers: {
    name: "Studio Fryzur Anna",
    industry: "beauty",
    type: "salon fryzjerski",
    description: "Strzyżemy i koloryzujemy w centrum Krakowa.",
    city: "Kraków",
    phone: "512 345 678",
    goals: ["bookings", "trust"],
    goalsOther: "Więcej klientek na koloryzację",
    audience: "Kobiety 25–45 z centrum.",
    differentiators: "Bezamoniakowe farby, 12 lat doświadczenia.",
    services: "Strzyżenie damskie – 120 zł\nKoloryzacja – od 250 zł\nKonsultacja",
    tone: "friendly",
    pages: ["services", "pricing", "team", "gallery", "contact"],
    features: ["booking", "map"],
    photos: "phone",
    texts: "help",
    "beauty.booking": "Booksy",
    "beauty.team": "Anna – koloryzacja",
    "food.menu": "should be ignored",
  },
}

test("industry is picked from the business type", () => {
  assert.equal(industryForType("fryzjer"), "beauty")
  assert.equal(industryForType("pizzeria"), "food")
  assert.equal(industryForType("hydraulik"), "trades")
  assert.equal(industryForType("Dentist"), "health")
  assert.equal(industryForType("mechanik"), "auto")
  assert.equal(industryForType(undefined), "other")
})

test("questionnaire keys are unique and every choice has options", () => {
  const keys = ALL_SECTIONS.flatMap((s) => s.questions.map((q) => answerKey(s, q)))
  assert.equal(new Set(keys).size, keys.length)
  for (const s of ALL_SECTIONS) for (const q of s.questions) if (q.kind === "choice" || q.kind === "multi") assert.ok(q.options?.length, q.id)
})

test("the form is a self-contained page with the industry section shown and data escaped", () => {
  const { html, fileName } = buildBriefForm({ lang: "pl", businessName: "Anna <script>alert(1)</script>", businessType: "fryzjer", freelancer: { name: "Adam", color: "#111111" } })
  assert.equal(fileName, "awning-brief-anna-script-alert-1-script.json")
  assert.ok(!html.includes("<script>alert(1)</script>"))
  assert.match(html, /<html lang="pl">/)
  assert.match(html, /data-industry="beauty">/)
  assert.match(html, /data-industry="food" hidden>/)
  assert.match(html, /Przygotował\(a\) Adam/)
  assert.match(html, /--accent:#111111/)
  assert.ok(!/<(?:script|link)[^>]+(?:src|href)="http/i.test(html), "no external scripts or styles")
  const data = JSON.parse(/<script type="application\/json" id="awning-data">([\s\S]*?)<\/script>/.exec(html)![1])
  assert.equal(data.prefill.industry, "beauty")
  assert.ok(data.questions.length > 40)
})

test("answers are read from the JSON file and from pasted text", () => {
  assert.equal(parseFormExport(JSON.stringify(ANSWERS))?.answers.name, "Studio Fryzur Anna")
  const pasted = `Ankieta przed stroną\n\nNazwa firmy\nStudio Fryzur Anna\n\n---\nawning-brief: ${JSON.stringify(ANSWERS)}\n`
  assert.equal(parseFormExport(pasted)?.lang, "pl")
  assert.equal(parseFormExport("just some notes"), null)
  assert.equal(importBrief("just some notes").ok, false)
})

test("services with prices are parsed", () => {
  assert.deepEqual(parseServices("Strzyżenie – 120 zł\nKoloryzacja: od 250 zł\n- Konsultacja\nMen's cut - $30"), [
    { name: "Strzyżenie", price: "120 zł" },
    { name: "Koloryzacja", price: "od 250 zł" },
    { name: "Konsultacja" },
    { name: "Men's cut", price: "$30" },
  ])
})

test("answers become a brief with industry answers and missing fields", () => {
  const brief = answersToBrief(parseFormExport(JSON.stringify(ANSWERS))!)
  assert.equal(brief.source, "form")
  assert.equal(brief.industry, "beauty")
  assert.deepEqual(brief.industryAnswers, { booking: "Booksy", team: "Anna – koloryzacja" })
  assert.deepEqual(brief.goals, ["bookings", "trust", "Więcej klientek na koloryzację"])
  assert.equal(brief.services.length, 3)
  assert.deepEqual(brief.missing, [])
  const thin = answersToBrief({ lang: "en", answers: { name: "Joe's" } })
  assert.ok(thin.missing.includes("services"))
  assert.ok(thin.missing.includes("business.phone"))
})

test("site plan follows the industry, language and goals", () => {
  const brief = answersToBrief(parseFormExport(JSON.stringify(ANSWERS))!)
  const plan = buildSitePlan(brief)
  const slugs = plan.pages.map((p) => p.slug)
  assert.deepEqual(slugs, ["/", "/uslugi", "/cennik", "/o-nas", "/realizacje", "/kontakt", "/polityka-prywatnosci"])
  assert.equal(plan.pages[0].seoTitle, "Salon fryzjerski Kraków – Studio Fryzur Anna")
  for (const p of plan.pages) {
    assert.ok(p.seoTitle.length <= 60, p.seoTitle)
    assert.ok(p.seoDescription.length <= 155, p.seoDescription)
  }
  assert.ok(plan.pages[0].sections.some((s) => s.id === "booking"))
  assert.ok(plan.pages.find((p) => p.slug === "/o-nas")!.sections.some((s) => s.id === "team"))
  assert.equal(plan.assets.find((a) => a.item.startsWith("Aktualny cennik"))?.status, "have")
  assert.ok(plan.notes.some((n) => n.includes("Booksy")))
  const food = buildSitePlan(validateBrief({ lang: "en", source: "notes", business: { name: "Luigi's", city: "Leeds" }, industry: "food", services: [{ name: "Pizza" }] }).ok ? (validateBrief({ lang: "en", source: "notes", business: { name: "Luigi's", city: "Leeds" }, industry: "food", services: [{ name: "Pizza" }] }) as any).brief : null)
  assert.ok(food.pages.some((p) => p.slug === "/menu"))
  assert.ok(food.openQuestions.length > 0)
  assert.match(sitePlanToMarkdown(food), /## Open questions for the client/)
})

test("brief and plan are saved in .awning", async () => {
  const dir = await mkdtemp(join(tmpdir(), "awning-brief-"))
  try {
    const brief = answersToBrief(parseFormExport(JSON.stringify(ANSWERS))!)
    await saveBrief(dir, brief)
    assert.equal((await loadBrief(dir))?.business.name, "Studio Fryzur Anna")
    const plan = buildSitePlan(brief)
    plan.pages[0].sections[0].copy = "Fryzjer w centrum Krakowa."
    const paths = await saveSitePlan(dir, plan)
    assert.match(await readFile(paths.markdown, "utf8"), /Fryzjer w centrum Krakowa\./)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
