// ESLint 9 (flat) — F-C.1. El paquete no tiene framework: variante TS
// de la suite (packages/config, añadida en esta misma sesión) — base JS
// + typescript-eslint recomendado, el mismo umbral que las apps sin las
// reglas de React. Se ignoran el build (dist/) y nada más: los tests se
// lintean igual que el código.
import { tsConfig } from "@suite/config/eslint/ts";

export default tsConfig({
  ignores: ["node_modules/**", "dist/**"],
  rules: {
    // Mismo patrón que control-obra: los hermanos de un rest-destructure
    // prefijados con _ se descartan a propósito (p. ej. quitar los
    // campos de versión al viajar al cliente).
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
  },
});
