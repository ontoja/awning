import { useEffect, useRef, useState } from "react"
import { motion, MotionConfig, useScroll, useTransform } from "motion/react"
import { ArrowDown, ArrowUpRight, ClipboardList, FileCheck2, Languages, LockKeyhole, MapPin, ScanSearch, Star, Wrench } from "lucide-react"
import Heatwave from "./components/reactbits/Heatwave.tsx"
import RotatingText from "./components/reactbits/RotatingText.tsx"
import BlurText from "./components/reactbits/BlurText.tsx"
import CountUp from "./components/reactbits/CountUp.tsx"
import SpotlightCard from "./components/reactbits/SpotlightCard.tsx"
import { CopyCommand, CopyPromptButton, GithubIcon, INSTALL_PROMPT, Logo, Reveal, ScrollWords, ease } from "./components/ui.tsx"

const REPO = "https://github.com/ontoja/awning"
const NPM = "https://www.npmjs.com/package/@awninghq/cli"
const HEAT = ["#1c0a05", "#6b1d0c", "#c2410c", "#f59e0b", "#fde7b0"]

const steps = [
  { icon: ClipboardList, n: "01", title: "Brief", text: "Send the client an offline questionnaire with questions for their trade. Get back a site plan with pages, sections, SEO titles and copy drafts.", cmd: "awning brief form" },
  { icon: ScanSearch, n: "02", title: "Audit", text: "46 checks the way customers and Google see the site: security, phones, speed, search, contact details, privacy and accessibility.", cmd: "awning audit client.com" },
  { icon: Wrench, n: "03", title: "Fix", text: "A fix plan for the stack the site runs on, Next.js, Astro, static HTML or WordPress, split into code, content and hosting work.", cmd: "awning fix-plan localhost:3000" },
  { icon: MapPin, n: "04", title: "Local SEO", text: "schema.org LocalBusiness with the right business type, a name, address and phone check, sitemap and a Google Business Profile checklist.", cmd: "awning seo schema" },
  { icon: FileCheck2, n: "05", title: "Handover", text: "A one-page report with the score before and after, what changed and a launch checklist. Your name and logo on it. HTML and PDF.", cmd: "awning report --pdf" },
]

const stats = [
  { to: 46, label: "checks per audit" },
  { to: 7, label: "areas scored" },
  { to: 13, label: "MCP tools" },
  { to: 5, label: "Claude Code skills" },
  { to: 0, label: "accounts needed" },
]

function useSmallScreen() {
  const [small, setSmall] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches)
  useEffect(() => {
    const query = window.matchMedia("(max-width: 640px)")
    const update = () => setSmall(query.matches)
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  return small
}

function Nav() {
  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.4, ease }}
      className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-ink/55 backdrop-blur-xl backdrop-saturate-150"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <a href="#top" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
          <Logo className="size-7" />
          Awning
        </a>
        <nav className="flex items-center gap-7 text-sm text-dim">
          <a href="#workflow" className="hidden transition hover:text-paper sm:block">Workflow</a>
          <a href="#report" className="hidden transition hover:text-paper sm:block">Report</a>
          <a href="#install" className="hidden transition hover:text-paper sm:block">Install</a>
          <a href={REPO} className="flex items-center gap-2 rounded-full bg-paper px-4 py-2 font-medium text-ink transition hover:bg-white">
            <GithubIcon />
            GitHub
          </a>
        </nav>
      </div>
    </motion.header>
  )
}

function Hero() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const y = useTransform(scrollYProgress, [0, 1], [0, 140])
  const opacity = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.08])
  const small = useSmallScreen()

  return (
    <section ref={ref} id="top" className="relative flex min-h-[100svh] items-center justify-center overflow-hidden">
      <motion.div style={{ scale }} className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,#7c2d12_0%,#0a0a0a_65%)]">
        <Heatwave key={small ? "s" : "l"} colors={HEAT} backgroundColor="#0a0a0a" source="bottom" heat={small ? 0.75 : 1.05} fill={small ? 0.2 : 0.34} haze={small ? 0.2 : 0.3} spacing={small ? 1.5 : 1} shimmer={0.7} speed={0.8} grain={0.22} dpr={small ? 1 : undefined} mouseInteraction clickWave />
      </motion.div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_42%,rgba(10,10,10,0.72),transparent_75%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ink" />

      <motion.div style={{ y, opacity }} className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-6 pt-16 text-center">
        <h1 className="text-[clamp(44px,8.6vw,104px)] leading-[0.96] font-semibold tracking-[-0.055em]">
          <BlurText text="Small business websites," animateBy="words" direction="bottom" trigger="load" delay={90} className="justify-center" />
          <span className="mt-1 flex justify-center">
            <RotatingText
              texts={["audited.", "fixed.", "planned.", "handed over."]}
              effect="slide"
              direction="up"
              rotationInterval={2600}
              staggerDuration={0.025}
              staggerFrom="last"
              mainClassName="overflow-hidden pb-[0.12em] text-white/95"
              splitLevelClassName="overflow-hidden"
            />
          </span>
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.9, ease }}
          className="mt-8 max-w-2xl text-[clamp(17px,2vw,21px)] leading-relaxed text-white/70"
        >
          The open source toolkit for freelancers who build sites for salons, plumbers and cafés. From the first client call to a report the owner actually reads, in one CLI.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1.15, ease }}
          className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row"
        >
          <CopyCommand command="npx @awninghq/cli audit example.com" />
          <CopyPromptButton />
          <a href={REPO} className="flex items-center gap-2 rounded-full bg-paper px-6 py-3.5 text-sm font-medium text-ink transition hover:bg-white">
            <Star className="size-4" />
            Star on GitHub
          </a>
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.5 }}
          className="mt-8 max-w-full font-mono text-xs tracking-wide text-balance text-white/45"
        >
          MIT licence · runs on your machine · English and Polish
        </motion.p>
      </motion.div>

      <motion.a
        href="#why"
        aria-label="Scroll down"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, y: [0, 6, 0] }}
        transition={{ opacity: { delay: 2, duration: 1 }, y: { delay: 2, duration: 2.4, repeat: Infinity, ease: "easeInOut" } }}
        className="absolute bottom-8 left-1/2 z-10 -translate-x-1/2 rounded-full border border-white/15 p-2.5 text-white/60 backdrop-blur-md transition hover:text-white"
      >
        <ArrowDown className="size-4" />
      </motion.a>
    </section>
  )
}

function Why() {
  return (
    <section id="why" className="mx-auto max-w-5xl px-6 pt-28 pb-24 sm:pt-40 sm:pb-32">
      <ScrollWords
        className="text-[clamp(30px,4.8vw,58px)] leading-[1.12] font-semibold tracking-[-0.04em]"
        text="The code is the easy part. The checklist, chasing the client for photos and opening hours, and explaining it all to the owner eat the rest of the week. Awning does that part."
      />
    </section>
  )
}

function Stats() {
  return (
    <section className="mx-auto max-w-6xl px-6 pb-28 sm:pb-40">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[22px] border border-line bg-line sm:grid-cols-5">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08} y={16} className={`bg-ink px-6 py-8 ${i === stats.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}>
            <div className="text-5xl font-semibold tracking-[-0.05em] tabular-nums sm:text-6xl">
              <CountUp to={s.to} from={s.to === 0 ? 9 : 0} duration={1.6} />
            </div>
            <div className="mt-2 text-sm text-dim">{s.label}</div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function Workflow() {
  return (
    <section id="workflow" className="mx-auto max-w-6xl scroll-mt-20 px-6 pb-28 sm:pb-40">
      <h2 className="max-w-3xl text-[clamp(36px,5.6vw,68px)] leading-[1.02] font-semibold tracking-[-0.05em]">
        <BlurText text="One workflow, from brief to handover." animateBy="words" direction="bottom" delay={70} />
      </h2>
      <Reveal delay={0.2}>
        <p className="mt-6 max-w-xl text-lg text-dim">Each step works on its own and saves its output in the project, so the next one picks it up.</p>
      </Reveal>
      <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {steps.map((s, i) => (
          <Reveal key={s.n} delay={(i % 3) * 0.1}>
            <SpotlightCard theme="dark" spotlightColor="rgba(251, 191, 36, 0.16)" className="h-full rounded-[22px] border border-line bg-white/[0.025] p-7">
              <div className="flex items-center justify-between">
                <s.icon className="size-6 text-paper" strokeWidth={1.6} />
                <span className="font-mono text-xs text-dim">{s.n}</span>
              </div>
              <h3 className="mt-10 text-2xl font-semibold tracking-tight">{s.title}</h3>
              <p className="mt-3 leading-relaxed text-dim">{s.text}</p>
              <code className="mt-6 inline-block rounded-full bg-white/[0.07] px-3.5 py-1.5 font-mono text-[13px] text-paper/90">{s.cmd}</code>
            </SpotlightCard>
          </Reveal>
        ))}
        <Reveal delay={0.2}>
          <div className="flex h-full flex-col justify-between rounded-[22px] border border-line p-7">
            <div className="flex gap-3 text-dim">
              <LockKeyhole className="size-6" strokeWidth={1.6} />
              <Languages className="size-6" strokeWidth={1.6} />
            </div>
            <div>
              <h3 className="mt-10 text-2xl font-semibold tracking-tight">Private by default</h3>
              <p className="mt-3 leading-relaxed text-dim">Runs on your machine. No account, no API key, no tracking. PageSpeed Insights and a browser scan are there when you want them.</p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function Demo() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] })
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1])
  const rotateX = useTransform(scrollYProgress, [0, 1], [18, 0])
  const opacity = useTransform(scrollYProgress, [0, 0.5], [0.3, 1])

  return (
    <section className="mx-auto max-w-6xl px-6 pb-28 sm:pb-40" style={{ perspective: 1400 }}>
      <motion.div ref={ref} style={{ scale, rotateX, opacity }} className="overflow-hidden rounded-[22px] border border-white/10 bg-[#f4f4f4] shadow-[0_40px_120px_-30px_rgba(234,88,12,0.35)]">
        <img src={`${import.meta.env.BASE_URL}demo.gif`} alt="Terminal: awning audits a salon site and scores it 52 out of 100, prints its schema.org data, then writes a handover report showing 52 to 96" width={1200} height={760} loading="lazy" className="block h-auto w-full" />
      </motion.div>
    </section>
  )
}

function Report() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] })
  const y = useTransform(scrollYProgress, [0, 1], [80, -80])
  const rotate = useTransform(scrollYProgress, [0, 0.5, 1], [4, 0, -2])
  const points = [
    ["Before and after.", "Scores from the audit you saved at the start and the one at the end."],
    ["Plain language.", "“Your phone number is now a tap-to-call button”, not “added tel: links”."],
    ["Launch checklist.", "What the audit confirmed, and what still needs a human: Search Console, forms, logins, backups."],
  ]
  return (
    <section id="report" ref={ref} className="mx-auto grid overflow-x-clip max-w-6xl scroll-mt-20 items-center gap-16 px-6 pb-28 sm:pb-40 lg:grid-cols-2">
      <div>
        <h2 className="text-[clamp(36px,5.6vw,68px)] leading-[1.02] font-semibold tracking-[-0.05em]">
          <BlurText text="A report your client actually reads." animateBy="words" direction="bottom" delay={70} />
        </h2>
        <Reveal delay={0.15}>
          <p className="mt-6 max-w-lg text-lg text-dim">Small business owners don't read Lighthouse output. Awning turns the audit into a one-page handover with your name, logo and colour.</p>
        </Reveal>
        <div className="mt-10">
          {points.map(([title, text], i) => (
            <Reveal key={title} delay={0.1 * i} y={16}>
              <div className="border-t border-line py-5">
                <span className="font-medium text-paper">{title}</span> <span className="text-dim">{text}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
      <motion.div style={{ y, rotate }} className="relative">
        <div className="absolute -inset-4 rounded-full sm:-inset-10 bg-[radial-gradient(circle,rgba(234,88,12,0.22),transparent_65%)] blur-2xl" />
        <img src={`${import.meta.env.BASE_URL}report.png`} alt="Handover report for Anna's Hair Studio: score 52 before, 96 after, plus 44 points, with scores by area" width={900} height={1300} loading="lazy" className="relative block h-auto w-full rounded-[22px] border border-white/10" />
      </motion.div>
    </section>
  )
}

function Origin() {
  return (
    <section className="mx-auto max-w-4xl px-6 pb-28 text-center sm:pb-40">
      <Reveal>
        <p className="font-mono text-xs tracking-wide text-dim">Built from real client work</p>
        <p className="mt-6 text-[clamp(24px,3.4vw,38px)] leading-snug font-medium tracking-[-0.03em] text-paper/90">
          The audit engine started inside{" "}
          <a href="https://webpulse.pl" className="underline decoration-white/25 underline-offset-[6px] transition hover:decoration-white">WebPulse</a>, a small studio that builds websites for local businesses. Every finding is written for the owner first, then for the developer.
        </p>
      </Reveal>
    </section>
  )
}

function Install() {
  const cards = [
    { title: "Claude Code", text: "Ask “audit my client's site” or “make the handover report”.", code: "/plugin marketplace add ontoja/awning\n/plugin install awning@awning" },
    { title: "CLI", text: "Node 22.18 or newer. English and Polish output.", code: "npm i -g @awninghq/cli\nawning audit example.com" },
    { title: "MCP", text: "13 tools for Cursor, Claude Desktop and other clients.", code: "npx -y @awninghq/cli mcp" },
  ]
  return (
    <section id="install" className="mx-auto max-w-6xl scroll-mt-20 px-6 pb-28 sm:pb-40">
      <h2 className="text-[clamp(36px,5.6vw,68px)] leading-[1.02] font-semibold tracking-[-0.05em]">
        <BlurText text="Works where you work." animateBy="words" direction="bottom" delay={70} />
      </h2>
      <Reveal delay={0.15}>
        <p className="mt-6 max-w-xl text-lg text-dim">The same engine as a CLI, an MCP server for any AI client, and a Claude Code plugin with five skills.</p>
      </Reveal>
      <Reveal delay={0.1} className="mt-14">
        <div className="grid gap-8 rounded-[22px] border border-white/12 bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-7 sm:p-9 lg:grid-cols-[1fr_1.3fr] lg:items-center">
          <div>
            <h3 className="text-3xl font-semibold tracking-[-0.03em]">Let your AI install it.</h3>
            <p className="mt-3 leading-relaxed text-dim">Paste this prompt into Claude Code, Cursor or any agent that can run commands. It checks Node, installs the plugin or the MCP server, runs a first audit and asks before touching anything else.</p>
            <CopyPromptButton className="mt-7 w-full sm:w-auto" />
          </div>
          <pre className="max-h-64 min-w-0 overflow-auto rounded-[14px] bg-black/50 p-5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-paper/80 [overflow-wrap:anywhere]">{INSTALL_PROMPT}</pre>
        </div>
      </Reveal>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {cards.map((c, i) => (
          <Reveal key={c.title} delay={i * 0.1} className="min-w-0">
            <div className="flex h-full flex-col rounded-[22px] border border-line bg-white/[0.025] p-7">
              <h3 className="text-2xl font-semibold tracking-tight">{c.title}</h3>
              <p className="mt-3 mb-6 leading-relaxed text-dim">{c.text}</p>
              <pre className="mt-auto overflow-x-auto rounded-[14px] bg-black/50 p-4 font-mono text-[13px] leading-relaxed text-paper/90">{c.code}</pre>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="relative overflow-hidden border-t border-line">
      <div className="absolute inset-0 opacity-80">
        <Heatwave colors={HEAT} backgroundColor="#0a0a0a" source="top" heat={0.85} fill={0.26} haze={0.32} shimmer={0.5} speed={0.6} grain={0.22} intro={false} />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_55%,rgba(10,10,10,0.75),transparent_80%)]" />
      <div className="relative mx-auto flex max-w-4xl flex-col items-center px-6 py-36 text-center sm:py-48">
        <h2 className="text-[clamp(38px,6.4vw,80px)] leading-[1] font-semibold tracking-[-0.055em]">
          <BlurText text="Your next client deserves a better handover." animateBy="words" direction="bottom" delay={70} className="justify-center" />
        </h2>
        <Reveal delay={0.3} className="mt-10 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
          <CopyCommand command="npx @awninghq/cli audit example.com" />
          <a href={REPO} className="flex items-center gap-2 rounded-full bg-paper px-6 py-3.5 text-sm font-medium text-ink transition hover:bg-white">
            <GithubIcon />
            View on GitHub
          </a>
        </Reveal>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-dim">
        <span className="flex items-center gap-2.5"><Logo className="size-5" /> Awning · MIT licence</span>
        <span className="flex gap-6">
          <a href={REPO} className="flex items-center gap-1 transition hover:text-paper">GitHub <ArrowUpRight className="size-3.5" /></a>
          <a href={NPM} className="flex items-center gap-1 transition hover:text-paper">npm <ArrowUpRight className="size-3.5" /></a>
        </span>
      </div>
    </footer>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Nav />
      <main>
        <Hero />
        <Why />
        <Stats />
        <Workflow />
        <Demo />
        <Report />
        <Origin />
        <Install />
        <FinalCta />
      </main>
      <Footer />
    </MotionConfig>
  )
}
