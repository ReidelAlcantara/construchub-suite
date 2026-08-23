// ===================================================================
// VIEWMODEL: Objetos de Obra
// ===================================================================
// Hook con TanStack Query para listar, crear, actualizar y eliminar
// objetos de obra. Los objetos SÍ se aíslan por ejercicio contable.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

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
      const res = await fetch(`/api/obras/${obraId}/objetos`)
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
        // Relaciones.
        obraId: string
        ejercicioId: string
        usuarioId: string
        nombreObra: string
        nombreResponsable: string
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
      // Valores financieros opcionales (CUP).
      valorContratoInicial?: number | null
      suplemento1?: number | null
      suplemento2?: number | null
      suplemento3?: number | null
      suplemento4?: number | null
    }) => {
      const { obraId, ...datos } = input
      const res = await fetch(`/api/obras/${obraId}/objetos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al crear objeto')
      }
      return data.objeto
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
      // Valores financieros opcionales (CUP).
      valorContratoInicial?: number | null
      suplemento1?: number | null
      suplemento2?: number | null
      suplemento3?: number | null
      suplemento4?: number | null
    }) => {
      const { id, ...datos } = input
      const res = await fetch(`/api/objetos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al actualizar objeto')
      }
      return data.objeto
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: objetosKey(obraId), refetchType: 'active' })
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
      const res = await fetch(`/api/objetos/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al eliminar objeto')
      }
      return data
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
      const res = await fetch(`/api/obras/${obraId}/objetos?${urlParams}`)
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
