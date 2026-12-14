'use client'

// ===================================================================
// HOOK: Línea base del cronograma del objeto (v1.31.0)
// ===================================================================
// Congela y consulta la LÍNEA BASE (fotografía del plan aprobado):
//   - GET    /api/objetos/:id/linea-base   (historial; la 1.ª es la
//             vigente)
//   - POST   /api/objetos/:id/linea-base   (congela desde el servidor
//             las actividades vivas actuales)
//   - DELETE /api/objetos/:id/linea-base?id=…  (elimina una)
// Compatible web + desktop (apiFetch).
// ===================================================================

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../../lib/api-fetch'
import type { EntradaLineaBase } from '../../domain/cronograma-actividades'
import { rutaInterna } from '../../rutas'

/** Línea base tal como llega de la API (DTO del repositorio). */
export interface LineaBaseInfo {
  id: string
  nombre: string
  comentario: string | null
  cantidad: number
  plazoInicio: string | null
  plazoFin: string | null
  createdAt: string
  entradas: EntradaLineaBase[]
}

export function useLineaBase(objetoObraId: string): {
  lineas: LineaBaseInfo[]
  /** La vigente (más reciente) o null si nunca se congeló. */
  vigente: LineaBaseInfo | null
  cargando: boolean
  mutando: boolean
  error: string | null
  recargar: () => Promise<void>
  congelar: (comentario?: string | null) => Promise<void>
  eliminar: (id: string) => Promise<void>
} {
  const [lineas, setLineas] = useState<LineaBaseInfo[]>([])
  const [cargando, setCargando] = useState(true)
  const [mutando, setMutando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    try {
      const data = await apiFetch<{ lineas: LineaBaseInfo[] }>(
        rutaInterna(`/api/objetos/${objetoObraId}/linea-base`),
      )
      setError(null)
      setLineas(Array.isArray(data.lineas) ? data.lineas : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar la línea base')
    } finally {
      setCargando(false)
    }
  }, [objetoObraId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recargar()
  }, [recargar])

  /** POST: congela el plan actual (snapshot del lado del servidor). */
  const congelar = useCallback(
    async (comentario?: string | null) => {
      setMutando(true)
      try {
        await apiFetch(rutaInterna(`/api/objetos/${objetoObraId}/linea-base`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comentario: comentario ?? null }),
        })
        await recargar()
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  /** DELETE: elimina una línea base (la UI confirma antes). */
  const eliminar = useCallback(
    async (id: string) => {
      setMutando(true)
      try {
        await apiFetch(rutaInterna(`/api/objetos/${objetoObraId}/linea-base?id=${encodeURIComponent(id)}`), {
          method: 'DELETE',
        })
        await recargar()
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId, recargar],
  )

  return {
    lineas,
    vigente: lineas[0] ?? null,
    cargando,
    mutando,
    error,
    recargar,
    congelar,
    eliminar,
  }
}
