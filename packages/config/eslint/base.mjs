/**
 * ESLint 9 (flat) — config BASE de la suite (F-B.7).
 *
 * JS recomendado + globals de navegador y Node, pensado para ser
 * compuesto por las variantes (next.mjs, react.mjs) o usado directo
 * en paquetes sin framework. Termina SIEMPRE en eslint-config-prettier
 * para que Prettier sea el único dueño del formato (reglas de estilo
 * desactivadas al final de la cadena).
 */
import eslint from '@eslint/js'
import prettier from 'eslint-config-prettier'
import globals from 'globals'

/**
 * @param {{ ignores?: string[], rules?: Record<string, string | [string, unknown]> }} opciones
 *   ignores — rutas que la app no quiere lintear (generados, datos).
 *   rules   — excepciones o ajustes de la app; van DESPUÉS del base.
 */
export function baseConfig({ ignores = [], rules = {} } = {}) {
  return [
    { ignores },
    eslint.configs.recommended,
    {
      languageOptions: {
        ecmaVersion: 2024,
        sourceType: 'module',
        globals: { ...globals.browser, ...globals.node },
      },
    },
    { rules },
    prettier,
  ]
}
