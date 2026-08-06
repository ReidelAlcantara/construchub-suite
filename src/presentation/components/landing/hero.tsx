// ===================================================================
// COMPONENTE: Hero de la landing page
// ===================================================================
// Sección principal con título grande, descripción y CTA "Acceder".
// Incluye efectos visuales modernos: gradiente, grid, resplandor.
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import { ArrowRight, Sparkles, Building2 } from 'lucide-react'
import { Logo } from '@/presentation/components/logo'
import { Button } from '@/components/ui/button'

interface HeroProps {
  /** Callback al presionar el botón "Acceder a la plataforma". */
  onAcceder: () => void
}

export function Hero({ onAcceder }: HeroProps) {
  return (
    <section className="relative overflow-hidden">
      {/* Fondo decorativo: grid + resplandores */}
      <div className="absolute inset-0 bg-grid opacity-50" aria-hidden />
      <div
        className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-primary/20 blur-3xl glow-primary"
        aria-hidden
      />
      <div
        className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-accent/20 blur-3xl"
        aria-hidden
      />

      <div className="relative mx-auto max-w-7xl px-6 pt-20 pb-24 lg:pt-28 lg:pb-32">
        {/* Logo y barra superior */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-16"
        >
          <Logo size={48} />
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span>Gestión integral de obras · Turismo</span>
          </div>
        </motion.div>

        {/* Contenido principal */}
        <div className="max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary mb-6"
          >
            <Building2 className="h-3.5 w-3.5" />
            Plataforma para el sector construcción · Cuba
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.05]"
          >
            Construc<span className="text-gradient">Hub</span>
            <br />
            <span className="text-3xl sm:text-4xl lg:text-5xl text-muted-foreground font-semibold">
              Construye el futuro del turismo cubano
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-8 text-lg sm:text-xl text-muted-foreground max-w-2xl leading-relaxed"
          >
            Una plataforma integral para gestionar obras, recursos, movimientos
            financieros y ejercicios contables. Diseñada para el sector de la
            construcción turística con aislamiento de datos por año y por
            usuario.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-10 flex flex-col sm:flex-row gap-4"
          >
            <Button
              size="lg"
              onClick={onAcceder}
              className="group h-14 px-8 text-base rounded-xl"
            >
              Acceder a la plataforma
              <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Button>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <div className="flex -space-x-2">
                <div className="h-8 w-8 rounded-full bg-primary/20 border-2 border-background flex items-center justify-center text-xs font-bold text-primary">
                  R
                </div>
                <div className="h-8 w-8 rounded-full bg-accent/20 border-2 border-background flex items-center justify-center text-xs font-bold text-accent">
                  +
                </div>
              </div>
              <span>Acceso restringido a usuarios autorizados</span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
