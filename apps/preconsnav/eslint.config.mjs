// ESLint 9 (flat) — extiende la config compartida de la suite (F-B.7:
// packages/config, variante Next). PreconsNav llegó de F-A.4 ya
// linteando limpio: cero excepciones de reglas, solo sus ignores (el
// cliente Prisma generado y el seed de datos empaquetado).
import { nextConfig } from "@suite/config/eslint/next";

export default nextConfig({
  ignores: ["node_modules/**", ".next/**", "public/data/**", "src/generated/**"],
});
