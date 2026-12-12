// ===================================================================
// REGISTRO DEL SERVICE WORKER — shell offline (PWA instalable)
// ===================================================================
// Antes vivía en src/main.tsx (Vite); en Next (F-D.2) es un componente
// cliente del layout. Solo registra en https: el SW no existe en el
// servidor de desarrollo y no debe ensuciarse el log local.
// ===================================================================
'use client'

import { useEffect } from 'react'

export default function RegistroSW() {
  useEffect(() => {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return null
}
