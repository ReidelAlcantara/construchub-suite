// ===================================================================
// VIEWMODEL: Objetos de Obra
// ===================================================================
// Hook con TanStack Query para listar, crear, actualizar y eliminar
// objetos de obra. Los objetos SÍ se aíslan por ejercicio contable.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ejecutarOEncolar } from '../hooks/ejecutar-o-encolar'
import { rutaInterna } from '../../rutas'

/**
 * Genera la clave de cache para los objetos de una obra.
 * Como la API siempre filtra por el ejercicio activo del usuario,
 * no es necesario incluir el ejercicioId en la clave (la sesión lo
 * determina en el servidor).
 */
const objetosKey = (obraId: string) => ['objetos', obraId] as const

/**
 * Hook para listar los objetos de una obra en el ejercicio activo.
 */
export function useObjetosObra(obraId: string | null) {
  return useQuery({
    queryKey: objetosKey(obraId ?? ''),
    queryFn: async () => {
      if (!obraId) return []
      const res = await fetch(rutaInterna(`/api/obras/${obraId}/objetos`))
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar objetos')
      }
      const data = await res.json()
      return data.objetos as Array<{
        id: string
        nombre: string
        constructorContratado: string
        numeroContrato: string
        // Identificación fiscal (v1.23.0: la usa el Informe de
        // Ejecución de Inversiones como fuente del inversionista).
        constructorNit: string | null
        entidadInversionistaNombre: string | null
        entidadInversionistaNit: string | null
        // Valores financieros (CUP) — pueden ser null.
        valorContratoInicial: number | null
        suplemento1: number | null
        suplemento2: number | null
        suplemento3: number | null
        suplemento4: number | null
        // Valores calculados en el backend.
        valorTotalContratado: number | null
        totalCertificado: number
        pendientePorFacturar: number | null
        // Cronograma de ejecución (v1.19.0). Las fechas llegan como
        // ISO string desde la API; el estado se calcula en el cliente
        // con domain/cronograma.ts (sujeto 'objeto').
        fechaInicio: string | null
        fechaFin: string | null
        terminada: boolean
        fechaFinReal: string | null
        // Relaciones.
        obraId: string
        ejercicioId: string
        usuarioId: string
        nombreObra: string
        nombreResponsable: string
        // v1.39.0 — "Última edición" en la tarjeta del objeto: último
        // usuario que abrió o modificó el objeto + momento. null en
        // filas legadas (la UI cae al fallback: responsable + updatedAt).
        nombreUltimaEdicion: string | null
        ultimaEdicionEn: string | null
        // v1.42.0 — continuidad: el original marcado "de continuidad"
        // (con el año al que se pasó) y la copia (con el año del
        // original del que proviene).
        continuidad: boolean
        pasoAEjercicioAnio: number | null
        continuidadDeAnio: number | null
        ejercicioAnio: number
        createdAt: string
        updatedAt: string
      }>
    },
    enabled: !!obraId,
  })
}

/**
 * Hook para crear un nuevo objeto en una obra.
 * Acepta valores financieros opcionales (todos en CUP).
 */
export function useCrearObjeto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      obraId: string
      nombre: string
      constructorContratado: string
      numeroContrato: string
      valorContratoInicial?: number | null
      suplemento1?: number | null
      suplemento2?: number | null
      suplemento3?: number | null
      suplemento4?: number | null
    }) => {
      const { obraId, ...datos } = input
      const result = await ejecutarOEncolar({
        url: `/api/obras/${obraId}/objetos`,
        method: 'POST',
        body: datos,
        descripcion: `Crear objeto "${input.nombre}"`,
        modulo: 'objetos',
      })
      return result.encolada ? null : (result.data as { objeto: unknown }).objeto
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: objetosKey(variables.obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['expedientes'], refetchType: 'active' })
    },
  })
}

/**
 * Hook para actualizar un objeto de obra (incluyendo valores financieros).
 */
export function useActualizarObjeto(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      nombre?: string
      constructorContratado?: string
      numeroContrato?: string
      valorContratoInicial?: number | null
      suplemento1?: number | null
      suplemento2?: number | null
      suplemento3?: number | null
      suplemento4?: number | null
    }) => {
      const { id, ...datos } = input
      const result = await ejecutarOEncolar({
        url: `/api/objetos/${id}`,
        method: 'PATCH',
        body: datos,
        descripcion: `Actualizar objeto ${input.nombre ?? id}`,
        modulo: 'objetos',
      })
      return result.encolada ? null : (result.data as { objeto: unknown }).objeto
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: objetosKey(obraId), refetchType: 'active' })
    },
  })
}

/**
 * Hook para actualizar el cronograma de ejecución de un OBJETO de
 * obra (v1.19.0): plazo (fechaInicio/fechaFin) y marcador de
 * terminado con su fecha real de terminación.
 *
 * Al cambiar el cronograma de un objeto cambia también el cronograma
 * CONSOLIDADO de su obra, por eso se invalidan ambas caches.
 *
 * Si el usuario está offline, la operación se encola en IndexedDB
 * y se sincronizará automáticamente al recuperar conexión.
 */
export function useActualizarCronogramaObjeto(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      fechaInicio?: string | null
      fechaFin?: string | null
      terminada?: boolean
      fechaFinReal?: string | null
    }) => {
      const { id, ...datos } = input
      // Descripción legible para el toast de la cola offline.
      const descripcion =
        datos.terminada === true
          ? 'Marcar objeto de obra como terminado'
          : datos.terminada === false
            ? 'Reabrir objeto de obra (quitar marca de terminado)'
            : 'Actualizar cronograma del objeto (plazo de ejecución)'
      const result = await ejecutarOEncolar({
        url: `/api/objetos/${id}/cronograma`,
        method: 'PATCH',
        body: datos,
        descripcion,
        modulo: 'objetos',
      })
      return result.encolada ? null : (result.data as { objeto: unknown }).objeto
    },
    onSuccess: () => {
      // El cronograma del objeto Y el consolidado de su obra.
      qc.invalidateQueries({ queryKey: objetosKey(obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
    },
  })
}

/**
 * v1.42.0 — Marca el objeto DE CONTINUIDAD y lo pasa al ejercicio
 * destino: crea la copia "tal como está creado" (constructor,
 * contrato, valores, cronograma planificado) con las estadísticas en
 * cero, y marca el original (continuidad, pasoAEjercicioAnio).
 */
export function useMarcarContinuidad(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      objetoId: string
      ejercicioDestinoId: string
    }) => {
      // Pase de ejercicio: SIEMPRE online (transacción atómica en el
      // servidor; no se puede encolar de forma segura).
      const res = await fetch(rutaInterna(`/api/objetos/${input.objetoId}/continuidad`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ejercicioDestinoId: input.ejercicioDestinoId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al pasar el objeto al siguiente ejercicio')
      }
      return data as {
        ok: boolean
        copiaId: string
        anioDestino: number
        actividadesCopiadas: number
        mensaje: string
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: objetosKey(obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['expedientes'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['ejercicios'], refetchType: 'all' })
    },
  })
}

/**
 * Hook para eliminar un objeto de obra.
 */
export function useEliminarObjeto(obraId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await ejecutarOEncolar({
        url: `/api/objetos/${id}`,
        method: 'DELETE',
        descripcion: `Eliminar objeto ${id}`,
        modulo: 'objetos',
      })
      return { ok: true }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: objetosKey(obraId), refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
      qc.invalidateQueries({ queryKey: ['expedientes'], refetchType: 'active' })
    },
  })
}

/**
 * Hook para listar objetos de una obra con paginación server-side.
 *
 * @example
 *   const { data, isLoading } = useObjetosObraPaginado({
 *     obraId: 'abc123',
 *     page: 1,
 *     pageSize: 20,
 *     busqueda: 'Habitación',
 *   })
 */
export function useObjetosObraPaginado(params: {
  obraId: string | null
  page?: number
  pageSize?: number
  busqueda?: string
}) {
  const { obraId, page = 1, pageSize = 20, busqueda = '' } = params
  return useQuery({
    queryKey: ['objetos-pag', obraId, page, pageSize, busqueda],
    queryFn: async () => {
      if (!obraId) return { objetos: [], pagination: { total: 0, page, pageSize, totalPages: 0 } }
      const urlParams = new URLSearchParams()
      urlParams.set('page', String(page))
      urlParams.set('pageSize', String(pageSize))
      if (busqueda) urlParams.set('q', busqueda)
      const res = await fetch(rutaInterna(`/api/obras/${obraId}/objetos?${urlParams}`))
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al cargar objetos')
      }
      const data = await res.json()
      return {
        objetos: data.objetos as Array<Record<string, unknown>>,
        pagination: data.pagination as {
          total: number
          page: number
          pageSize: number
          totalPages: number
        },
      }
    },
    enabled: !!obraId,
    placeholderData: (
      prev: { objetos: Array<Record<string, unknown>>; pagination: { total: number; page: number; pageSize: number; totalPages: number } } | undefined,
    ) => prev,
  })
}
