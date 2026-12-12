// Lint de la plataforma: variante next de @suite/config (App Router).
import { nextConfig } from "@suite/config/eslint/next"

export default nextConfig({
  ignores: ["node_modules/**", ".next/**", "src/generated/**"],
})
