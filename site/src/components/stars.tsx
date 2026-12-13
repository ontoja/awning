import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { MessageCircle, Star, X } from "lucide-react"
import StarBorder from "./reactbits/StarBorder.tsx"
import { Reveal, ease } from "./ui.tsx"
import { ISSUES, REPO } from "../site.ts"

const CACHE = "awning-stars"
const ASKED = "awning-star-ask"

let pending: Promise<number | null> | null = null

function loadStars() {
  pending ??= (async () => {
    try {
      const cached = sessionStorage.getItem(CACHE)
      if (cached) return Number(cached)
      const res = await fetch("https://api.github.com/repos/ontoja/awning", { headers: { accept: "application/vnd.github+json" } })
      if (!res.ok) return null
      const count = Number((await res.json()).stargazers_count)
      if (!Number.isFinite(count)) return null
      sessionStorage.setItem(CACHE, String(count))
      return count
    } catch {
      return null
    }
  })()
  return pending
}

export function useStars() {
  const [stars, setStars] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    loadStars().then((count) => alive && setStars(count))
    return () => {
      alive = false
    }
  }, [])
  return stars
}

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n))

export function StarCount({ stars, className = "" }: { stars: number | null; className?: string }) {
  if (stars === null || stars < 10) return null
  return (
    <span className={`tabular-nums ${className}`}>
      <span className="sr-only">, </span>
      {fmt(stars)}
      <span className="sr-only"> stars</span>
    </span>
  )
}

export function StarAsk() {
  const stars = useStars()
  return (
    <section id="star" className="mx-auto max-w-6xl scroll-mt-20 px-6 pb-28 sm:pb-40">
      <Reveal>
        <div className="relative overflow-hidden rounded-[22px] border border-line bg-white/[0.02] px-7 py-16 text-center sm:px-16 sm:py-24">
          <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[36rem] max-w-full -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(245,158,11,0.18),transparent)]" />
          <motion.div
            initial={{ scale: 0.6, rotate: -30, opacity: 0 }}
            whileInView={{ scale: 1, rotate: 0, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 140, damping: 12, delay: 0.15 }}
            className="relative mx-auto flex size-16 items-center justify-center rounded-[18px] border border-white/10 bg-white/[0.04]"
          >
            <Star className="size-7 fill-amber-400 text-amber-400" strokeWidth={1.4} />
          </motion.div>
          <h2 className="relative mx-auto mt-8 max-w-3xl text-[clamp(32px,4.6vw,56px)] leading-[1.04] font-semibold tracking-[-0.045em]">
            Free, open source and built in public.
          </h2>
          <p className="relative mx-auto mt-5 max-w-xl text-lg leading-relaxed text-dim">
            There is no company or investor behind Awning. A star is how other freelancers find it on GitHub, and how I know the next step is worth building.
          </p>
          <div className="relative mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <StarBorder as="a" href={REPO} color="#fbbf24" trailColor="#f97316" radius={999} stars={3} glow={0.9} sparkle hover="lap" backgroundColor="#f5f5f5" textColor="#0a0a0a" borderColor="rgba(251,191,36,0.35)" className="text-sm">
              <Star className="size-4 fill-current" />
              Star on GitHub
              <StarCount stars={stars} className="ml-1 rounded-full bg-black/10 px-2 py-0.5 text-xs" />
            </StarBorder>
            <a href={`${ISSUES}/new`} className="flex items-center gap-2 rounded-full border border-white/12 px-6 py-3.5 text-sm font-medium text-paper transition hover:bg-white/[0.06]">
              <MessageCircle className="size-4" />
              Tell me what's missing
            </a>
          </div>
          <p className="relative mt-8 font-mono text-xs text-white/60">Takes two seconds. No newsletter, no tracking.</p>
        </div>
      </Reveal>
    </section>
  )
}

export function StarToast() {
  const [show, setShow] = useState(false)
  const stars = useStars()

  useEffect(() => {
    try {
      if (localStorage.getItem(ASKED)) return
    } catch {
      return
    }
    const onScroll = () => {
      const seen = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      if (seen > 0.45) {
        setShow(true)
        window.removeEventListener("scroll", onScroll)
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const close = () => {
    setShow(false)
    try {
      localStorage.setItem(ASKED, "1")
    } catch {}
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.aside
          aria-label="Star Awning on GitHub"
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ duration: 0.6, ease }}
          className="fixed inset-x-3 bottom-3 z-50 flex items-center gap-4 rounded-[20px] border border-white/12 bg-[#141414]/90 p-3 pl-4 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:max-w-sm"
        >
          <Star className="size-5 flex-none fill-amber-400 text-amber-400" strokeWidth={1.4} />
          <p className="text-sm leading-snug text-paper/90">Finding Awning useful? A star helps other freelancers find it.</p>
          <a href={REPO} onClick={close} className="flex flex-none items-center gap-1.5 rounded-full bg-paper px-3.5 py-2 text-[13px] font-medium text-ink transition hover:bg-white">
            Star
            <StarCount stars={stars} className="text-ink/60" />
          </a>
          <button type="button" onClick={close} aria-label="Dismiss" className="flex size-8 flex-none cursor-pointer items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white">
            <X className="size-4" />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
