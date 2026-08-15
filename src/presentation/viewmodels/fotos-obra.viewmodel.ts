// ===================================================================
// VIEWMODEL: Fotos de Obras
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

const FOTOS_KEY = ['fotos-obra'] as const

export type PeriodoFoto = 'SEMANAL' | 'MENSUAL' | 'DETALLADO'

export interface FotoObraItem {
  id: string
  url: string
  nombre: string
  descripcion: string | null
  fecha: string
  periodo: PeriodoFoto
  mimeType: string
  tamaño: number
  obra: { id: string; nombre: string }
  objetoObra?: { id: string; nombre: string } | null
  usuario: { id: string; nombre: string }
}

export function useFotosObra(filtros?: { obraId?: string; periodo?: PeriodoFoto }) {
  const params = new URLSearchParams()
  if (filtros?.obraId) params.set('obraId', filtros.obraId)
  if (filtros?.periodo) params.set('periodo', filtros.periodo)
  const query = params.toString()

  return useQuery({
    queryKey: [...FOTOS_KEY, filtros?.obraId ?? '', filtros?.periodo ?? ''],
    queryFn: async () => {
      const res = await fetch(`/api/fotos-obra${query ? `?${query}` : ''}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar fotos')
      const data = await res.json()
      return data.fotos as FotoObraItem[]
    },
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useSubirFotoObra() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      archivo: File
      obraId: string
      objetoObraId?: string
      descripcion?: string
      periodo?: PeriodoFoto
      fecha?: string
      onProgreso?: (pct: number) => void
    }) => {
      return new Promise<FotoObraItem>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        const formData = new FormData()
        formData.append('archivo', input.archivo)
        formData.append('obraId', input.obraId)
        if (input.objetoObraId) formData.append('objetoObraId', input.objetoObraId)
        if (input.descripcion) formData.append('descripcion', input.descripcion)
        if (input.periodo) formData.append('periodo', input.periodo)
        if (input.fecha) formData.append('fecha', input.fecha)

        xhr.open('POST', '/api/fotos-obra')
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && input.onProgreso) {
            input.onProgreso(Math.round((e.loaded / e.total) * 100))
          }
        }
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            const data = JSON.parse(xhr.responseText)
            resolve(data.foto)
          } else {
            try {
              const data = JSON.parse(xhr.responseText)
              reject(new Error(data.error ?? `Error ${xhr.status}`))
            } catch {
              reject(new Error(`Error ${xhr.status}`))
            }
          }
        }
        xhr.onerror = () => reject(new Error('Error de red'))
        xhr.send(formData)
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FOTOS_KEY, refetchType: 'active' })
    },
  })
}

export function useEliminarFotoObra() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/fotos-obra/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Error al eliminar')
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FOTOS_KEY, refetchType: 'active' })
    },
  })
}

export function useActualizarFotoObra() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      descripcion?: string
      periodo?: PeriodoFoto
    }) => {
      const res = await fetch(`/api/fotos-obra/${input.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (!res.ok) throw new Error('Error al actualizar')
      const data = await res.json()
      return data.foto
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FOTOS_KEY, refetchType: 'active' })
    },
  })
}
