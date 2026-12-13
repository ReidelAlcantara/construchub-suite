// ESLint 9 (flat) del módulo Control de Obra (F-D.4): mismo umbral que
// la app de la que nace (reactConfig de @suite/config, la variante
// next queda fuera por las reglas de react-compiler para las vistas
// legacy — paridad primero). La deuda `any` heredada viaja con sus
// archivos: en warning, visible, se paga gradualmente igual que en
// la app (129 contados allí; aquí solo lo que se movió).
import { reactConfig } from "@suite/config/eslint/react";

export default reactConfig({
  ignores: ["node_modules/**", "dist/**", "src/generated/**"],
  rules: {
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
  },
});
