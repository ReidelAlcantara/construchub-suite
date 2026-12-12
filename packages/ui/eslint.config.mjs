// ESLint 9 (flat) — F-C.3. Variante REACT de la suite (packages/config,
// estrenada en F-B.7 para control-obra): base JS + typescript-eslint
// recomendado + react-hooks (rules-of-hooks y exhaustive-deps), que es
// justo lo que un paquete de componentes .tsx necesita. Se ignora solo
// el build (dist/).
import { reactConfig } from "@suite/config/eslint/react";

export default reactConfig({
  ignores: ["node_modules/**", "dist/**"],
  rules: {
    // Mismo patrón que sync/precons-datos: los hermanos de un
    // rest-destructure prefijados con _ se descartan a propósito.
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
  },
});
