// ESLint 9 (flat) del módulo ConstrucHub (F-D.5(b)): mismo umbral que
// la app de la que nace (reactConfig de @suite/config — la variante
// next queda fuera por las reglas de react-compiler para los
// componentes legacy, el mismo criterio que F-D.4 aplicó a Control de
// Obra). La deuda heredada viaja con sus archivos (los 88 avisos que
// la app traía documentados en su eslint.config como "conservadas en
// vez de reescribir producción de golpe"): en warning, visibles, se
// pagan gradualmente igual que en la app.
import { reactConfig } from "@suite/config/eslint/react";

export default reactConfig({
  ignores: ["node_modules/**", "dist/**", "src/generated/**"],
  rules: {
    "@typescript-eslint/no-explicit-any": "warn",
    // Deuda documentada heredada de apps/construchub (F-A.3): el repo
    // original nunca corrió lint en CI; se mantiene visible en warning.
    "@typescript-eslint/no-unused-vars": "warn",
    "no-useless-escape": "warn",
    "@typescript-eslint/no-unused-expressions": "warn",
  },
});
