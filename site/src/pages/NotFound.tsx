import { ArrowRight } from "lucide-react"
import { to } from "../site.ts"

export default function NotFound() {
  return (
    <section className="relative flex min-h-[80svh] items-center overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-96 bg-[radial-gradient(ellipse_50%_70%_at_50%_100%,rgba(194,65,12,0.3),transparent)]" />
      <div className="relative mx-auto max-w-3xl px-6 pt-24 text-center">
        <p className="font-mono text-xs tracking-wide text-white/60">Error 404</p>
        <h1 className="mt-4 text-[clamp(44px,8vw,96px)] leading-[0.96] font-semibold tracking-[-0.055em]">This page is not here.</h1>
        <p className="mx-auto mt-6 max-w-lg text-lg text-dim">The link may be old, or the page has moved. A good audit would have caught it.</p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href={to("/")} className="flex items-center gap-2 rounded-full bg-paper px-6 py-3.5 text-sm font-medium text-ink transition hover:bg-white">
            Back to the home page
            <ArrowRight className="size-4" />
          </a>
          <a href={to("/docs/")} className="rounded-full border border-white/12 px-6 py-3.5 text-sm font-medium transition hover:bg-white/[0.06]">Read the docs</a>
        </div>
      </div>
    </section>
  )
}
