import { StrictMode } from "react"
import { createRoot, hydrateRoot } from "react-dom/client"
import "@fontsource-variable/geist"
import "@fontsource-variable/geist-mono"
import "./index.css"
import App from "./App.tsx"
import { routeFor } from "./routes.ts"

const root = document.getElementById("root")!
const app = (
  <StrictMode>
    <App route={routeFor(location.pathname, import.meta.env.BASE_URL)} />
  </StrictMode>
)

if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
