// ===================================================================
// COMPONENTE: Hero — landing page futurista
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import { ArrowRight, Zap, Sparkles, ChevronDown } from 'lucide-react'
import { Logo } from '@/presentation/components/logo'
import { Button } from '@/components/ui/button'

interface HeroProps {
  onAcceder: () => void
}

export function Hero({ onAcceder }: HeroProps) {
  return (
    <section className="relative min-h-screen flex flex-col">
      {/* Fondo: grid + orbs */}
      <div className="absolute inset-0 bg-grid" aria-hidden />
      <div
        className="absolute top-0 right-0 h-[600px] w-[600px] rounded-full blur-[140px] opacity-20"
        style={{ background: 'var(--primary)' }}
        aria-hidden
      />
      <div
        className="absolute bottom-0 left-0 h-[500px] w-[500px] rounded-full blur-[120px] opacity-15"
        style={{ background: 'var(--accent)' }}
        aria-hidden
      />

      <div className="relative z-10 mx-auto max-w-7xl px-6 pt-8 pb-24 flex-1 flex flex-col">
        {/* Top bar */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-20"
        >
          <Logo size={44} />
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-muted-foreground/80 px-3 py-1.5 rounded-full glass">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
            Sistema operativo
          </div>
        </motion.div>

        {/* Hero content */}
        <div className="flex-1 flex flex-col justify-center max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="inline-flex items-center gap-2 rounded-full glass px-4 py-2 text-xs font-medium text-primary w-fit mb-8"
          >
            <Zap className="h-3.5 w-3.5" />
            Plataforma integral · Sector construcción · Cuba
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="font-display text-6xl sm:text-7xl lg:text-8xl xl:text-9xl font-extrabold tracking-tighter leading-[0.9] mb-8"
          >
            Construc
            <span className="text-gradient-animated">Hub</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="text-xl sm:text-2xl lg:text-3xl text-muted-foreground max-w-3xl leading-relaxed font-light mb-12"
          >
            Gestión inteligente de obras, presupuestos, certificaciones y facturas.
            Diseñada para el sector de la construcción turística con aislamiento
            de datos por ejercicio contable y escaneos en la nube.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="flex flex-col sm:flex-row gap-4 items-start"
          >
            <Button
              size="lg"
              onClick={onAcceder}
              className="btn-shimmer group h-14 px-8 text-base rounded-2xl bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-xl shadow-primary/30 hover:shadow-primary/50 transition-all"
            >
              Acceder a la plataforma
              <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Button>
            <div className="flex items-center gap-3 text-sm text-muted-foreground/70">
              <div className="flex -space-x-2">
                <div className="h-8 w-8 rounded-full glass-strong flex items-center justify-center text-xs font-bold text-primary">
                  R
                </div>
                <div className="h-8 w-8 rounded-full glass-strong flex items-center justify-center text-xs font-bold text-accent">
                  +
                </div>
              </div>
              <span>Acceso restringido · Solo usuarios autorizados</span>
            </div>
          </motion.div>

          {/* Stats bar */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.8 }}
            className="mt-20 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl"
          >
            {[
              { label: 'Módulos activos', value: '8' },
              { label: 'Categorías', value: '7' },
              { label: 'Aislamiento', value: '100%' },
              { label: 'Ejercicios', value: '∞' },
            ].map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.9 + i * 0.1 }}
                className="glass rounded-2xl px-5 py-4 border-glow"
              >
                <p className="font-display text-3xl font-bold text-gradient">{stat.value}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">{stat.label}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 1.5 }}
          className="flex flex-col items-center gap-2 text-muted-foreground/40"
        >
          <span className="text-xs">Explora los módulos</span>
          <ChevronDown className="h-4 w-4 animate-bounce" />
        </motion.div>
      </div>
    </section>
  )
}
