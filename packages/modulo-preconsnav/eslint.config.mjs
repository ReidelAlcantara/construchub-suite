// Lint del módulo PreconsNav: la variante eslint/ts de @suite/config
// (paquete TS sin framework) más los plugins de React que los
// componentes requieren — mismo umbral que las apps.
import { reactConfig } from "@suite/config/eslint/react";

export default reactConfig({
  ignores: ["node_modules/**", "dist/**", "src/generated/**"],
});
