import type { ReactNode } from "react"
import { PageHeader } from "../components/layout.tsx"
import { ISSUES } from "../site.ts"

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-10 first:border-t-0 first:pt-0">
      <h2 className="text-2xl font-semibold tracking-[-0.03em]">{title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed text-dim">{children}</div>
    </section>
  )
}

const link = "text-paper underline decoration-white/30 underline-offset-4 hover:decoration-white"

export default function Privacy() {
  return (
    <>
      <PageHeader eyebrow="Privacy" title="No cookies. No tracking." lead="This page explains what happens to your data on this website and when you use Awning. Short version: almost nothing." />
      <div className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <div className="max-w-3xl">
        <Block title="This website">
          <p>This site sets no cookies and uses no analytics, ads or tracking tools. It stores two small values in your browser: the GitHub star count for the current visit, and whether you closed the request to star the project.</p>
          <p>
            The site is hosted on GitHub Pages. GitHub receives the technical data any web server needs, such as your IP address, to deliver the pages. See{" "}
            <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" className={link}>GitHub's privacy statement</a>. To show the star count, your browser asks the public GitHub API for the number of stars, with no login.
          </p>
        </Block>
        <Block title="The Awning tool">
          <p>Awning runs on your own computer. It has no account and sends no telemetry. An audit sends requests only to the site you audit, and to Google's PageSpeed Insights API if you set your own key. Results, briefs and reports stay in your project folder.</p>
          <p>The client questionnaire made by <code className="rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.88em] text-paper/90">awning brief form</code> is a single HTML file. It keeps the client's answers in their own browser until they download them or send them to you.</p>
        </Block>
        <Block title="Who is responsible">
          <p>
            Awning is an open source project by Adam Natkaniec. For any question about privacy, <a href={ISSUES} className={link}>contact me through GitHub issues</a>.
          </p>
          <p className="font-mono text-xs text-white/60">Last updated: 13 December 2026</p>
        </Block>
        </div>
      </div>
    </>
  )
}
