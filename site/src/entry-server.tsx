import { StrictMode } from "react"
import { renderToString } from "react-dom/server"
import App from "./App.tsx"
import { notFound, routes, type Route } from "./routes.ts"

export { notFound, routes }

export function render(route: Route) {
  return renderToString(
    <StrictMode>
      <App route={route} />
    </StrictMode>,
  )
}
