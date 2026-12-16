// ===================================================================
// VIEWMODEL: Línea de tiempo unificada de la obra (F-E.4 · FD-10)
// ===================================================================
// «La línea de tiempo unificada de obra incorpora las anotaciones del
// libro de obra (Res. 742/2000)»: una sola cronología que fusiona el
// cronograma CPM (inicio/fin real de actividades, hitos, cierres de
// objeto) con las anotaciones del Libro de Obra de cada expediente —
// servida por /api/obras/:id/linea-tiempo (lectura directa entre
// módulos sobre la base consolidada).
// ===================================================================

'use client'

import { useQuery } from '@tanstack/react-query'
import { rutaInterna } from '../../rutas'
import { fdHabilitado } from '../../flags'

/** Un acontecimiento de la cronología unificada. */
export interface EventoLineaTiempo {
  /** ISO del momento del acontecimiento. */
  fecha: string
  tipo:
    | 'actividad-iniciada'
    | 'actividad-terminada'
    | 'hito'
    | 'anotacion-libro-obra'
    | 'objeto-terminado'
  objetoId: string
  objetoNombre: string
  titulo: string
  detalle: string | null
  /** Actividades: avance 0-100; anotaciones: null. */
  progreso: number | null
  /** Anotaciones: folio del libro físico; resto: null. */
  folio: number | null
  /** Anotaciones: quien la escribió; actividades: responsable. */
  actor: string | null
  /** Anotaciones: foto/escaneo de la página. */
  adjuntoUrl: string | null
  /** Anotaciones: id (deep-link al expediente). */
  refId: string | null
}

/** Respuesta completa de /api/obras/:id/linea-tiempo. */
export interface LineaTiempoData {
  obraId: string
  nombre: string
  fd: string
  objetos: { id: string; nombre: string; expedienteAbierto: boolean }[]
  eventos: EventoLineaTiempo[]
  resumen: {
    totalEventos: number
    porTipo: Record<string, number>
    primeraFecha: string | null
    ultimaFecha: string | null
  }
}

/** Carga la línea de tiempo unificada de la obra (FD-10). */
export function useLineaTiempo(obraId: string) {
  return useQuery<LineaTiempoData>({
    queryKey: ['linea-tiempo', obraId],
    queryFn: async () => {
      const res = await fetch(rutaInterna(`/api/obras/${obraId}/linea-tiempo`), {
        credentials: 'include',
      })
      if (!res.ok) {
        throw new Error(`No se pudo cargar la línea de tiempo (${res.status})`)
      }
      return res.json() as Promise<LineaTiempoData>
    },
    enabled: fdHabilitado('FD-10') && !!obraId,
    staleTime: 60_000,
  })
}
