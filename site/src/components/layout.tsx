import { useState, type ReactNode } from "react"
import { motion } from "motion/react"
import { ArrowUpRight, Check, Copy, Star } from "lucide-react"
import { GithubIcon, Logo, ease } from "./ui.tsx"
import { StarCount, useStars } from "./stars.tsx"
import { ISSUES, NPM, REPO, YEAR, to } from "../site.ts"

const links = [
  { path: "/docs/", label: "Docs", mobile: true },
  { path: "/checks/", label: "Checks", mobile: true },
  { path: "/changelog/", label: "Changelog", mobile: false },
]

export function Nav({ current, intro }: { current: string; intro: boolean }) {
  const stars = useStars()
  return (
    <motion.header
      initial={intro ? { opacity: 0, y: -12 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.4, ease }}
      className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-ink/60 backdrop-blur-xl backdrop-saturate-150"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
        <a href={to("/")} className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
          <Logo className="size-7" />
          Awning
        </a>
        <nav aria-label="Main" className="flex items-center gap-5 text-sm text-dim sm:gap-7">
          {links.map((link) => (
            <a
              key={link.path}
              href={to(link.path)}
              aria-current={current === link.path ? "page" : undefined}
              className={`${link.mobile ? "" : "hidden sm:block"} transition hover:text-paper aria-[current=page]:text-paper`}
            >
              {link.label}
            </a>
          ))}
          <a href={REPO} className="flex items-center gap-2 rounded-full bg-paper px-4 py-2 font-medium text-ink transition hover:bg-white">
            <GithubIcon />
            <span className="hidden sm:inline">GitHub</span>
            <span className="sr-only sm:hidden">GitHub</span>
            {stars !== null && stars >= 10 && (
              <span className="flex items-center gap-1 border-l border-ink/15 pl-2 text-ink/70">
                <Star className="size-3.5 fill-current" />
                <StarCount stars={stars} />
              </span>
            )}
          </a>
        </nav>
      </div>
    </motion.header>
  )
}

const footer = [
  { title: "Product", items: [["Docs", to("/docs/")], ["All checks", to("/checks/")], ["Changelog", to("/changelog/")], ["Install with AI", to("/docs/#ai")]] },
  { title: "Project", items: [["GitHub", REPO], ["npm", NPM], ["Contact", ISSUES], ["Contribute", `${REPO}#development`]] },
  { title: "Legal", items: [["Privacy", to("/privacy/")], ["MIT licence", `${REPO}/blob/main/LICENSE`]] },
]

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <a href={to("/")} className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            <Logo className="size-6" />
            Awning
          </a>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-dim">Audit, fix and hand over small business websites. Open source, runs on your machine.</p>
        </div>
        {footer.map((col) => (
          <div key={col.title}>
            <p className="font-mono text-xs tracking-wide text-white/60">{col.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {col.items.map(([label, href]) => (
                <li key={label}>
                  <a href={href} className="inline-flex items-center gap-1 text-dim transition hover:text-paper">
                    {label}
                    {href.startsWith("http") && <ArrowUpRight className="size-3.5" aria-hidden="true" />}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-6 py-6 text-xs text-white/60">© {YEAR} Adam Natkaniec. Awning is released under the MIT licence.</p>
      </div>
    </footer>
  )
}

export function PageHeader({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead: string; children?: ReactNode }) {
  return (
    <header className="relative overflow-hidden border-b border-line">
      <div className="pointer-events-none absolute inset-x-0 -top-72 h-[36rem] bg-[radial-gradient(ellipse_40%_50%_at_50%_50%,rgba(194,65,12,0.3),transparent)]" />
      <div className="relative mx-auto max-w-6xl px-6 pt-36 pb-16 sm:pt-44 sm:pb-20">
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }} className="font-mono text-xs tracking-wide text-white/60">
          {eyebrow}
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.9, delay: 0.05, ease }}
          className="mt-4 max-w-4xl text-[clamp(40px,6.4vw,80px)] leading-[0.98] font-semibold tracking-[-0.055em]"
        >
          {title}
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.15, ease }} className="mt-6 max-w-2xl text-lg leading-relaxed text-dim sm:text-xl">
          {lead}
        </motion.p>
        {children}
      </div>
    </header>
  )
}

export function CodeBlock({ code, label }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="group relative mt-4 min-w-0 rounded-[14px] border border-white/[0.07] bg-black/50">
      {label && <p className="border-b border-white/[0.07] px-4 py-2 font-mono text-[11px] tracking-wide text-white/60">{label}</p>}
      <pre tabIndex={0} className="overflow-x-auto p-4 pr-14 font-mono text-[13px] leading-relaxed text-paper/90">{code}</pre>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy code"}
        className={`absolute right-2.5 ${label ? "top-11" : "top-2.5"} flex size-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-white/70 transition hover:bg-white/15 hover:text-white`}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  )
}
