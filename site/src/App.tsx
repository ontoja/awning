import { MotionConfig } from "motion/react"
import { Footer, Nav } from "./components/layout.tsx"
import { StarToast } from "./components/stars.tsx"
import type { Route } from "./routes.ts"

export default function App({ route }: { route: Route }) {
  const { Page } = route
  return (
    <MotionConfig reducedMotion="user">
      <a href="#main" className="sr-only z-[60] rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <Nav current={route.path} intro={route.path === "/"} />
      <main id="main">
        <Page />
      </main>
      <Footer />
      {route.star && <StarToast />}
    </MotionConfig>
  )
}
