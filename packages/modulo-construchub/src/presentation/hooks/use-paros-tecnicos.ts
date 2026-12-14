'use client'

// ===================================================================
// HOOK: Paros técnicos del objeto (v1.31.0)
// ===================================================================
// Días de paro técnico del objeto (ciclones, falta de materiales,
// apagones, roturas…): NO consumen plazo en ninguna modalidad.
//   - GET  /api/objetos/:id/paros-tecnicos
//   - PUT  /api/objetos/:id/paros-tecnicos   (reemplaza la lista)
//
// SINCRONIZACIÓN: al guardar se emite el evento custom
// `construchub:paros-tecnicos` (mismo patrón que la modalidad de
// días) para que TODOS los componentes montados que consumen los
// paros —la sección del cronograma de ejecución y el panel del
// cronograma de actividades— refresquen sus cálculos al instante.
// Compatible web + desktop (apiFetch enruta al backend correcto).
// ===================================================================

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../../lib/api-fetch'
import { expandirParos, type ParoTecnico } from '../../domain/cronograma'
import { rutaInterna } from '../../rutas'

/** Nombre del evento de sincronización entre componentes montados. */
export const EVENTO_PAROS_TECNICOS = 'construchub:paros-tecnicos'

export function useParosTecnicos(objetoObraId: string): {
  paros: ParoTecnico[]
  /** Set expandido de días ISO — la forma en que el motor consume. */
  diasParo: ReadonlySet<string>
  cargando: boolean
  mutando: boolean
  error: string | null
  recargar: () => Promise<void>
  guardar: (nuevos: ParoTecnico[]) => Promise<void>
} {
  const [paros, setParos] = useState<ParoTecnico[]>([])
  const [cargando, setCargando] = useState(true)
  const [mutando, setMutando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const recargar = useCallback(async () => {
    try {
      const data = await apiFetch<{ paros: ParoTecnico[] }>(
        rutaInterna(`/api/objetos/${objetoObraId}/paros-tecnicos`),
      )
      setError(null)
      setParos(Array.isArray(data.paros) ? data.paros : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar los paros técnicos')
    } finally {
      setCargando(false)
    }
  }, [objetoObraId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recargar()
  }, [recargar])

  // Sincronización: cambios guardados desde OTRO componente montado
  // (el diálogo vive tanto en la sección del plazo como en el panel).
  useEffect(() => {
    const alCambiar = () => {
      void recargar()
    }
    window.addEventListener(EVENTO_PAROS_TECNICOS, alCambiar)
    return () => {
      window.removeEventListener(EVENTO_PAROS_TECNICOS, alCambiar)
    }
  }, [recargar])

  const guardar = useCallback(
    async (nuevos: ParoTecnico[]) => {
      setMutando(true)
      try {
        const data = await apiFetch<{ paros: ParoTecnico[] }>(
          rutaInterna(`/api/objetos/${objetoObraId}/paros-tecnicos`),
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paros: nuevos }),
          },
        )
        setParos(Array.isArray(data.paros) ? data.paros : nuevos)
        // Notificar a TODOS los consumidores montados (incluido el
        // otro hook en la otra sección) para recalcular al instante.
        window.dispatchEvent(new CustomEvent(EVENTO_PAROS_TECNICOS))
      } finally {
        setMutando(false)
      }
    },
    [objetoObraId],
  )

  const diasParo = expandirParos(paros)
  return { paros, diasParo, cargando, mutando, error, recargar, guardar }
}
