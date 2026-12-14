'use client'

// ===================================================================
// HOOK: Cronograma consolidado de la obra — el radar (v1.34.0)
// ===================================================================
// Carga el RADAR de la obra: todos sus objetos con su cronograma de
// actividades resumido a un semáforo (crítico / atención / ok /
// sin-plan) más los agregados de la obra (avance físico global, fin
// pronosticado, desvío contra el plazo, alertas).
//
//   GET /api/obras/:id/cronograma-consolidado?modalidad=...
//
// La modalidad de conteo de días es la preferencia del negocio
// (localStorage vía useModalidadDias): al cambiar, el radar se
// recalcula con la misma vista que ve el usuario dentro de cada
// cronograma. Compatible web + desktop (apiFetch enruta al backend
// correspondiente).
// ===================================================================

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../../lib/api-fetch'
import type { ModalidadDiasPlazo } from '../../domain/cronograma'
import { rutaInterna } from '../../rutas'

/** El cronograma de un objeto resumido (fechas ISO "YYYY-MM-DD"). */
export interface ResumenObjetoRadar {
  objetoId: string
  nombre: string
  estado: 'sin-plan' | 'ok' | 'atencion' | 'critico'
  totalActividades: number
  terminadas: number
  atrasadas: number
  criticasAtrasadas: number
  sinComenzarVencidas: number
  avanceFisico: number | null
  /** Inicio del plan del objeto (ISO "YYYY-MM-DD"). */
  inicioPlan: string | null
  finPlan: string | null
  finPronostico: string | null
  finPlazo: string | null
  desvioPlazoDias: number | null
  alertasDanger: number
  alertasWarning: number
  titulosAlertas: string[]
}

/** La obra completa vista desde arriba (fechas ISO "YYYY-MM-DD"). */
export interface ConsolidadoRadar {
  objetos: ResumenObjetoRadar[]
  conPlan: number
  objetosCriticos: number
  objetosAtencion: number
  totalAtrasadas: number
  totalCriticasAtrasadas: number
  totalAlertasDanger: number
  totalAlertasWarning: number
  avanceFisico: number | null
  inicioPlan: string | null
  finPlan: string | null
  finPronostico: string | null
  desvioPlazoDias: number | null
  resumen: string
}

/**
 * Estado del radar de una obra. Recarga cuando cambia la obra o la
 * modalidad de conteo; `recargar()` para refrescar tras guardar un
 * parte de avance desde otro componente.
 */
export function useCronogramaConsolidado(
  obraId: string | null,
  modalidad: ModalidadDiasPlazo,
) {
  const [data, setData] = useState<ConsolidadoRadar | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    if (!obraId) {
      setData(null)
      return
    }
    setCargando(true)
    setError(null)
    try {
      const res = await apiFetch<{ consolidado: ConsolidadoRadar }>(
        rutaInterna(`/api/obras/${obraId}/cronograma-consolidado?modalidad=${encodeURIComponent(modalidad)}`),
      )
      setData(res.consolidado)
    } catch (e) {
      setData(null)
      setError(e instanceof Error ? e.message : 'Error al cargar el radar del cronograma')
    } finally {
      setCargando(false)
    }
  }, [obraId, modalidad])

  useEffect(() => {
    void cargar()
  }, [cargar])

  return { data, cargando, error, recargar: cargar }
}
