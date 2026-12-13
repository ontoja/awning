import { ArrowRight } from "lucide-react"
import { PageHeader } from "../components/layout.tsx"
import { Reveal } from "../components/ui.tsx"
import data from "../data/checks.json"
import { to } from "../site.ts"

const WEIGHT: Record<string, number> = { security: 15, mobile: 20, speed: 20, seo: 20, contact: 15, privacy: 10, accessibility: 10 }

const NOTES: Record<string, string> = {
  security: "Checked on the address you give and its http:// version.",
  mobile: "Read from the HTML and CSS, the way a phone browser would lay the page out.",
  speed: "PageSpeed Insights joins in when AWNING_PSI_KEY is set. Without it, that check is left out of the score.",
  seo: "What Google reads before it ranks the page.",
  contact: "On a page about software (schema.org SoftwareApplication), phone, address, hours and map do not apply and are left out.",
  privacy: "Tracking tools found in the HTML, and whether they wait for consent.",
  accessibility: "The full axe-core scan, colour contrast included, runs with --browser.",
}

const OPTIONAL = new Set(["pagespeed", "browser-scan"])

function Weight({ value }: { value: number }) {
  return (
    <span role="img" className="flex items-center gap-1" aria-label={`Weight ${value} of 3`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={`size-1.5 rounded-full ${n <= value ? "bg-paper" : "bg-white/15"}`} />
      ))}
    </span>
  )
}

export default function Checks() {
  return (
    <>
      <PageHeader eyebrow={`${data.total} checks · 7 areas`} title="What the audit looks at." lead="Every check reads the site the way customers and Google see it. Findings are written for the owner first, and each one comes with what to change.">
        <nav aria-label="Areas" className="mt-10 flex flex-wrap gap-2">
          {data.categories.map((c) => (
            <a key={c.id} href={`#${c.id}`} className="rounded-full border border-white/12 px-4 py-2 text-sm text-paper/90 transition hover:bg-white/[0.06]">
              {c.label} <span className="ml-1 text-white/60">{c.checks.length}</span>
            </a>
          ))}
        </nav>
      </PageHeader>

      <section aria-labelledby="scoring" className="mx-auto max-w-6xl px-6 pt-16 sm:pt-20">
        <Reveal>
          <div className="grid gap-8 rounded-[22px] border border-line bg-white/[0.02] p-7 sm:p-9 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 id="scoring" className="text-3xl font-semibold tracking-[-0.035em]">How the score works</h2>
              <p className="mt-4 leading-relaxed text-dim">A pass counts in full, a warning counts half and a fail counts nothing. Checks that do not apply are left out. Each area gets a score from 0 to 100, and the areas add up to the total by weight.</p>
              <div className="mt-6 flex flex-wrap gap-2 font-mono text-xs">
                <span className="rounded-full bg-emerald-400/10 px-3 py-1.5 text-emerald-300">75+ Good</span>
                <span className="rounded-full bg-amber-400/10 px-3 py-1.5 text-amber-300">50–74 Fair</span>
                <span className="rounded-full bg-rose-400/10 px-3 py-1.5 text-rose-300">0–49 Poor</span>
              </div>
            </div>
            <ul className="space-y-3">
              {data.categories.map((c) => (
                <li key={c.id} className="grid grid-cols-[120px_1fr_44px] items-center gap-4 text-sm">
                  <span className="text-paper/90">{c.label}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <span className="block h-full rounded-full bg-gradient-to-r from-orange-600 to-amber-300" style={{ width: `${WEIGHT[c.id] * 5}%` }} />
                  </span>
                  <span className="text-right font-mono text-dim tabular-nums">{WEIGHT[c.id]}%</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-6 py-20 sm:space-y-28 sm:py-28">
        {data.categories.map((c) => (
          <section key={c.id} id={c.id} aria-labelledby={`${c.id}-title`} className="scroll-mt-24">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
                <div>
                  <p className="font-mono text-xs tracking-wide text-white/60">{WEIGHT[c.id]}% of the score · {c.checks.length} checks</p>
                  <h2 id={`${c.id}-title`} className="mt-3 text-[clamp(32px,4.4vw,52px)] leading-none font-semibold tracking-[-0.045em]">{c.label}</h2>
                </div>
                <p className="max-w-md text-sm leading-relaxed text-dim">{NOTES[c.id]}</p>
              </div>
            </Reveal>
            <ul className="mt-2 grid gap-x-10 md:grid-cols-2">
              {c.checks.map((check, i) => (
                <li key={check.id}>
                  <Reveal delay={(i % 2) * 0.06} y={14}>
                    <div className="border-b border-line py-6">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className="text-lg font-medium tracking-tight">{check.title}</h3>
                        <Weight value={check.weight} />
                      </div>
                      <p className="mt-1 font-mono text-xs text-white/60">
                        {check.id}
                        {OPTIONAL.has(check.id) && " · optional"}
                      </p>
                      {check.fix && <p className="mt-3 text-[15px] leading-relaxed text-dim">{check.fix}</p>}
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Reveal>
          <a href={to("/docs/#audit")} className="group inline-flex items-center gap-2 rounded-full bg-paper px-6 py-3.5 text-sm font-medium text-ink transition hover:bg-white">
            Run your first audit
            <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
          </a>
        </Reveal>
      </div>
    </>
  )
}
