// ===================================================================
// COMPONENTE: Hero de la landing page (rediseño futurista)
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import { ArrowRight, Building2, Sparkles, Zap } from 'lucide-react'
import { Logo } from '@/presentation/components/logo'
import { Button } from '@/components/ui/button'

interface HeroProps {
  onAcceder: () => void
}

export function Hero({ onAcceder }: HeroProps) {
  return (
    <section className="relative overflow-hidden min-h-screen flex flex-col">
      {/* Fondo: grid + orbs neón */}
      <div className="absolute inset-0 bg-grid opacity-40" aria-hidden />
      <div
        className="absolute -top-40 -right-40 h-[500px] w-[500px] rounded-full blur-[120px] opacity-30"
        style={{ background: 'oklch(0.78 0.18 195)' }}
        aria-hidden
      />
      <div
        className="absolute -bottom-40 -left-40 h-[500px] w-[500px] rounded-full blur-[120px] opacity-20"
        style={{ background: 'oklch(0.8 0.22 145)' }}
        aria-hidden
      />
      <div
        className="absolute top-1/3 left-1/2 -translate-x-1/2 h-[300px] w-[600px] rounded-full blur-[100px] opacity-10"
        style={{ background: 'oklch(0.7 0.2 280)' }}
        aria-hidden
      />

      <div className="relative z-10 mx-auto max-w-7xl px-6 pt-12 pb-24 flex-1 flex flex-col">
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
            className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs font-medium text-primary w-fit mb-8"
          >
            <Zap className="h-3.5 w-3.5" />
            Plataforma integral · Sector construcción · Cuba
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="font-display text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-extrabold tracking-tighter leading-[0.95] mb-6"
          >
            Construc
            <span className="text-gradient-neon">Hub</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="text-lg sm:text-xl lg:text-2xl text-muted-foreground max-w-2xl leading-relaxed font-light mb-12"
          >
            Gestión inteligente de obras, presupuestos y certificaciones.
            Diseñada para el sector de la construcción turística con
            aislamiento de datos por ejercicio contable.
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
              className="btn-neon group h-14 px-8 text-base rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-all"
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
        </div>

        {/* Stats bar en la parte inferior */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.8 }}
          className="mt-16 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl"
        >
          {[
            { label: 'Módulos', value: '9', icon: Building2 },
            { label: 'Categorías', value: '7+', icon: Sparkles },
            { label: 'Aislamiento', value: '100%', icon: Zap },
            { label: 'Ejercicios', value: '∞', icon: Building2 },
          ].map((stat, i) => {
            const Icon = stat.icon
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.9 + i * 0.1 }}
                className="glass rounded-xl px-4 py-3"
              >
                <Icon className="h-4 w-4 text-primary mb-2" />
                <p className="font-display text-2xl font-bold">{stat.value}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{stat.label}</p>
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}
