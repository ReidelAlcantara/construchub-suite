/**
 * Prettier compartido de la suite (F-B.7).
 *
 * Opciones deliberadamente mínimas y cercanas a los valores por defecto:
 * las tres apps llegaron con estilos distintos (construchub/preconsnav
 * con comillas dobles y punto y coma; control-obra con simples y sin
 * punto y coma) y NO se re-formateó el código existente — el config
 * rige para el código nuevo y para quien ejecute `prettier --write`
 * sobre lo que toque. El ajuste del histórico, si se decide, es trabajo
 * de un commit mecánico aparte.
 */
/** @type {import("prettier").Config} */
export default {
  printWidth: 100,
}
