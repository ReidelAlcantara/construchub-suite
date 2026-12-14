'use client'

// ===================================================================
// HOOK: Actividades del cronograma de un objeto (v1.28.0)
// ===================================================================
// Carga y mutaciones del cronograma de ACTIVIDADES del objeto:
//   - GET    /api/objetos/:id/actividades
//   - POST   /api/objetos/:id/actividades            (crear)
//   - PUT    /api/objetos/:id/actividades            (importar lote)
//   - PATCH  /api/objetos/:id/actividades/:aid       (editar)
//   - DELETE /api/objetos/:id/actividades/:aid       (soft-delete)
//   - POST   /api/objetos/:id/actividades/avance     (parte de avance, v1.32.0)
//   - POST   /api/objetos/:id/actividades/dependencias
//   - DELETE /api/objetos/:id/actividades/dependencias
//
// Mantiene el estado local optimista-simple: tras cada mutación se
// recarga la lista completa (el volumen por objeto es de decenas de
// filas; la simplicidad gana). Compatible web + desktop (apiFetch
// enruta al backend correspondiente).
// ===================================================================

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../../lib/api-fetch'
import type { DatosActividad, DatosDependencia, TipoRelacion } from '../../domain/cronograma-actividades'
import { rutaInterna } from '../../rutas'

/** Nuevo plazo del objeto cuando el servidor lo ENSANCHÓ para
 *  cubrir las fechas de las actividades (v1.29.0). ISO "YYYY-MM-DD". */
export interface PlazoExtendidoInfo {
  fechaInicio: string
  fechaFin: string
}

/** Respuesta del GET (DTOs ya con fechas ISO y números planos). */
export interface RespuestaActividades {
  actividades: DatosActividad[]
  dependencias: DatosDependencia[]
  importaciones: {
    id: string
    origen: 'EXCEL' | 'IMAGEN' | 'MANUAL'
    nombreArchivo: string | null
    totalFilas: number
    filasImportadas: number
    advertencias: string | null
    createdAt: string
  }[]
}

/** Entrada para crear/editar una actividad (fechas "YYYY-MM-DD"). */
export interface EntradaActividad {
  codigo?: string | null
  nombre: string
  descripcion?: string | null
  fechaInicio?: string | null
  fechaFin?: string | null
  duracionDias?: number | null
  esHito?: boolean
  progreso?: number
  fechaInicioReal?: string | null
  fechaFinReal?: string | null
  terminada?: boolean
  costoPlanificado?: number | null
  costoEjecutado?: number | null
  responsable?: string | null
  /** v1.29.0: ensanchar el plazo del objeto (solo hacia afuera)
   *  para cubrir las fechas de esta actividad antes de validar. */
  extenderPlazo?: boolean
}

/** Entrada del importador masivo (filas ya normalizadas). */
export interface FilaImportar {
  codigo?: string | null
  nombre: string
  fechaInicio?: string | null
  fechaFin?: string | null
  duracionDias?: number | null
  esHito?: boolean
  progreso?: number | null
  costoPlanificado?: number | null
  responsable?: string | null
}

export function useActividadesCronograma(objetoObraId: string) {
  const [datos, setDatos] = useState<RespuestaActividades>({
    actividades: [],
    dependencias: [],
    importaciones: [],
  })
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mutando, setMutando] = useState(false)

  const recargar = useCallback(async () => {
    try {
      const data = await apiFetch<RespuestaActividades>(
        rutaInterna(`/api/objetos/${objetoObraId}/actividades`),
      )
      setError(null)
      setDatos(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar las actividades')
    } finally {
      setCargando(false)
    }
  }, [objetoObraId])

  useEffect(() => {
    // Carga inicial / recarga al cambiar de objeto: la petición es
    // asíncrona y los setState ocurren tras el await (patrón estándar
    // de carga de datos; el linter lo señala de forma conservadora).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recargar()
  }, [recargar])

  /** POST: crear una actividad; devuelve el id creado y el plazo
   *  del objeto si el servidor lo ensanchó (v1.29.0). */
  const crear = useCallback(
    async (
      entrada: EntradaActividad,
    ): Promise<{ id: string | null; plazoExtendido: PlazoExtendidoInfo | null }> => {
      setMutando(true)
      try {
        const res = await apiFetch<{
          actividad: { id: string }
          plazoExtendido?: PlazoExtendidoInfo | null
        }>(rutaInterna(`/api/objetos/${objetoObraId}/actividades`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entrada),
        })
        await recargar()
        return { id: res.actividad?.id ?? null, plazoExtendido: res.plazoExtendido ?? null }
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  /** PATCH: actualizar una actividad; devuelve el plazo del objeto
   *  si el servidor lo ensanchó (v1.29.0). */
  const actualizar = useCallback(
    async (
      actividadId: string,
      cambios: Partial<EntradaActividad>,
    ): Promise<PlazoExtendidoInfo | null> => {
      setMutando(true)
      try {
        const res = await apiFetch<{ plazoExtendido?: PlazoExtendidoInfo | null }>(
          rutaInterna(`/api/objetos/${objetoObraId}/actividades/${actividadId}`),
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cambios),
          },
        )
        await recargar()
        return res.plazoExtendido ?? null
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  /** DELETE: soft-delete (corta sus dependencias). */
  const eliminar = useCallback(
    async (actividadId: string): Promise<void> => {
      setMutando(true)
      try {
        await apiFetch(rutaInterna(`/api/objetos/${objetoObraId}/actividades/${actividadId}`), {
          method: 'DELETE',
        })
        await recargar()
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  /** v1.32.0: PARTE DE AVANCE — aplicar de una vez los cambios del
   *  avance real de varias actividades (% físico, fechas reales,
   *  terminada). Con extenderPlazo=true el servidor ensancha el plazo
   *  del objeto para cubrir las fechas reales que queden fuera. */
  const guardarAvance = useCallback(
    async (
      cambios: {
        id: string
        progreso?: number
        fechaInicioReal?: string | null
        fechaFinReal?: string | null
        terminada?: boolean
      }[],
      extenderPlazo?: boolean,
    ): Promise<{ actualizadas: number; plazoExtendido: PlazoExtendidoInfo | null }> => {
      setMutando(true)
      try {
        const res = await apiFetch<{
          actualizadas: number
          plazoExtendido?: PlazoExtendidoInfo | null
        }>(rutaInterna(`/api/objetos/${objetoObraId}/actividades/avance`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cambios, extenderPlazo: extenderPlazo === true }),
        })
        await recargar()
        return { actualizadas: res.actualizadas ?? 0, plazoExtendido: res.plazoExtendido ?? null }
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  /** PUT: importación masiva (Excel / imagen / manual). Con
   *  extenderPlazo=true el servidor ensancha el plazo del objeto
   *  al rango del cronograma importado (v1.29.0). */
  const importar = useCallback(
    async (
      filas: FilaImportar[],
      origen: 'EXCEL' | 'IMAGEN' | 'MANUAL',
      nombreArchivo?: string | null,
      extenderPlazo?: boolean,
    ): Promise<{ importadas: number; plazoExtendido: PlazoExtendidoInfo | null }> => {
      setMutando(true)
      try {
        const res = await apiFetch<{
          importadas: number
          plazoExtendido?: PlazoExtendidoInfo | null
        }>(rutaInterna(`/api/objetos/${objetoObraId}/actividades`), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filas, origen, nombreArchivo, extenderPlazo: extenderPlazo === true }),
        })
        await recargar()
        return { importadas: res.importadas, plazoExtendido: res.plazoExtendido ?? null }
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  /** POST dependencias: crear/actualizar vínculo (valida ciclos). */
  const crearDependencia = useCallback(
    async (entrada: {
      predecesoraId: string
      sucesoraId: string
      tipo: TipoRelacion
      lagDias: number
    }): Promise<void> => {
      setMutando(true)
      try {
        await apiFetch(rutaInterna(`/api/objetos/${objetoObraId}/actividades/dependencias`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entrada),
        })
        await recargar()
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  /** DELETE dependencia (por par de actividades). */
  const eliminarDependencia = useCallback(
    async (predecesoraId: string, sucesoraId: string): Promise<void> => {
      setMutando(true)
      try {
        await apiFetch(rutaInterna(`/api/objetos/${objetoObraId}/actividades/dependencias`), {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ predecesoraId, sucesoraId }),
        })
        await recargar()
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  return {
    actividades: datos.actividades,
    dependencias: datos.dependencias,
    importaciones: datos.importaciones,
    cargando,
    error,
    mutando,
    recargar,
    crear,
    actualizar,
    eliminar,
    guardarAvance,
    importar,
    crearDependencia,
    eliminarDependencia,
  }
}
