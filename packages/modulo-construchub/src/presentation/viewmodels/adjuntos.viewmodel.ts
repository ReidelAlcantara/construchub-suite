// ===================================================================
// VIEWMODEL: Adjuntos de Documentos
// ===================================================================
// Hooks de TanStack Query para subir, listar y eliminar adjuntos.
// Funciona con cualquier refTipo (FACTURA_COMERCIAL, FACTURA_SERVICIO, etc.).
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { RefAdjunto } from '../../domain/types'
import { rutaInterna } from '../../rutas'

export interface AdjuntoItem {
  id: string
  tipo: 'PDF' | 'IMAGEN'
  refTipo: RefAdjunto
  refId: string
  url: string
  nombre: string
  tamaño: number
  mimeType: string
  publicId: string | null
  usuario: { id: string; nombre: string }
  createdAt: string
}

const KEY_BASE = 'adjuntos' as const

export function useAdjuntos(refTipo: RefAdjunto | null, refId: string | null) {
  return useQuery({
    queryKey: [KEY_BASE, refTipo, refId],
    queryFn: async () => {
      if (!refTipo || !refId) return []
      const res = await fetch(
        rutaInterna(`/api/adjuntos?refTipo=${refTipo}&refId=${refId}`),
      )
      if (!res.ok) throw new Error('Error al cargar adjuntos')
      const data = await res.json()
      return data.adjuntos as AdjuntoItem[]
    },
    enabled: !!refTipo && !!refId,
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useSubirAdjunto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      refTipo: RefAdjunto
      refId: string
      archivo: File
      onProgreso?: (porcentaje: number) => void
    }): Promise<AdjuntoItem> => {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        const formData = new FormData()
        formData.append('refTipo', input.refTipo)
        formData.append('refId', input.refId)
        formData.append('archivo', input.archivo)

        xhr.open('POST', '/api/adjuntos')

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && input.onProgreso) {
            const porcentaje = Math.round((e.loaded / e.total) * 100)
            input.onProgreso(porcentaje)
          }
        }

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText)
              resolve(data.adjunto)
            } catch (err) {
              reject(new Error('Respuesta inválida del servidor'))
            }
          } else {
            try {
              const data = JSON.parse(xhr.responseText)
              reject(new Error(data.error ?? `Error ${xhr.status}`))
            } catch {
              reject(new Error(`Error ${xhr.status}`))
            }
          }
        }

        xhr.onerror = () => reject(new Error('Error de red al subir archivo'))
        xhr.send(formData)
      })
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: [KEY_BASE, vars.refTipo, vars.refId],
        refetchType: 'active',
      })
    },
  })
}

export function useEliminarAdjunto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      refTipo: RefAdjunto
      refId: string
    }): Promise<void> => {
      const res = await fetch(rutaInterna(`/api/adjuntos/${input.id}`), { cache: 'no-store',  method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Error al eliminar')
      }
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({
        queryKey: [KEY_BASE, vars.refTipo, vars.refId],
        refetchType: 'active',
      })
    },
  })
}

// ===================================================================
// Modo "pendiente" para subir adjuntos antes de crear el documento
// ===================================================================

export interface AdjuntoPendiente {
  url: string
  publicId: string | null
  nombre: string
  tamaño: number
  mimeType: string
  tipo: 'PDF' | 'IMAGEN'
}

/**
 * Sube un archivo a Cloudinary SIN guardar en la BD.
 * Se usa en formularios de creación (donde aún no hay refId).
 * Devuelve la metadata del archivo pendiente que el caller debe
 * almacenar y luego commitear con `useCommitAdjuntos`.
 */
export function useSubirAdjuntoTemp() {
  return useMutation({
    mutationFn: async (input: {
      archivo: File
      carpeta?: string
      onProgreso?: (porcentaje: number) => void
    }): Promise<AdjuntoPendiente> => {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        const formData = new FormData()
        formData.append('archivo', input.archivo)
        if (input.carpeta) formData.append('carpeta', input.carpeta)

        xhr.open('POST', '/api/adjuntos/temp')

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && input.onProgreso) {
            const porcentaje = Math.round((e.loaded / e.total) * 100)
            input.onProgreso(porcentaje)
          }
        }

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText)
              resolve({
                url: data.url,
                publicId: data.publicId,
                nombre: data.nombre,
                tamaño: data.tamaño,
                mimeType: data.mimeType,
                tipo: data.tipo,
              })
            } catch {
              reject(new Error('Respuesta inválida del servidor'))
            }
          } else {
            try {
              const data = JSON.parse(xhr.responseText)
              reject(new Error(data.error ?? `Error ${xhr.status}`))
            } catch {
              reject(new Error(`Error ${xhr.status}`))
            }
          }
        }

        xhr.onerror = () => reject(new Error('Error de red al subir archivo'))
        xhr.send(formData)
      })
    },
  })
}

/**
 * Elimina un archivo pendiente de Cloudinary (si el usuario cancela
 * el formulario y quiere limpiar). Usa el publicId.
 */
export function useEliminarAdjuntoTemp() {
  return useMutation({
    mutationFn: async (publicId: string): Promise<void> => {
      // Llamamos al DELETE de adjuntos pero pasando solo publicId
      // Como no tenemos ID en BD, usamos el endpoint de temp.
      const res = await fetch(rutaInterna(`/api/adjuntos/temp?publicId=${encodeURIComponent(publicId)}`), { cache: 'no-store', 
        method: 'DELETE',
      })
      if (!res.ok) {
        // No es crítico: el archivo puede quedar "huérfano" en Cloudinary
        console.warn('No se pudo eliminar el archivo temporal de Cloudinary')
      }
    },
  })
}

/**
 * Guarda en BD los adjuntos pendientes asociándolos a un refId real.
 * Se llama DESPUÉS de crear el documento padre (factura, certificación).
 */
export function useCommitAdjuntos() {
  return useMutation({
    mutationFn: async (input: {
      refTipo: RefAdjunto
      refId: string
      adjuntos: AdjuntoPendiente[]
    }): Promise<number> => {
      const res = await fetch(rutaInterna('/api/adjuntos/commit'), { cache: 'no-store', 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al commitear adjuntos')
      return data.count as number
    },
  })
}

/**
 * Formatea bytes a una cadena legible (KB, MB).
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
