import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  base: "/awning/",
  define: { __BUILD_YEAR__: JSON.stringify(new Date().getUTCFullYear()) },
  plugins: [react(), tailwindcss()],
})
