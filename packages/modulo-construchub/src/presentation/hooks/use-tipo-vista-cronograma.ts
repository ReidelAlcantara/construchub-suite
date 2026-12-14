'use client'

// ===================================================================
// HOOK: Tipo de vista del cronograma de actividades (v1.28.0)
// ===================================================================
// Preferencia del negocio: qué TIPO DE CRONOGRAMA se muestra en el
// panel de actividades del objeto — Gantt, físico-financiero,
// curva S o red CPM. Mismo patrón de persistencia que
// use-modalidad-dias: localStorage + evento de sincronización para
// que todos los paneles montados reaccionen al instante.
// ===================================================================

import { useCallback, useEffect, useState } from 'react'
import {
  VISTA_CRONOGRAMA_POR_DEFECTO,
  esVistaCronograma,
  type TipoVistaCronograma,
} from '../../domain/cronograma-actividades'

/** Clave de localStorage donde vive la preferencia. */
export const CLAVE_VISTA_CRONOGRAMA = 'construchub.tipo-vista-cronograma'

/** Nombre del evento de sincronización entre componentes montados. */
const EVENTO_VISTA_CRONOGRAMA = 'construchub:vista-cronograma'

/** Lee y valida la vista guardada (fallback: la por defecto). */
export function leerVistaCronograma(): TipoVistaCronograma {
  if (typeof window === 'undefined') return VISTA_CRONOGRAMA_POR_DEFECTO
  try {
    const guardada = window.localStorage.getItem(CLAVE_VISTA_CRONOGRAMA)
    return esVistaCronograma(guardada) ? guardada : VISTA_CRONOGRAMA_POR_DEFECTO
  } catch {
    return VISTA_CRONOGRAMA_POR_DEFECTO
  }
}

/** Guarda la vista y notifica a todos los hooks montados. */
export function guardarVistaCronograma(vista: TipoVistaCronograma): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CLAVE_VISTA_CRONOGRAMA, vista)
  } catch {
    // Sin persistencia: el cambio solo vive en memoria (evento).
  }
  window.dispatchEvent(new CustomEvent(EVENTO_VISTA_CRONOGRAMA, { detail: vista }))
}

/** Estado reactivo de la vista, sincronizado entre pestañas y paneles. */
export function useVistaCronograma(): {
  vista: TipoVistaCronograma
  establecerVista: (vista: TipoVistaCronograma) => void
} {
  const [vista, setVista] = useState<TipoVistaCronograma>(VISTA_CRONOGRAMA_POR_DEFECTO)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de la preferencia persistida (mismo patrón que use-modalidad-dias)
    setVista(leerVistaCronograma())
  }, [])

  useEffect(() => {
    const alCambiar = (e: Event) => {
      const detalle = (e as CustomEvent).detail
      setVista(esVistaCronograma(detalle) ? detalle : VISTA_CRONOGRAMA_POR_DEFECTO)
    }
    const alCambiarStorage = (e: StorageEvent) => {
      if (e.key === CLAVE_VISTA_CRONOGRAMA) setVista(leerVistaCronograma())
    }
    window.addEventListener(EVENTO_VISTA_CRONOGRAMA, alCambiar)
    window.addEventListener('storage', alCambiarStorage)
    return () => {
      window.removeEventListener(EVENTO_VISTA_CRONOGRAMA, alCambiar)
      window.removeEventListener('storage', alCambiarStorage)
    }
  }, [])

  const establecerVista = useCallback((nueva: TipoVistaCronograma) => {
    guardarVistaCronograma(nueva)
    setVista(nueva)
  }, [])

  return { vista, establecerVista }
}
