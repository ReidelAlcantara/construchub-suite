/**
 * ESLint 9 (flat) — variante TS (sin framework) de la suite (F-C.1).
 *
 * Para paquetes TypeScript compartidos sin React ni Next (precons-datos,
 * y los que trae la fase C: sync, ui, auth): base JS + parser de
 * TypeScript + reglas recomendadas de typescript-eslint. Es exactamente
 * la variante react menos las reglas de hooks — el mismo preset
 * `recommended` clásico que usan las apps, para que el umbral de calidad
 * sea idéntico en apps y paquetes.
 */
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'
import { baseConfig } from './base.mjs'

/**
 * @param {{ ignores?: string[], rules?: Record<string, string | [string, unknown]> }} opciones
 *   ignores — rutas que el paquete no quiere lintear (generados, build).
 *   rules   — excepciones o ajustes; van DESPUÉS del preset TS.
 */
export function tsConfig({ ignores = [], rules = {} } = {}) {
  return [
    ...baseConfig({ ignores }),
    // TS estricto: parser de TypeScript + reglas recomendadas de
    // typescript-eslint para **/*.{ts,tsx} (sin esto los .ts se
    // parsearían como JS plano).
    ...tseslint.configs.recommended,
    { rules },
    // eslint-config-prettier de nuevo al final: las `rules` del paquete
    // podrían re-activar algo de estilo por descuido.
    prettier,
  ]
}
