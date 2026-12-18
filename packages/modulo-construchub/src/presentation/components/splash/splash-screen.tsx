// ===================================================================
// COMPONENTE: SplashScreen
// ===================================================================
// Pantalla de carga con identidad de marca. Se muestra:
//   - Al iniciar la app (mientras se verifica la sesión)
//   - Al cambiar de ejercicio contable (variante breve)
//
// Características:
//   - Logo con animación de escala + glow neón
//   - Tagline "Gestión integral para la construcción turística"
//   - Barra de progreso animada (0 → 100% en `duracion` ms)
//   - Fondo glassmorphism con orbs animados
//   - Respeta tema light/dark automáticamente
// ===================================================================

'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'
import { rutaInterna } from '../../../rutas'

interface SplashScreenProps {
  /** Duración total en ms (default 1500). */
  duracion?: number
  /** Variante visual: 'app' para inicio, 'ejercicio' para cambio de año. */
  variante?: 'app' | 'ejercicio'
  /** Año a mostrar cuando variante === 'ejercicio'. */
  anio?: number
  /** Callback al completar la animación. */
  onComplete?: () => void
}

export function SplashScreen({
  duracion = 1500,
  variante = 'app',
  anio,
  onComplete,
}: SplashScreenProps) {
  const [progreso, setProgreso] = useState(0)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const startTime = Date.now()
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime
      const pct = Math.min(100, (elapsed / duracion) * 100)
      setProgreso(pct)
      if (pct >= 100) {
        clearInterval(interval)
        // Pequeña pausa antes de desaparecer (200ms)
        setTimeout(() => {
          setVisible(false)
          onComplete?.()
        }, 200)
      }
    }, 16) // ~60fps
    return () => clearInterval(interval)
  }, [duracion, onComplete])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.4, ease: 'easeInOut' }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background overflow-hidden"
        >
          {/* === Fondo decorativo: grid + orbs === */}
          <div className="absolute inset-0 bg-grid opacity-40" aria-hidden />
          <motion.div
            className="absolute top-1/4 left-1/4 h-[500px] w-[500px] rounded-full blur-[140px] opacity-25"
            style={{ background: 'var(--primary)' }}
            aria-hidden
            animate={{
              x: [0, 30, 0],
              y: [0, -20, 0],
              opacity: [0.2, 0.35, 0.2],
            }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute bottom-1/4 right-1/4 h-[450px] w-[450px] rounded-full blur-[120px] opacity-20"
            style={{ background: 'var(--accent)' }}
            aria-hidden
            animate={{
              x: [0, -25, 0],
              y: [0, 20, 0],
              opacity: [0.15, 0.3, 0.15],
            }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* === Contenido central === */}
          <div className="relative z-10 flex flex-col items-center gap-8 px-6">
            {/* Logo con halo neón */}
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              {/* Halo pulsante */}
              <motion.div
                className="absolute inset-0 rounded-3xl blur-2xl"
                style={{ background: 'var(--primary)' }}
                aria-hidden
                animate={{ opacity: [0.3, 0.6, 0.3], scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              />
              {/* Logo real — rutaInterna (sesión 37): cada host sirve
                  el isotipo bajo su base; en el shell vive /gestion/…
                  (antes /icons/* era un 404: logo roto del splash). */}
              <div className="relative h-24 w-24 rounded-3xl glass-strong border-glow flex items-center justify-center overflow-hidden">
                <Image
                  src={rutaInterna('/icons/icon-192.png')}
                  alt="ConstrucHub"
                  width={72}
                  height={72}
                  priority
                  className="rounded-2xl"
                />
              </div>
            </motion.div>

            {/* Wordmark + tagline */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="text-center"
            >
              {variante === 'ejercicio' && anio ? (
                <>
                  <motion.h1
                    key={anio}
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="font-display text-7xl sm:text-8xl font-extrabold tracking-tighter text-gradient-animated leading-none"
                  >
                    {anio}
                  </motion.h1>
                  <p className="text-sm text-muted-foreground mt-3 font-mono">
                    Cambiando ejercicio contable...
                  </p>
                </>
              ) : (
                <>
                  <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tighter leading-none">
                    Construc
                    <span className="text-gradient-animated">Hub</span>
                  </h1>
                  <p className="text-sm sm:text-base text-muted-foreground mt-3 max-w-sm">
                    Gestión integral para la construcción turística en Cuba
                  </p>
                </>
              )}
            </motion.div>

            {/* Barra de progreso */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.5 }}
              className="w-48 sm:w-64"
            >
              <div className="h-1 bg-muted/40 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-primary to-accent rounded-full"
                  style={{ width: `${progreso}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground/60 text-center mt-2 font-mono">
                {Math.round(progreso)}%
              </p>
            </motion.div>
          </div>

          {/* Pie con créditos */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            transition={{ duration: 0.5, delay: 0.8 }}
            className="absolute bottom-6 left-0 right-0 text-center text-[10px] text-muted-foreground/50 font-mono"
          >
            ConstrucHub · v1.0 · Construcción turística
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
