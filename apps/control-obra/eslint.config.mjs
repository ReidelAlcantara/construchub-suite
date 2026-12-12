// ESLint 9 (flat) — NUEVO en F-B.7: el repo original de control-obra
// nunca definió lint. Arranca con la variante react de la suite
// (packages/config): JS recomendado + TS estricto de typescript-eslint
// + rules-of-hooks/exhaustive-deps (preset clásico de react-hooks v6;
// las reglas del compilador se activan por app cuando su deuda esté
// pagada) + prettier al final. Se ignoran el cliente Prisma generado
// y el build de Vite.
// F-D.2: SE MANTIENE reactConfig (F-B.7). La variante next añade
// react-compiler con reglas de ERROR nuevas para las 9 vistas legacy
// (paridad primero: el baseline es 0 errores + 129 warnings visibles);
// solo se añade .next/** a los ignores del port a Next.
import { reactConfig } from "@suite/config/eslint/react";

export default reactConfig({
  ignores: ["node_modules/**", ".next/**", "dist/**", "src/generated/**"],
  rules: {
    // Deuda heredada VISIBLE: 129 `any` llegaron con código que nunca
    // pasó por lint (importadores, views, motor de sync y las pruebas
    // de F-B.6 con payloads deliberadamente laxos). En warning para
    // que la cuenta se vea sin romper la CI; se paga gradualmente.
    "@typescript-eslint/no-explicit-any": "warn",
    // Convención de la suite: _prefijo = "sé que no se usa" (params
    // reservados por firma, destructuring que excluye la PK…).
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
  },
});
