// ===================================================================
// COMPONENTE: Notificación de nueva versión disponible
// ===================================================================
// Verifica periódicamente si hay una nueva versión de la app.
// Si la hay, muestra un diálogo con:
//   - "Actualización de vX.X.X a vX.X.X"
//   - Lista de cambios entre ambas versiones
//   - Botón "Actualizar ahora"
// ===================================================================

'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  RefreshCw, Sparkles, X, GitBranch, Bug, AlertTriangle,
  Calendar,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  obtenerCambiosEntreVersiones,
  VERSION_ACTUAL,
  type VersionInfo,
  type CambioVersion,
} from '@/domain/changelog/versions'
import { cn } from '@/lib/utils'

const CURRENT_VERSION_KEY = 'construchub-version'
const CHECK_INTERVAL = 60 * 1000 // Verificar cada 1 minuto

const ICONOS_POR_TIPO: Record<CambioVersion['tipo'], typeof Sparkles> = {
  feature: Sparkles,
  fix: Bug,
  refactor: RefreshCw,
  breaking: AlertTriangle,
}

const COLORES_POR_TIPO: Record<CambioVersion['tipo'], string> = {
  feature: 'text-primary bg-primary/10',
  fix: 'text-amber-500 bg-amber-500/10',
  refactor: 'text-blue-500 bg-blue-500/10',
  breaking: 'text-destructive bg-destructive/10',
}

export function UpdateNotifier() {
  const [showDialog, setShowDialog] = useState(false)
  const [versionAnterior, setVersionAnterior] = useState<string | null>(null)
  const [versionNueva, setVersionNueva] = useState<string | null>(null)
  const [cambios, setCambios] = useState<VersionInfo[]>([])

  useEffect(() => {
    let mounted = true

    const checkVersion = async () => {
      try {
        const res = await fetch('/api/version', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        const serverVersion = data.version as string

        // Si la versión del servidor es '0.0.0' (no registrada), no hacer nada
        if (serverVersion === '0.0.0') return

        const localVersion = localStorage.getItem(CURRENT_VERSION_KEY)

        // Si no hay versión local o es diferente a la del servidor
        if (localVersion && localVersion !== serverVersion && localVersion !== VERSION_ACTUAL) {
          // Hay una actualización real
          const cambiosEntre = obtenerCambiosEntreVersiones(localVersion, VERSION_ACTUAL)
          if (mounted) {
            setVersionAnterior(localVersion)
            setVersionNueva(VERSION_ACTUAL)
            setCambios(cambiosEntre)
            setShowDialog(true)
          }
        } else if (!localVersion) {
          // Primera visita: guardar la versión actual
          localStorage.setItem(CURRENT_VERSION_KEY, VERSION_ACTUAL)
        } else if (localVersion !== VERSION_ACTUAL) {
          // La versión local no coincide con VERSION_ACTUAL pero podría ser
          // una versión no registrada en el changelog (ej: '2026.8.15.1020')
          // Mostrar diálogo genérico
          if (mounted) {
            setVersionAnterior(localVersion)
            setVersionNueva(VERSION_ACTUAL)
            setCambios([])
            setShowDialog(true)
          }
        }
      } catch {
        // Silencioso: si hay error, no molestar al usuario
      }
    }

    // Verificar inmediatamente
    checkVersion()

    // Verificar periódicamente
    const interval = setInterval(checkVersion, CHECK_INTERVAL)

    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [])

  const handleActualizar = () => {
    // Actualizar la versión local y recargar
    localStorage.setItem(CURRENT_VERSION_KEY, VERSION_ACTUAL)
    window.location.reload()
  }

  const handleMasTarde = () => {
    setShowDialog(false)
  }

  // Contar cambios por tipo
  const totalCambios = cambios.reduce((s, v) => s + v.cambios.length, 0)

  return (
    <AnimatePresence>
      {showDialog && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={handleMasTarde}
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="glass-strong rounded-2xl border border-primary/30 shadow-2xl shadow-primary/20 max-w-lg w-full max-h-[80vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* === HEADER === */}
            <div className="relative p-5 border-b border-border/30">
              <div className="absolute -top-20 left-1/2 -translate-x-1/2 h-40 w-40 rounded-full blur-3xl opacity-20 pointer-events-none" style={{ background: 'var(--primary)' }} />

              <button
                onClick={handleMasTarde}
                className="absolute top-4 right-4 text-muted-foreground/50 hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-start gap-3 mb-3">
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center flex-shrink-0 animate-pulse-neon">
                  <Sparkles className="h-6 w-6 text-primary-foreground" />
                </div>
                <div className="flex-1 pr-6">
                  <h3 className="font-display font-bold text-base">
                    ¡Nueva versión disponible!
                  </h3>
                  <p className="text-xs text-muted-foreground/70 mt-0.5">
                    {versionAnterior && versionNueva ? (
                      <>
                        Actualización de{' '}
                        <span className="font-mono font-bold text-muted-foreground">v{versionAnterior}</span>
                        {' → '}
                        <span className="font-mono font-bold text-primary">v{versionNueva}</span>
                      </>
                    ) : (
                      'Hay una versión actualizada de ConstrucHub'
                    )}
                  </p>
                </div>
              </div>

              {totalCambios > 0 && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground/70 mt-2">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>{totalCambios} cambio(s) en {cambios.length} versión(es)</span>
                </div>
              )}
            </div>

            {/* === LISTA DE CAMBIOS === */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cambios.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  <Sparkles className="h-10 w-10 mx-auto mb-3 text-primary/30" />
                  <p>Mejoras y correcciones varias en esta versión.</p>
                  <p className="text-xs mt-1">Actualiza para ver los cambios.</p>
                </div>
              ) : (
                cambios.map((version) => (
                  <div key={version.version} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm">
                        v{version.version}
                      </span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(version.fecha + 'T00:00:00').toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>

                    <ul className="space-y-1.5">
                      {version.cambios.map((cambio, idx) => {
                        const Icon = ICONOS_POR_TIPO[cambio.tipo]
                        return (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs"
                          >
                            <div
                              className={cn(
                                'flex-shrink-0 h-5 w-5 rounded flex items-center justify-center mt-0.5',
                                COLORES_POR_TIPO[cambio.tipo],
                              )}
                            >
                              <Icon className="h-3 w-3" />
                            </div>
                            <span className="text-muted-foreground leading-relaxed">
                              {cambio.descripcion}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>

            {/* === FOOTER === */}
            <div className="p-5 border-t border-border/30 flex flex-col sm:flex-row gap-2">
              <Button
                variant="outline"
                onClick={handleMasTarde}
                className="flex-1 h-10"
              >
                Más tarde
              </Button>
              <Button
                onClick={handleActualizar}
                className="flex-[2] h-10 btn-shimmer bg-gradient-to-r from-primary to-accent text-primary-foreground"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Actualizar ahora
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
