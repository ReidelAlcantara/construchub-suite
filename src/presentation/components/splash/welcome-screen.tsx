// ===================================================================
// COMPONENTE: WelcomeScreen
// ===================================================================
// Pantalla de bienvenida mostrada después de un login exitoso.
// Se muestra como overlay antes de que aparezca el dashboard.
//
// Animaciones:
//   1. Confeti/partículas sutiles de fondo
//   2. Avatar del usuario creciendo (scale 0.5 → 1.2 → 1) con halo
//   3. Texto "¡Bienvenido!" con efecto de aparición
//   4. Nombre del usuario con typewriter (opcional)
//   5. Fade out → dashboard aparece
// ===================================================================

'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, Calendar } from 'lucide-react'

interface WelcomeScreenProps {
  /** Nombre del usuario que inició sesión. */
  nombre: string
  /** Inicial del usuario (para el avatar). Si no se pasa, se calcula. */
  inicial?: string
  /** Año del ejercicio activo (se muestra en el subtítulo). */
  ejercicioAnio?: number | null
  /** Callback al completar la animación. */
  onComplete: () => void
  /** Duración total en ms (default 2200). */
  duracion?: number
}

// Genera posiciones pseudo-aleatorias estables para las partículas
function generarParticulas(cantidad: number) {
  return Array.from({ length: cantidad }, (_, i) => ({
    id: i,
    x: (i * 137.5) % 100, // distribución pseudo-aleatoria estable
    y: (i * 89.3) % 100,
    delay: (i % 10) * 0.1,
    size: 4 + ((i * 13) % 8),
    duration: 2 + ((i * 7) % 3),
  }))
}

const PARTICULAS = generarParticulas(20)

export function WelcomeScreen({
  nombre,
  inicial,
  ejercicioAnio,
  onComplete,
  duracion = 2200,
}: WelcomeScreenProps) {
  const [visible, setVisible] = useState(true)
  const primeraLetra = inicial ?? nombre.charAt(0).toUpperCase()

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false)
      // Pequeña pausa para que termine la animación de salida
      setTimeout(onComplete, 400)
    }, duracion)
    return () => clearTimeout(timer)
  }, [duracion, onComplete])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.4, ease: 'easeInOut' }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background overflow-hidden"
        >
          {/* === Fondo decorativo === */}
          <div className="absolute inset-0 bg-grid opacity-30" aria-hidden />
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[600px] rounded-full blur-[150px] opacity-30"
            style={{ background: 'var(--primary)' }}
            aria-hidden
            animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* === Partículas sutiles === */}
          {PARTICULAS.map((p) => (
            <motion.div
              key={p.id}
              className="absolute rounded-full"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: p.size,
                height: p.size,
                background: p.id % 2 === 0 ? 'var(--primary)' : 'var(--accent)',
                opacity: 0.4,
              }}
              aria-hidden
              initial={{ y: 0, opacity: 0 }}
              animate={{
                y: [0, -30, 0],
                opacity: [0, 0.6, 0],
              }}
              transition={{
                duration: p.duration,
                repeat: Infinity,
                delay: p.delay,
                ease: 'easeInOut',
              }}
            />
          ))}

          {/* === Contenido central === */}
          <div className="relative z-10 flex flex-col items-center gap-6 px-6 text-center">
            {/* Avatar con halo */}
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{
                scale: [0.5, 1.25, 1],
                opacity: [0, 1, 1],
              }}
              transition={{
                duration: 0.9,
                times: [0, 0.7, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative"
            >
              {/* Halo pulsante */}
              <motion.div
                className="absolute inset-0 rounded-full blur-2xl"
                style={{ background: 'var(--primary)' }}
                aria-hidden
                animate={{
                  opacity: [0.4, 0.7, 0.4],
                  scale: [1, 1.15, 1],
                }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              />
              {/* Ring decorativo */}
              <motion.div
                className="absolute -inset-3 rounded-full border-2 border-primary/30"
                aria-hidden
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: [0.8, 1.3, 1.1], opacity: [0, 1, 0.6] }}
                transition={{ duration: 1.2, ease: 'easeOut' }}
              />
              {/* Avatar */}
              <div className="relative h-28 w-28 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center font-display text-5xl font-bold text-primary-foreground shadow-2xl shadow-primary/40">
                {primeraLetra}
              </div>
            </motion.div>

            {/* Texto "¡Bienvenido!" */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="space-y-1"
            >
              <motion.div
                className="flex items-center justify-center gap-2 text-sm text-muted-foreground/70 font-mono uppercase tracking-wider"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                <span>Bienvenido a ConstrucHub</span>
                <Sparkles className="h-3.5 w-3.5 text-accent" />
              </motion.div>

              {/* Nombre del usuario */}
              <motion.h2
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight"
              >
                ¡Hola, <span className="text-gradient-animated">{nombre.split(' ')[0]}</span>!
              </motion.h2>

              {/* Subtítulo con ejercicio activo */}
              {ejercicioAnio && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: 1 }}
                  className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground/80 mt-3"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Ejercicio activo: <strong className="font-mono text-primary">{ejercicioAnio}</strong></span>
                </motion.div>
              )}
            </motion.div>

            {/* Pequeño indicador de carga */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 1.4 }}
              className="flex items-center gap-1.5 text-[10px] text-muted-foreground/50 font-mono"
            >
              <motion.span
                className="h-1 w-1 rounded-full bg-primary"
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1, repeat: Infinity, delay: 0 }}
              />
              <motion.span
                className="h-1 w-1 rounded-full bg-primary"
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1, repeat: Infinity, delay: 0.2 }}
              />
              <motion.span
                className="h-1 w-1 rounded-full bg-primary"
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1, repeat: Infinity, delay: 0.4 }}
              />
              <span className="ml-1">Cargando panel...</span>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
