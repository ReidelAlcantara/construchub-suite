// ===================================================================
// CONTEXTO: Estado de conexión global
// ===================================================================
// Provee el estado de conexión a toda la aplicación para que:
//   - El indicador en el header lo muestre
//   - Los formularios puedan bloquear escritura cuando offline
//   - Los botones crear/editar/eliminar se deshabiliten
//
// Se inicializa en layout.tsx y se consume vía useConexionContext().
// ===================================================================

'use client'

import { createContext, useContext, ReactNode } from 'react'
import { useConexion, type EstadoConexion } from '@/presentation/viewmodels/conexion.viewmodel'

interface ConexionContextValue {
  estado: EstadoConexion
  online: boolean
  offline: boolean
  verificando: boolean
  ultimoPing: Date | null
  forzarVerificacion: () => void
}

const ConexionContext = createContext<ConexionContextValue | null>(null)

export function ConexionProvider({ children }: { children: ReactNode }) {
  const conexion = useConexion()
  return (
    <ConexionContext.Provider value={conexion}>
      {children}
    </ConexionContext.Provider>
  )
}

export function useConexionContext(): ConexionContextValue {
  const ctx = useContext(ConexionContext)
  if (!ctx) {
    // Fallback si no hay provider (no debería pasar)
    return {
      estado: 'online',
      online: true,
      offline: false,
      verificando: false,
      ultimoPing: null,
      forzarVerificacion: () => {},
    }
  }
  return ctx
}
