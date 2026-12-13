'use client'

// ===================================================================
// REGISTRO DEL SERVICE WORKER — shell offline (PWA instalable)
// ===================================================================
// Antes vivía en src/main.tsx (Vite); en Next (F-D.2) es un componente
// cliente del layout. Solo registra en https: el SW no existe en el
// servidor de desarrollo y no debe ensuciarse el log local.
// F-D.4 (módulo montable): montado bajo una base (shell), NO registra —
// el service worker y el manifest son responsabilidad del HUÉSPED;
// el shell aún no es el PWA del módulo (F-D.7 decide su destino final).
// ===================================================================
import { useEffect } from 'react'
import { BASE_RUTAS } from '../rutas'

export default function RegistroSW() {
  useEffect(() => {
    if (BASE_RUTAS) return
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return null
}
