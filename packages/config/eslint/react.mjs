/**
 * ESLint 9 (flat) — variante REACT (Vite, sin Next) de la suite (F-B.7).
 *
 * Para apps React fuera de Next (control-obra): base JS + TS estricto de
 * typescript-eslint + react-hooks. Se usa el preset `recommended`
 * CLÁSICO (rules-of-hooks + exhaustive-deps) y no el `recommended-latest`
 * del compilador: las reglas del compilador (set-state-in-effect,
 * purity, …) son excelentes para código nuevo, pero marcan patrones
 * heredados de "cargar estado al montar" que en control-obra nunca
 * pasaron por lint — activarlas de golpe haría la CI roja por diseño.
 * Cada app puede activarlas cuando su deuda esté pagada.
 */
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'
import { baseConfig } from './base.mjs'

/**
 * @param {{ ignores?: string[], rules?: Record<string, string | [string, unknown]> }} opciones
 */
export function reactConfig({ ignores = [], rules = {} } = {}) {
  return [
    ...baseConfig({ ignores }),
    // TS estricto: parser de TypeScript + reglas recomendadas de
    // typescript-eslint para **/*.{ts,tsx} (sin esto los .ts se
    // parsearían como JS plano).
    ...tseslint.configs.recommended,
    {
      files: ['**/*.{ts,tsx}'],
      plugins: { 'react-hooks': reactHooks },
      rules: {
        ...reactHooks.configs.recommended.rules,
      },
    },
    { rules },
    // eslint-config-prettier de nuevo al final: las `rules` de la app
    // podrían re-activar algo de estilo por descuido.
    prettier,
  ]
}
