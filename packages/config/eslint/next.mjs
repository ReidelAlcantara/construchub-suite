/**
 * ESLint 9 (flat) — variante NEXT de la suite (F-B.7).
 *
 * Para apps de Next.js (construchub, preconsnav): core-web-vitals +
 * typescript de eslint-config-next (que a su vez trae typescript-eslint
 * y las reglas del compilador de react-hooks v6) + prettier al final.
 *
 * NO re-incluye el base.mjs: eslint-config-next ya aporta la base de
 * JS/TS — duplicarla haría que las excepciones de la app se pisen dos
 * veces. La app pasa sus `rules` (excepciones heredadas incluidas) y
 * sus `ignores`.
 *
 * Requiere el peer opcional eslint-config-next ^16 en la app.
 */
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'
import prettier from 'eslint-config-prettier'

/**
 * @param {{ ignores?: string[], rules?: Record<string, string | [string, unknown]> }} opciones
 */
export function nextConfig({ ignores = [], rules = {} } = {}) {
  return [
    { ignores },
    ...nextCoreWebVitals,
    ...nextTypescript,
    { rules },
    prettier,
  ]
}
