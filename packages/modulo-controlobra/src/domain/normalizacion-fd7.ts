/**
 * FD-7 · Normalización de partidas contra la taxonomía del cronograma
 * CPM de gestión (F-E.4)
 *
 * «La taxonomía de etapas/brigadas del cronograma CPM normaliza
 * partidas» (FD-7): tras importar un presupuesto/suplemento PRECONS,
 * las etapas escritas del Excel se matchean contra las ETAPAS del
 * cronograma CPM del objeto en ConstrucHub y las brigadas vacías o
 * dispersas heredan el RESPONSABLE que la gestión asignó a cada
 * etapa. La taxonomía viaja por la MISMA ruta de FD-1
 * (/obra/api/gestion/obras) — lectura directa entre módulos.
 *
 * Best-effort JAMÁS rompe el import: sin conexión a la plataforma,
 * sin obra matcheada o con FD-7 apagado, se importan las partidas
 * tal como vienen (comportamiento previo) y se devuelve 0.
 */
import { db, nowISO } from '../db'
import { encolar } from '../sync/engine'
import { rutaInterna } from '../rutas'
import { fdHabilitado } from '../flags'
import type { Obra } from '../shared/types'
import {
  construirIndiceTaxonomia,
  normalizarTaxonomiaPartida,
  type IndiceTaxonomia,
} from './taxonomia'

/** La taxonomía del objeto de gestión, según el contrato de la ruta FD-1. */
interface ObjetoGestionFD1 {
  id: string
  numeroContrato: string
  etapas: string[]
  brigadas: string[]
}

/** Carga el índice de la taxonomía del cronograma CPM del contrato. */
export async function cargarIndiceTaxonomia(obra: Obra): Promise<IndiceTaxonomia | null> {
  if (!fdHabilitado('FD-7')) return null
  try {
    const res = await fetch(rutaInterna('/api/gestion/obras'), { credentials: 'include' })
    if (!res.ok) return null
    const data = (await res.json()) as {
      obras: { objetos: ObjetoGestionFD1[] }[]
    }
    const contrato = obra.numeroContrato.trim().toLowerCase()
    const objeto = data.obras
      .flatMap((o) => o.objetos)
      .find((ob) => ob.numeroContrato.trim().toLowerCase() === contrato)
    if (!objeto) return null
    // El índice une cada etapa con su responsable: en la ruta FD-1 las
    // etapas son los nombres de actividades y las brigadas sus
    // responsables; para heredar brigada por etapa reconstruimos el
    // pareamiento por posición (la ruta emite ambos en el mismo orden
    // — nombres de actividades y responsables de actividades).
    return construirIndiceTaxonomia(
      objeto.etapas.map((nombre, i) => ({ nombre, responsable: objeto.brigadas[i] ?? null })),
      objeto.brigadas,
    )
  } catch {
    return null
  }
}

/**
 * Normaliza etapa/brigada de TODAS las partidas vivas de la obra
 * contra la taxonomía del cronograma CPM. Devuelve cuántas cambian.
 */
export async function normalizarPartidasFD7(obraId: string): Promise<number> {
  const obra = await db.obras.get(obraId)
  if (!obra || obra.deleted) return 0
  const indice = await cargarIndiceTaxonomia(obra)
  if (!indice) return 0

  const vivas = await db.partidas.where('obraId').equals(obraId).filter((p) => !p.deleted).toArray()
  const ts = nowISO()
  let n = 0
  for (const p of vivas) {
    const { etapa, brigada, cambio } = normalizarTaxonomiaPartida(p, indice)
    if (!cambio) continue
    p.etapa = etapa
    p.brigada = brigada
    p.updatedAt = ts
    p.rev++
    await db.partidas.put(p)
    // La partida normalizada viaja al servidor (LWW: rev+1 gana).
    await encolar('partida', p.id, 'upsert', p)
    n++
  }
  return n
}
