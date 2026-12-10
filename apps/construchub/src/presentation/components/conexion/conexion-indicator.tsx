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

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Wifi, WifiOff, Loader2, RefreshCw } from 'lucide-react'
import { useConexionContext } from '@/presentation/contexts/conexion-context'
import { useOperacionesPendientes, useSyncManager } from '@/presentation/hooks/use-sync-manager'
import { ColaSincronizacionDialog } from '@/presentation/components/conexion/cola-sincronizacion-dialog'
import { cn } from '@/lib/utils'

export function ConexionIndicator() {
  const { estado, forzarVerificacion, online } = useConexionContext()
  const pendientes = useOperacionesPendientes()
  const { procesando, forzarSincronizacion } = useSyncManager(online)
  // v1.43.0: el badge abre la cola VISIBLE (ver qué está atascado,
  // reintentar o descartar) en vez de solo disparar la sincronización.
  const [colaAbierta, setColaAbierta] = useState(false)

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
      tooltip:
        pendientes > 0
          ? `Sin conexión. ${pendientes} operación(es) en cola.`
          : 'Sin conexión. Los cambios no se guardarán.',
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
    <div className="flex items-center gap-1.5">
      {/* Badge de operaciones pendientes → abre la cola de sincronización */}
      {pendientes > 0 && (
        <>
          <button
            onClick={() => setColaAbierta(true)}
            title={
              online
                ? `${pendientes} operación(es) en la cola. Clic para ver la cola, reintentar o descartar.`
                : `${pendientes} operación(es) en cola. Se sincronizarán al recuperar conexión.`
            }
            className={cn(
              'flex items-center gap-1.5 h-9 px-2.5 rounded-lg border transition-colors text-xs font-medium',
              online
                ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-500'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-500/70 cursor-not-allowed',
            )}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', procesando && 'animate-spin')} />
            <span className="hidden sm:inline">
              {procesando ? 'Sincronizando...' : `${pendientes} en cola`}
            </span>
          </button>
          <ColaSincronizacionDialog
            open={colaAbierta}
            onOpenChange={setColaAbierta}
            onSincronizar={forzarSincronizacion}
            sincronizando={procesando}
          />
        </>
      )}

      {/* Indicador de conexión */}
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
    </div>
  )
}

// ===================================================================
// COMPONENTE: OfflineBanner — banner debajo del header cuando offline
// ===================================================================

import { AlertTriangle } from 'lucide-react'
import { AnimatePresence } from 'framer-motion'

export function OfflineBanner() {
  const { offline } = useConexionContext()
  const pendientes = useOperacionesPendientes()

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
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-2 flex items-center gap-2 text-sm text-amber-600 dark:text-amber-500">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span className="font-medium">Modo offline activo.</span>
            <span className="text-amber-600/80 dark:text-amber-500/80">
              {pendientes > 0
                ? `Tienes ${pendientes} operación(es) en cola. Se sincronizarán automáticamente al recuperar conexión.`
                : 'Puedes seguir trabajando. Las operaciones se guardarán cuando recuperes conexión.'}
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
// pueden escribir. Cuando offline, los formularios pueden seguir
// funcionando pero las operaciones se encolan en IndexedDB.
// El hook devuelve `puede: false` solo si offline, para que la UI
// muestre el estado correcto (botones mostrarán "Guardar (offline)").

export function usePuedeEscribir(): { puede: boolean; offline: boolean } {
  const { offline } = useConexionContext()
  // Cambio: ahora permitimos escribir offline (la operación se encola),
  // pero seguimos indicando el estado offline para la UI.
  return { puede: true, offline }
}

/**
 * Hook legacy para compatibilidad. Devuelve el comportamiento anterior:
 * bloquear escritura cuando offline. Usar solo en módulos donde la
 * escritura offline NO está soportada (ej: adjuntos que requieren
 * subir archivos binarios grandes).
 */
export function usePuedeEscribirEstricto(): { puede: boolean; offline: boolean } {
  const { offline } = useConexionContext()
  return { puede: !offline, offline }
}
