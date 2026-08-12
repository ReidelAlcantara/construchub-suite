// ===================================================================
// COMPONENTE: Notificación de nueva versión disponible
// ===================================================================
// Verifica periódicamente si hay una nueva versión de la app.
// Si la hay, muestra un diálogo con botón "Actualizar".
// ===================================================================

'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RefreshCw, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function UpdateNotifier() {
  const [showDialog, setShowDialog] = useState(false)
  const [checking, setChecking] = useState(false)

  // Versión actual guardada en localStorage
  const CURRENT_VERSION_KEY = 'construchub-version'
  const CHECK_INTERVAL = 60 * 1000 // Verificar cada 1 minuto

  useEffect(() => {
    let mounted = true

    const checkVersion = async () => {
      try {
        setChecking(true)
        const res = await fetch('/api/version', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json()
        const serverVersion = data.version

        // Si la versión del servidor es '0.0.0' (no registrada), no hacer nada
        if (serverVersion === '0.0.0') return

        const localVersion = localStorage.getItem(CURRENT_VERSION_KEY)

        // Si no hay versión local o es diferente a la del servidor
        if (localVersion && localVersion !== serverVersion) {
          if (mounted) setShowDialog(true)
        } else if (!localVersion) {
          // Primera visita: guardar la versión actual
          localStorage.setItem(CURRENT_VERSION_KEY, serverVersion)
        }
      } catch {
        // Silencioso: si hay error, no molestar al usuario
      } finally {
        setChecking(false)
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
    fetch('/api/version', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        localStorage.setItem(CURRENT_VERSION_KEY, data.version)
      })
      .finally(() => {
        window.location.reload()
      })
  }

  return (
    <AnimatePresence>
      {showDialog && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 w-[90vw] max-w-md"
        >
          <motion.div
            initial={{ y: 20, scale: 0.95 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="glass-strong rounded-2xl border border-primary/30 shadow-2xl shadow-primary/20 p-5"
          >
            <div className="flex items-start gap-3 mb-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center flex-shrink-0 animate-pulse-neon">
                <Sparkles className="h-5 w-5 text-primary-foreground" />
              </div>
              <div className="flex-1">
                <h3 className="font-display font-bold text-sm">
                  Nueva versión disponible
                </h3>
                <p className="text-xs text-muted-foreground/70 mt-0.5">
                  Hay una versión actualizada de ConstrucHub con mejoras y correcciones.
                  Actualiza para tener la última versión.
                </p>
              </div>
              <button
                onClick={() => setShowDialog(false)}
                className="text-muted-foreground/50 hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Button
              onClick={handleActualizar}
              className="btn-shimmer w-full h-10 bg-gradient-to-r from-primary to-accent text-primary-foreground"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Actualizar ahora
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
