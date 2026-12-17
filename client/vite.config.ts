import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Dev: `npm run dev` proxies /api to the Express server on :5050, so the browser never needs CORS.
// (Not 5000: macOS AirPlay Receiver listens there. Keep this in step with PORT in server/.env.)
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  server: { proxy: { "/api": "http://127.0.0.1:5050" } },
})
