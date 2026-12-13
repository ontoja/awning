import { useRef, useState, type ReactNode } from "react"
import { motion, useScroll, useTransform, type MotionValue } from "motion/react"
import { Bot, Check, Copy } from "lucide-react"

export const ease = [0.22, 1, 0.36, 1] as const

export function Reveal({ children, delay = 0, y = 28, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.9, delay, ease }}
    >
      {children}
    </motion.div>
  )
}

function Word({ word, progress, range }: { word: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.14, 1])
  return (
    <motion.span style={{ opacity }} className="inline-block whitespace-pre">
      {word}{" "}
    </motion.span>
  )
}

export function ScrollWords({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] })
  const words = text.split(" ")
  return (
    <p ref={ref} className={className}>
      {words.map((word, i) => (
        <Word key={i} word={word} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />
      ))}
    </p>
  )
}

export function CopyCommand({ command, className = "" }: { command: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className={`flex max-w-full items-center gap-3 rounded-full border border-white/10 bg-white/[0.06] py-1.5 pr-1.5 pl-5 font-mono text-[13px] text-paper backdrop-blur-xl sm:text-sm ${className}`}>
      <span className="truncate"><span className="text-dim select-none">$ </span>{command}</span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy command"}
        className="flex size-9 flex-none cursor-pointer items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </button>
    </div>
  )
}

export function GithubIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
}

export function Logo({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#f5f5f5" />
      <path d="M7 13h18l-2.2 5.5H9.2z" fill="#0a0a0a" />
      <path d="M9 21.5h14" stroke="#0a0a0a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export const INSTALL_PROMPT = `Install Awning for me. It is an open source toolkit for freelancers who audit, fix and hand over small business websites: https://github.com/ontoja/awning

1. Check that Node.js 22.18 or newer is installed with \`node --version\`. If it is missing or older, tell me how to install it instead of installing it yourself.
2. If you are Claude Code, run \`claude plugin marketplace add ontoja/awning\` and then \`claude plugin install awning@awning\`. Tell me to restart Claude Code so the five Awning skills and the MCP server load.
3. If you are another MCP client (Cursor, Claude Desktop, Windsurf, VS Code), add this server to your MCP configuration and tell me which file you changed:
{"mcpServers":{"awning":{"command":"npx","args":["-y","@awninghq/cli","mcp"]}}}
4. Check the install with \`npx -y @awninghq/cli --version\`, then run \`npx -y @awninghq/cli audit example.com\` and sum up the result in two sentences.

Ask me before changing anything outside your own configuration.`

export function CopyPromptButton({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_PROMPT)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={`flex cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-6 py-3.5 text-sm font-medium text-paper backdrop-blur-xl transition hover:bg-white/[0.14] ${className}`}
    >
      {copied ? <Check className="size-4" /> : <Bot className="size-4" />}
      {copied ? "Prompt copied" : "Copy install prompt"}
    </button>
  )
}
