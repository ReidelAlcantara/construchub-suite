// ===================================================================
// COMPONENTE: ConexionIndicator — indicador de conexión en header
// ===================================================================
// Muestra el estado de conexión en la barra superior:
//   - 🟢 Online (verde, icono Wifi)
//   - 🔴 Offline (rojo, icono WifiOff)
//   - 🟡 Verificando (ámbar, icono Loader2 spinning)
//
// Click en el indicador → fuerza verificación manual.
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import { Wifi, WifiOff, Loader2 } from 'lucide-react'
import { useConexionContext } from '@/presentation/contexts/conexion-context'
import { cn } from '@/lib/utils'

export function ConexionIndicator() {
  const { estado, forzarVerificacion } = useConexionContext()

  const config = {
    online: {
      icon: Wifi,
      color: 'text-green-500',
      bg: 'bg-green-500/10 hover:bg-green-500/20',
      border: 'border-green-500/20',
      label: 'Online',
      tooltip: 'Conexión estable',
    },
    offline: {
      icon: WifiOff,
      color: 'text-destructive',
      bg: 'bg-destructive/10 hover:bg-destructive/20',
      border: 'border-destructive/20',
      label: 'Offline',
      tooltip: 'Sin conexión. Los cambios no se guardarán.',
    },
    verificando: {
      icon: Loader2,
      color: 'text-amber-500',
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
      label: 'Verificando',
      tooltip: 'Comprobando conexión...',
    },
  }[estado]

  const Icon = config.icon
  const spinning = estado === 'verificando'

  return (
    <motion.button
      onClick={forzarVerificacion}
      title={config.tooltip}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className={cn(
        'flex items-center gap-1.5 h-9 px-2.5 rounded-lg border transition-colors',
        config.bg,
        config.border,
      )}
    >
      <Icon
        className={cn('h-3.5 w-3.5', config.color, spinning && 'animate-spin')}
      />
      <span className={cn('text-xs font-medium hidden sm:inline', config.color)}>
        {config.label}
      </span>
      {/* Punto pulsante para online/offline */}
      {estado !== 'verificando' && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            estado === 'online' ? 'bg-green-500 animate-pulse' : 'bg-destructive',
          )}
        />
      )}
    </motion.button>
  )
}

// ===================================================================
// COMPONENTE: OfflineBanner — banner debajo del header cuando offline
// ===================================================================

import { AlertTriangle } from 'lucide-react'
import { AnimatePresence } from 'framer-motion'

export function OfflineBanner() {
  const { offline } = useConexionContext()

  return (
    <AnimatePresence>
      {offline && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2 }}
          className="px-4 pt-2"
        >
          <div className="rounded-xl bg-destructive/10 border border-destructive/30 px-4 py-2 flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span className="font-medium">Estás offline.</span>
            <span className="text-destructive/80">
              La creación y edición está deshabilitada temporalmente.
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ===================================================================
// HOOK: usePuedeEscribir — para formularios/botones
// ===================================================================
// Hook de conveniencia para que los formularios verifiquen si
// pueden escribir. Cuando offline, devuelve false y los botones
// de crear/editar/eliminar se deshabilitan.

export function usePuedeEscribir(): { puede: boolean; offline: boolean } {
  const { offline } = useConexionContext()
  return { puede: !offline, offline }
}
