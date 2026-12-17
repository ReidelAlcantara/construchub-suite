'use client'

// ===================================================================
// REGISTROSW — montaje del service worker del shell (PWA instalable)
// ===================================================================
// Patrón del RegistroSW del módulo de obra, ajustado al shell:
//  · solo https: en desarrollo el SW público no existe en el puerto
//    de dev y no debe ensuciarse el log;
//  · registra /sw.js en la RAÍZ (scope /): el shell sirve a los tres
//    módulos montados (/precons, /obra, /gestion) y sus APIs quedan
//    explícitamente fuera del SW (siempre red) dentro de sw.js.
// ===================================================================
import { useEffect } from 'react'

export default function RegistroSW() {
  useEffect(() => {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return null
}
