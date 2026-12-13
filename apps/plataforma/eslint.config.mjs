// Lint de la plataforma: variante next de @suite/config (App Router).
// F-D.4: una excepción documentada — el repositorio Prisma del módulo
// Control de Obra (src/servidor/controlobra/repo-prisma.ts) es VERBATIM
// de la app raíz (donde sus `any` son warnings visibles, igual que los
// 129 heredados de F-B.7): aquí se re-bajan a warning para no bifurcar
// el archivo del original que mantiene la app — la deuda se paga igual
// que allí, gradualmente.
import { nextConfig } from "@suite/config/eslint/next"

export default [
  ...nextConfig({
    ignores: ["node_modules/**", ".next/**", "src/generated/**"],
  }),
  {
    files: ["src/servidor/controlobra/repo-prisma.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
]
