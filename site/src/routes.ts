import type { ComponentType } from "react"
import Home from "./pages/Home.tsx"
import Docs from "./pages/Docs.tsx"
import Checks from "./pages/Checks.tsx"
import Changelog from "./pages/Changelog.tsx"
import Privacy from "./pages/Privacy.tsx"
import NotFound from "./pages/NotFound.tsx"

export type Route = { path: string; title: string; description: string; Page: ComponentType; star: boolean }

export const routes: Route[] = [
  {
    path: "/",
    title: "Awning – audit, fix and hand over small business websites",
    description: "Open source toolkit for freelancers who build sites for local businesses: client brief, 46-check audit, fixes, local SEO and a handover report.",
    Page: Home,
    star: true,
  },
  {
    path: "/docs/",
    title: "Awning docs: install, audit, fix and hand over sites",
    description: "Install Awning as a CLI, MCP server or Claude Code plugin, then audit, fix, plan and hand over client sites. Every command and option.",
    Page: Docs,
    star: true,
  },
  {
    path: "/checks/",
    title: "All 46 audit checks – Awning",
    description: "Security, mobile, speed, search, contact, privacy and accessibility: every check in the Awning audit, how it is scored and how to pass it.",
    Page: Checks,
    star: true,
  },
  {
    path: "/changelog/",
    title: "Awning changelog: release notes for every version",
    description: "Release notes for Awning, the open source toolkit for auditing, fixing and handing over small business websites.",
    Page: Changelog,
    star: false,
  },
  {
    path: "/privacy/",
    title: "Privacy policy – Awning, no cookies and no tracking",
    description: "This site sets no cookies and uses no tracking. Awning runs on your machine and sends no telemetry.",
    Page: Privacy,
    star: false,
  },
]

export const notFound: Route = {
  path: "/404/",
  title: "Page not found – Awning",
  description: "This page does not exist. Go back to Awning, the open source toolkit for small business websites.",
  Page: NotFound,
  star: false,
}

export function routeFor(pathname: string, base: string) {
  let path = pathname.startsWith(base) ? `/${pathname.slice(base.length)}` : pathname
  path = path.replace(/index\.html$/, "")
  if (!path.endsWith("/")) path += "/"
  return routes.find((route) => route.path === path) ?? notFound
}
