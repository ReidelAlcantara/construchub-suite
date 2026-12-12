// ESLint 9 (flat) — F-C.4. Variante TS de la suite (packages/config):
// el paquete es servidor puro (mejor sin react: ni hooks ni jsx).
import { tsConfig } from "@suite/config/eslint/ts";

export default tsConfig({
  ignores: ["node_modules/**", "dist/**"],
  rules: {
    // Mismo patrón que sync/precons-datos/ui: los hermanos de un
    // rest-destructure prefijados con _ se descartan a propósito.
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
  },
});
