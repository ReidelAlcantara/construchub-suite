// ESLint 9 (flat) — F-C.2. Variante TS de la suite (packages/config,
// estrenada en F-C.1): base JS + typescript-eslint recomendado, sin
// reglas de React. Se ignora solo el build (dist/).
import { tsConfig } from "@suite/config/eslint/ts";

export default tsConfig({
  ignores: ["node_modules/**", "dist/**"],
  rules: {
    // Mismo patrón que control-obra: los hermanos de un rest-destructure
    // prefijados con _ se descartan a propósito.
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
  },
});
