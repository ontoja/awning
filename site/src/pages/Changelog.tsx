import { Fragment, type ReactNode } from "react"
import { ArrowUpRight } from "lucide-react"
import { PageHeader } from "../components/layout.tsx"
import { Reveal } from "../components/ui.tsx"
import source from "../../../CHANGELOG.md?raw"
import { NPM, REPO } from "../site.ts"

type Release = { version: string; intro: string[]; items: string[] }

function parse(text: string): Release[] {
  return text
    .split(/^## /m)
    .slice(1)
    .map((chunk) => {
      const [head, ...lines] = chunk.trim().split("\n")
      const intro: string[] = []
      const items: string[] = []
      for (const line of lines) {
        if (line.startsWith("- ")) items.push(line.slice(2))
        else if (line.trim()) intro.push(line.trim())
      }
      return { version: head.trim(), intro, items }
    })
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i} className="font-medium text-paper">{part.slice(2, -2)}</strong>
    if (part.startsWith("`")) return <code key={i} className="rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.88em] text-paper/90">{part.slice(1, -1)}</code>
    return <Fragment key={i}>{part}</Fragment>
  })
}

const releases = parse(source)
const latest = releases.find((r) => /^\d/.test(r.version))

export default function Changelog() {
  return (
    <>
      <PageHeader eyebrow="Changelog" title="What changed, release by release." lead={`Awning follows semantic versioning. The latest release is ${latest?.version ?? ""}, on npm as @awninghq/cli.`} />
      <div className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <ol className="relative space-y-16 border-l border-line pl-8 sm:space-y-24 sm:pl-14">
          {releases.map((r) => {
            const released = /^\d/.test(r.version)
            const isLatest = r === latest
            return (
            <li key={r.version} className="relative">
              <span className={`absolute top-3 -left-[37px] size-3 rounded-full ring-4 ring-ink sm:-left-[61px] ${isLatest ? "bg-amber-400" : released ? "bg-white/30" : "border border-dashed border-white/50 bg-ink"}`} aria-hidden="true" />
              <Reveal>
                <div className="grid gap-6 lg:grid-cols-[200px_1fr] lg:gap-12">
                  <div>
                    <h2 className="text-4xl font-semibold tracking-[-0.05em] tabular-nums">{r.version}</h2>
                    {isLatest && <p className="mt-2 font-mono text-xs text-amber-300">Latest</p>}
                    {!released && <p className="mt-2 font-mono text-xs text-white/60">On main, in the next release</p>}
                    {released && <div className="mt-4 flex gap-4 text-sm text-dim">
                      <a href={`${NPM}/v/${r.version}`} className="inline-flex items-center gap-1 transition hover:text-paper">npm <ArrowUpRight className="size-3.5" aria-hidden="true" /></a>
                      <a href={`${REPO}/tree/v${r.version}`} className="inline-flex items-center gap-1 transition hover:text-paper">Source <ArrowUpRight className="size-3.5" aria-hidden="true" /></a>
                    </div>}
                  </div>
                  <div className="max-w-3xl">
                    {r.intro.map((p) => (
                      <p key={p} className="text-xl leading-relaxed text-paper/90">{inline(p)}</p>
                    ))}
                    <ul className={`space-y-4 ${r.intro.length ? "mt-6" : ""}`}>
                      {r.items.map((item) => (
                        <li key={item} className="flex gap-3 leading-relaxed text-dim">
                          <span className="mt-[11px] size-1 flex-none rounded-full bg-white/40" aria-hidden="true" />
                          <span>{inline(item)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Reveal>
            </li>
            )
          })}
        </ol>
      </div>
    </>
  )
}
