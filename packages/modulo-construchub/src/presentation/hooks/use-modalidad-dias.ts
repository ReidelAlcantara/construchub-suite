'use client'

// ===================================================================
// HOOK: Modalidad de conteo de días de plazo (v1.21.0)
// ===================================================================
// Preferencia del negocio: cómo se cuentan los días de plazo del
// cronograma de ejecución — sábados hábiles (por defecto), lunes a
// viernes o días calendario. Ver domain/cronograma.ts.
//
// Persistencia: localStorage (web y desktop comparten la misma
// implementación). Al cambiar la modalidad se emite un evento
// custom (`construchub:modalidad-dias`) para que TODOS los
// componentes montados que usan el hook se recalculen al instante
// (listas, detalle de obra, secciones del cronograma).
//
// El INFORME del objeto lee la modalidad del localStorage al
// solicitarse al API (?modalidad=), de modo que el informe
// respeta la misma preferencia.
// ===================================================================

import { useCallback, useEffect, useState } from 'react'
import {
  MODALIDAD_DIAS_POR_DEFECTO,
  esModalidadDiasPlazo,
  type ModalidadDiasPlazo,
} from '../../domain/cronograma'

/** Clave de localStorage donde vive la preferencia. */
export const CLAVE_MODALIDAD_DIAS = 'construchub.modalidad-dias-plazo'

/** Nombre del evento de sincronización entre componentes montados. */
const EVENTO_MODALIDAD_DIAS = 'construchub:modalidad-dias'

/** Lee y valida la modalidad guardada (fallback: la por defecto). */
export function leerModalidadDias(): ModalidadDiasPlazo {
  if (typeof window === 'undefined') return MODALIDAD_DIAS_POR_DEFECTO
  try {
    const guardada = window.localStorage.getItem(CLAVE_MODALIDAD_DIAS)
    return esModalidadDiasPlazo(guardada) ? guardada : MODALIDAD_DIAS_POR_DEFECTO
  } catch {
    // localStorage bloqueado (modo privado extremo): usar la por defecto.
    return MODALIDAD_DIAS_POR_DEFECTO
  }
}

/** Guarda la modalidad y notifica a todos los hooks montados. */
export function guardarModalidadDias(modalidad: ModalidadDiasPlazo): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CLAVE_MODALIDAD_DIAS, modalidad)
  } catch {
    // Sin persistencia: el cambio solo vive en memoria (evento).
  }
  window.dispatchEvent(new CustomEvent(EVENTO_MODALIDAD_DIAS, { detail: modalidad }))
}

/**
 * Estado reactivo de la modalidad de conteo. Se inicializa en el
 * primer render del cliente con el valor persistido (o el por
 * defecto) y se mantiene sincronizado entre pestañas (evento
 * 'storage') y entre componentes (evento custom).
 */
export function useModalidadDias(): {
  modalidad: ModalidadDiasPlazo
  establecerModalidad: (modalidad: ModalidadDiasPlazo) => void
} {
  const [modalidad, setModalidad] = useState<ModalidadDiasPlazo>(MODALIDAD_DIAS_POR_DEFECTO)

  // Carga inicial: el valor persistido gana al por defecto.
  useEffect(() => {
    setModalidad(leerModalidadDias())
  }, [])

  // Sincronización: cambios desde OTRO componente (custom event) o
  // desde otra pestaña de la misma app (storage event).
  useEffect(() => {
    const alCambiar = (e: Event) => {
      const detalle = (e as CustomEvent).detail
      setModalidad(esModalidadDiasPlazo(detalle) ? detalle : MODALIDAD_DIAS_POR_DEFECTO)
    }
    const alCambiarStorage = (e: StorageEvent) => {
      if (e.key === CLAVE_MODALIDAD_DIAS) setModalidad(leerModalidadDias())
    }
    window.addEventListener(EVENTO_MODALIDAD_DIAS, alCambiar)
    window.addEventListener('storage', alCambiarStorage)
    return () => {
      window.removeEventListener(EVENTO_MODALIDAD_DIAS, alCambiar)
      window.removeEventListener('storage', alCambiarStorage)
    }
  }, [])

  const establecerModalidad = useCallback((nueva: ModalidadDiasPlazo) => {
    guardarModalidadDias(nueva)
    setModalidad(nueva)
  }, [])

  return { modalidad, establecerModalidad }
}
