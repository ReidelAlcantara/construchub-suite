'use client'

// ===================================================================
// ARRANQUE DEL AUTO-SYNC — la pata que vivía en App.tsx (F-D.2)
// ===================================================================
// Componente nulo (no renderiza nada): su único efecto es encender el
// motor de sincronización (@suite/sync vía src/sync/engine.ts) igual
// que hacía el App de Vite al montarse.
// ===================================================================
import { useEffect } from 'react'
import { iniciarAutoSync } from '../sync/engine'

export function VigiaAutoSync() {
  useEffect(() => {
    iniciarAutoSync()
  }, [])

  return null
}
