// ===================================================================
// SUBPATH './dominio' — el dominio PURO del módulo para el servidor
// (F-E.3 · FD-2)
// -------------------------------------------------------------------
// El shell reusa el MISMO motor de saldos/excesos/alertas que las
// vistas del inversionista calculan en el cliente (una sola regla de
// negocio, cero duplicación): la pestaña «Presupuesto y Certificaciones»
// de ConstrucHub (FD-2) y las alertas del cron diario (FD-9) agregan
// las partidas/certificaciones del módulo con ESTAS funciones.
// ===================================================================
export {
  calcularSaldos,
  resumirObra,
  resumirAlertas,
  compararNormativa,
  analizarCertificacion,
  estadoActividad,
  detectarCercaDeTecho,
  keyPartida,
  agruparPartidas,
  UMBRAL_AL_LIMITE_PCT,
  EPS,
  contratadoDe,
  certificadoAcumulado,
} from './domain/motor'
export type { ResumenAlertas, PartidaAgrupada } from './domain/motor'
export type {
  SaldoPartida,
  ResumenObra,
  ComparacionNormativa,
  ExcesoPartida,
  Partida,
  LineaCertificacion,
  ConceptoNormativo,
  Obra,
  Certificacion,
  Suplemento,
} from './shared/types'
export {
  normalizarNombreTaxonomia,
  construirIndiceTaxonomia,
  etapaCanonica,
  brigadaCanonica,
  normalizarTaxonomiaPartida,
} from './domain/taxonomia'
export type { IndiceTaxonomia } from './domain/taxonomia'
