// ===================================================================
// COMPONENTE: ChangelogPanel — historial de versiones
// ===================================================================
// Muestra el historial completo de versiones de ConstrucHub con
// los cambios de cada una. Se accede desde Configuración › Sistema.
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import {
  ArrowLeft, GitBranch, Sparkles, Wrench, Bug, AlertTriangle,
  RefreshCw, CheckCircle2, Calendar,
} from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import { VERSIONES, VERSION_ACTUAL, type CambioVersion } from '../../../domain/changelog/versions'
import { GradientText } from '../ui-futurista'
import { cn } from '../../../lib/utils'

interface ChangelogPanelProps {
  onVolver: () => void
}

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('es-CU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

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

const LABELS_POR_TIPO: Record<CambioVersion['tipo'], string> = {
  feature: 'Nueva función',
  fix: 'Corrección',
  refactor: 'Refactor',
  breaking: 'Cambio breaking',
}

export function ChangelogPanel({ onVolver }: ChangelogPanelProps) {
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* === HEADER === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <Button variant="ghost" size="icon" onClick={onVolver} className="h-10 w-10">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Historial de <GradientText>Versiones</GradientText>
          </h1>
          <p className="text-xs text-muted-foreground">
            Versión actual: <span className="font-mono font-bold text-primary">{VERSION_ACTUAL}</span>
          </p>
        </div>
      </motion.div>

      {/* === LEYENDA === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="flex flex-wrap gap-2"
      >
        {Object.entries(LABELS_POR_TIPO).map(([tipo, label]) => {
          const Icon = ICONOS_POR_TIPO[tipo as CambioVersion['tipo']]
          return (
            <div
              key={tipo}
              className={cn(
                'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                COLORES_POR_TIPO[tipo as CambioVersion['tipo']],
              )}
            >
              <Icon className="h-3 w-3" />
              {label}
            </div>
          )
        })}
      </motion.div>

      {/* === TIMELINE DE VERSIONES === */}
      <div className="relative space-y-4">
        {/* Línea vertical del timeline */}
        <div className="absolute left-[19px] top-0 bottom-0 w-px bg-border/50" aria-hidden />

        {VERSIONES.map((version, idx) => {
          const esActual = version.version === VERSION_ACTUAL
          return (
            <motion.div
              key={version.version}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.15 + idx * 0.05 }}
              className="relative pl-12"
            >
              {/* Punto del timeline */}
              <div
                className={cn(
                  'absolute left-0 top-1 h-10 w-10 rounded-full flex items-center justify-center border-2 z-10',
                  esActual
                    ? 'bg-gradient-to-br from-primary to-accent border-primary-foreground/20 shadow-lg shadow-primary/30 animate-pulse-neon'
                    : 'bg-card border-border',
                )}
              >
                {esActual ? (
                  <CheckCircle2 className="h-5 w-5 text-primary-foreground" />
                ) : (
                  <GitBranch className="h-4 w-4 text-muted-foreground" />
                )}
              </div>

              {/* Card de la versión */}
              <div
                className={cn(
                  'rounded-2xl border p-5 transition-all',
                  esActual
                    ? 'glass border-primary/30 shadow-md shadow-primary/10'
                    : 'border-border/50 bg-card/40',
                )}
              >
                {/* Header de la versión */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-xl font-bold">
                      v{version.version}
                    </span>
                    {esActual && (
                      <Badge className="bg-gradient-to-r from-primary to-accent text-primary-foreground">
                        Actual
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDate(version.fecha)}
                  </div>
                </div>

                {/* Título de la versión */}
                <p className="text-sm font-medium mb-3 text-foreground/80">
                  {version.titulo}
                </p>

                {/* Lista de cambios */}
                <ul className="space-y-1.5">
                  {version.cambios.map((cambio, cambioIdx) => {
                    const Icon = ICONOS_POR_TIPO[cambio.tipo]
                    return (
                      <li
                        key={cambioIdx}
                        className="flex items-start gap-2 text-sm"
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
            </motion.div>
          )
        })}
      </div>

      {/* === FOOTER === */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.3 + VERSIONES.length * 0.05 }}
        className="text-center text-xs text-muted-foreground/60 py-4"
      >
        <div className="flex items-center justify-center gap-1.5">
          <Wrench className="h-3.5 w-3.5" />
          ConstrucHub · {VERSIONES.length} versiones registradas
        </div>
      </motion.div>
    </div>
  )
}
