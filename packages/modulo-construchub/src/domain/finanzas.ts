// ===================================================================
// DOMINIO: Fórmula financiera núcleo de objetos de obra (CAL-03)
// ===================================================================
// ÚNICA fuente de verdad para los valores derivados del contrato:
//
//   valorTotalContratado = valorContratoInicial + Σ suplementos (1..4)
//   pendientePorFacturar = valorTotalContratado - totalCertificado
//
// Antes esta aritmética estaba copiada en 5 puntos del servidor
// (repositorios de objetos y presupuestos, expedientes detallado e
// informes de ejercicio y de objeto): cualquier cambio de regla (un
// quinto suplemento, redondeos) exigía cinco parches sincronizados.
// Ahora todos consumen estas funciones puras.
// ===================================================================

import type { ValoresFinancierosObjeto } from './types'

/** Campos de contrato necesarios para calcular los valores derivados. */
export type CamposContratoObjeto = Pick<
  ValoresFinancierosObjeto,
  | 'valorContratoInicial'
  | 'suplemento1'
  | 'suplemento2'
  | 'suplemento3'
  | 'suplemento4'
>

/** Valores derivados (no almacenados en BD) de un objeto de obra. */
export interface ValoresDerivadosObjeto {
  /** Contrato inicial + suplementos. null si falta el contrato inicial. */
  valorTotalContratado: number | null
  /** Σ (valorCertificado - descuentoMateriales) de certificaciones válidas. */
  totalCertificado: number
  /** Contratado - certificado. Negativo = sobregiro. null sin contrato. */
  pendientePorFacturar: number | null
}

/**
 * Suma los suplementos del contrato (los ausentes cuentan como 0).
 * Exportada por separado porque algunas respuestas exponen la suma
 * como campo propio, además del total contratado.
 */
export function sumarSuplementos(contrato: CamposContratoObjeto): number {
  return (
    (contrato.suplemento1 ?? 0) +
    (contrato.suplemento2 ?? 0) +
    (contrato.suplemento3 ?? 0) +
    (contrato.suplemento4 ?? 0)
  )
}

/**
 * Calcula los valores financieros derivados de un objeto de obra.
 *
 * Regla: si falta el contrato inicial (null), no se puede calcular el
 * total contratado y los valores dependientes también son null.
 * Los suplementos ausentes cuentan como 0.
 *
 * Sobrecargas: el tipo del resultado respeta si el contrato inicial
 * recibido es `null` (resultado null) o `number` (resultado number),
 * para que los consumidores no tengan que forzar tipos.
 *
 * NOTA: quien necesite tratar un contrato ausente como 0 (p. ej. rutas
 * que muestran objetos parciales) debe pasar el campo ya normalizado
 * (Number(valor ?? 0)); la función respeta exactamente lo que recibe.
 */
export function calcularValoresFinancieros(
  contrato: CamposContratoObjeto & { valorContratoInicial: null },
  totalCertificado?: number,
): { valorTotalContratado: null; totalCertificado: number; pendientePorFacturar: null }
export function calcularValoresFinancieros(
  contrato: CamposContratoObjeto & { valorContratoInicial: number },
  totalCertificado?: number,
): { valorTotalContratado: number; totalCertificado: number; pendientePorFacturar: number }
export function calcularValoresFinancieros(
  contrato: CamposContratoObjeto & { valorContratoInicial: number | null },
  totalCertificado?: number,
): ValoresDerivadosObjeto
export function calcularValoresFinancieros(
  contrato: CamposContratoObjeto,
  totalCertificado: number = 0,
): ValoresDerivadosObjeto {
  // Solo se puede calcular el total si hay contrato inicial.
  if (contrato.valorContratoInicial === null) {
    return {
      valorTotalContratado: null,
      totalCertificado,
      pendientePorFacturar: null,
    }
  }

  const valorTotalContratado =
    contrato.valorContratoInicial + sumarSuplementos(contrato)

  return {
    valorTotalContratado,
    totalCertificado,
    pendientePorFacturar: valorTotalContratado - totalCertificado,
  }
}
