// ===================================================================
// COMPONENTE: Service Worker Registration
// ===================================================================
// Registra el service worker para activar capacidades PWA.
// Solo se ejecuta en producción para evitar interferir con HMR.
// ===================================================================

'use client'

import { useEffect } from 'react'

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (
      process.env.NODE_ENV === 'production' &&
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator
    ) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          console.log('[PWA] Service Worker registrado:', reg.scope)
        })
        .catch((err) => {
          console.warn('[PWA] No se pudo registrar el Service Worker:', err)
        })
    }
  }, [])

  return null
}
