# @suite/config

Configuración compartida de calidad de la suite — **F-B.7** del plan de
fusión. Una sola fuente de verdad para ESLint 9 (flat), TypeScript
estricto y Prettier; las apps la extienden y la CI bloquea por
lint/typecheck.

## Contenido

| Export | Qué da |
|---|---|
| `@suite/config/eslint/base` | `baseConfig({ ignores?, rules? })` — JS recomendado + globals browser/node, para componer variantes o paquetes sin framework. |
| `@suite/config/eslint/next` | `nextConfig({ ignores?, rules? })` — core-web-vitals + typescript de `eslint-config-next` + prettier. Para apps Next.js. |
| `@suite/config/eslint/react` | `reactConfig({ ignores?, rules? })` — base + TS estricto de `typescript-eslint` + react-hooks (preset clásico). Para apps React fuera de Next (Vite). |
| `@suite/config/tsconfig/base.json` | TS estricto para resolución bundler: `target` ES2022, `strict` completo, `isolatedModules`, `moduleDetection: force`… Las apps extienden y solo declaran lo suyo (`jsx`, `paths`, `plugins`). |
| `@suite/config/prettier` | Prettier compartido (deliberadamente mínimo: `printWidth: 100`). |

## Cómo la extiende una app

```js
// eslint.config.mjs (app Next.js)
import { nextConfig } from "@suite/config/eslint/next";

export default nextConfig({
  ignores: ["node_modules/**", ".next/**", "src/generated/**"],
  rules: { /* excepciones de la app, documentadas */ },
});
```

```json
// tsconfig.json
{ "extends": "@suite/config/tsconfig/base.json", "compilerOptions": { "jsx": "react-jsx", "paths": { "@/*": ["./src/*"] } } }
```

```json
// package.json
{ "devDependencies": { "@suite/config": "workspace:*" }, "prettier": "@suite/config/prettier" }
```

## Decisiones de diseño (por qué así)

- **Las variantes importan los plugins ellos mismos** (`typescript-eslint`,
  `eslint-plugin-react-hooks`, `eslint-config-prettier` son dependencias de
  este paquete): las apps solo necesitan `eslint` (y `eslint-config-next`
  si son Next, peer opcional). Sin duplicación de stacks de lint.
- **`eslint-config-prettier` SIEMPRE al final** de cada variante: Prettier
  es el único dueño del formato.
- **react usa el preset clásico de react-hooks** (`rules-of-hooks` +
  `exhaustive-deps`) y no el `recommended-latest` del compilador: las reglas
  del compilador (`set-state-in-effect`, `purity`, …) son excelentes para
  código nuevo pero marcan patrones heredados de "cargar estado al montar";
  cada app las activa cuando su deuda esté pagada.
- **Prettier mínimo y sin re-formato histórico**: las apps llegaron con
  estilos distintos (construchub/preconsnav con dobles y `;`, control-obra
  con simples y sin `;`); el config rige para lo nuevo, no para revolver
  git blame de todo el repo.
- **El paquete no está en la matriz de CI**: es configuración pura, sin
  scripts; su calidad la ejercen las apps que la consumen.

## Estado de las apps (F-B.7)

- **construchub**: extiende `nextConfig` con sus excepciones HEREDADAS
  (la lista `off` del repo original, ahora también
  `react-hooks/set-state-in-effect`: 7 usos legados, 2 en componentes
  vendidos de shadcn/ui) y ESTRENA `typecheck` (`tsc --noEmit`) con TS
  estricto completo (sube `noImplicitAny`, verificado en 0 errores).
- **preconsnav**: extiende `nextConfig` sin excepciones (ya linteaba
  limpio); fuera `@eslint/eslintrc` (ya no se usa).
- **control-obra**: ESTRENA lint con `reactConfig`; los 129 `any`
  heredados quedan como warnings visibles (no bloquean) y se pagaron los
  16 arreglos mecánicos reales (código muerto, `prefer-const`,
  `Object.hasOwn`).
