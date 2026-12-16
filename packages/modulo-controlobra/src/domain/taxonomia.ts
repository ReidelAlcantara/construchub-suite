/**
 * FD-7 · Taxonomía de etapas/brigadas del cronograma CPM (F-E.4)
 *
 * «La taxonomía de etapas/brigadas del cronograma CPM normaliza
 * partidas» (FD-7): los presupuestos PRECONS traen etapas escritas
 * de mil formas («CIMENTACIÓN», «1002 Trabajos preliminares»,
 * «Especialidad : Estructuras») y las brigadas llegan vacías o con
 * nombres que no coinciden con los responsables del cronograma de
 * gestión. Este dominio puro normaliza AMBOS campos contra la
 * taxonomía del cronograma CPM del objeto de ConstrucHub (las
 * actividades definen las etapas; sus responsables, las brigadas),
 * servida por /obra/api/gestion/obras (FD-1).
 */

/** Un nombre taxonómico normalizado para comparar (claves del índice). */
export function normalizarNombreTaxonomia(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // sin acentos
    .toLowerCase()
    .replace(/^\s*\d+(\.\d+)*\s*[-.]?\s*/, '') // sin códigos al inicio («1002 », «1.2. »)
    .replace(/[^a-z0-9ñ\s]/g, ' ') // solo letras/números
    .replace(/\s+/g, ' ')
    .trim()
}

/** Índice de la taxonomía: clave normalizada → nombre canónico. */
export type IndiceTaxonomia = {
  etapas: Map<string, string>
  brigadas: Map<string, string>
  /** Responsable (brigada) que la gestión asignó a cada etapa canónica. */
  responsablePorEtapa: Map<string, string | undefined>
}

/** Construye el índice a partir de la taxonomía del cronograma CPM. */
export function construirIndiceTaxonomia(
  etapasConResponsable: { nombre: string; responsable?: string | null }[],
  brigadas: string[],
): IndiceTaxonomia {
  const etapas = new Map<string, string>()
  const responsablePorEtapa = new Map<string, string | undefined>()
  for (const e of etapasConResponsable) {
    const clave = normalizarNombreTaxonomia(e.nombre)
    if (!clave) continue
    // La PRIMERA aparición gana (orden del cronograma); el responsable
    // se actualiza al último no vacío.
    if (!etapas.has(clave)) etapas.set(clave, e.nombre)
    if (e.responsable) responsablePorEtapa.set(e.nombre, e.responsable)
  }
  const idxBrigadas = new Map<string, string>()
  for (const b of brigadas) {
    const clave = normalizarNombreTaxonomia(b)
    if (!clave) continue
    if (!idxBrigadas.has(clave)) idxBrigadas.set(clave, b)
  }
  return { etapas, brigadas: idxBrigadas, responsablePorEtapa }
}

/** ¿La etapa de una partida matchea una etapa del cronograma? */
export function etapaCanonica(indice: IndiceTaxonomia, etapa: string | undefined): string | null {
  if (!etapa) return null
  const clave = normalizarNombreTaxonomia(etapa)
  if (!clave) return null
  return indice.etapas.get(clave) ?? null
}

/** La brigada canónica: matchea por nombre o hereda el responsable. */
export function brigadaCanonica(
  indice: IndiceTaxonomia,
  brigada: string | undefined,
  etapaCanon: string | null,
): string | null {
  // 1. La brigada escrita matchea una brigada del cronograma → nombre canónico.
  if (brigada) {
    const clave = normalizarNombreTaxonomia(brigada)
    const hit = clave ? indice.brigadas.get(clave) : undefined
    if (hit) return hit
  }
  // 2. Sin brigada (o sin match) pero con etapa: hereda el RESPONSABLE
  //    que la gestión asignó a esa etapa del cronograma CPM.
  if (etapaCanon) {
    const resp = indice.responsablePorEtapa.get(etapaCanon)
    if (resp) return resp
  }
  return null
}

/** Normaliza la etapa/brigada de una partida contra el índice (FD-7). */
export function normalizarTaxonomiaPartida<T extends { etapa?: string; brigada?: string }>(
  partida: T,
  indice: IndiceTaxonomia,
): { etapa: string | undefined; brigada: string | undefined; cambio: boolean } {
  const canon = etapaCanonica(indice, partida.etapa)
  const brig = brigadaCanonica(indice, partida.brigada, canon)
  const etapa = canon ?? partida.etapa
  const brigada = brig ?? partida.brigada
  const cambio = etapa !== partida.etapa || brigada !== partida.brigada
  return { etapa, brigada, cambio }
}
