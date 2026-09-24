// ===================================================================
// COMPONENTE: InformeComparativoEjercicios
// ===================================================================
// Compara dos ejercicios contables (año A vs año B) mostrando:
//   - Métricas lado a lado (obras, objetos, valor contratado, certificado)
//   - Variación absoluta y porcentual
//   - Top 10 obras con mayor crecimiento
//   - Barra de progreso visual de la variación
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, TrendingUp, TrendingDown, Minus, Building2, HardHat,
  Wallet, Calculator, Trophy, Loader2, GitCompare,
} from 'lucide-react'
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  useEjercicios,
} from '@/presentation/viewmodels/ejercicios.viewmodel'
import {
  useInformeComparativo,
  type InformeComparativoData,
} from '@/presentation/viewmodels/informes.viewmodel'
import { GradientText } from '@/presentation/components/ui-futurista'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// === Helpers ===
function formatCUP(n: number): string {
  return (
    new Intl.NumberFormat('es-CU', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(n) + ' CUP'
  )
}

function formatVariacion(v: { absoluta: number; porcentual: number }) {
  const sign = v.absoluta > 0 ? '+' : v.absoluta < 0 ? '' : ''
  const porcentualStr = v.porcentual > 0 ? `+${v.porcentual.toFixed(1)}%` : `${v.porcentual.toFixed(1)}%`
  return {
    absoluta: `${sign}${formatCUP(Math.abs(v.absoluta))}`,
    porcentual: porcentualStr,
    signo: v.absoluta > 0 ? 'up' : v.absoluta < 0 ? 'down' : 'neutral',
  }
}

interface InformeComparativoEjerciciosProps {
  onVolver: () => void
}

export function InformeComparativoEjercicios({ onVolver }: InformeComparativoEjerciciosProps) {
  const { data: ejercicios = [], isLoading: cargandoEjercicios } = useEjercicios()
  const [ejAId, setEjAId] = useState<string>('')
  const [ejBId, setEjBId] = useState<string>('')

  // Auto-seleccionar los dos últimos ejercicios al cargar
  if (!ejAId && !ejBId && ejercicios.length >= 2) {
    setEjBId(ejercicios[0].id) // más reciente
    setEjAId(ejercicios[1].id) // anterior
  }

  const { data, isLoading, error } = useInformeComparativo(
    ejAId || undefined,
    ejBId || undefined,
  )

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-start gap-3"
      >
        <Button variant="ghost" size="sm" onClick={onVolver} className="mt-1">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Volver
        </Button>
        <div className="flex items-center gap-3 flex-1">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-violet-500/20 to-indigo-500/20 border border-violet-500/30 flex items-center justify-center">
            <GitCompare className="h-6 w-6 text-violet-500" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Comparativo de <GradientText variant="neon">Ejercicios</GradientText>
            </h1>
            <p className="text-sm text-muted-foreground">
              Analiza la evolución entre dos ejercicios contables
            </p>
          </div>
        </div>
      </motion.div>

      {/* Selectores de ejercicios */}
      <Card className="border-border/50 bg-card/40">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Ejercicio A (anterior)
              </label>
              <Select value={ejAId} onValueChange={setEjAId} disabled={cargandoEjercicios}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar ejercicio..." />
                </SelectTrigger>
                <SelectContent>
                  {ejercicios.map((e) => (
                    <SelectItem key={e.id} value={e.id} disabled={e.id === ejBId}>
                      {e.nombre} {e.activo && '✓'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                Ejercicio B (más reciente)
              </label>
              <Select value={ejBId} onValueChange={setEjBId} disabled={cargandoEjercicios}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar ejercicio..." />
                </SelectTrigger>
                <SelectContent>
                  {ejercicios.map((e) => (
                    <SelectItem key={e.id} value={e.id} disabled={e.id === ejAId}>
                      {e.nombre} {e.activo && '✓'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Estado loading / error */}
      {isLoading && (
        <Card><CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 mx-auto animate-spin text-primary mb-2" />
          <p className="text-sm text-muted-foreground">Generando análisis comparativo...</p>
        </CardContent></Card>
      )}

      {error && !isLoading && (
        <Card><CardContent className="py-12 text-center">
          <p className="text-sm text-destructive mb-2">Error: {error.message}</p>
          <p className="text-xs text-muted-foreground">
            Necesitas al menos 2 ejercicios contables para comparar.
          </p>
        </CardContent></Card>
      )}

      {/* Resultado */}
      {data && !isLoading && !error && (
        <ComparativoResultado data={data} />
      )}
    </div>
  )
}

// ===================================================================
// Subcomponente: resultado del comparativo
// ===================================================================

function ComparativoResultado({ data }: { data: InformeComparativoData }) {
  const variaciones = [
    {
      label: 'Obras totales',
      icon: Building2,
      valorA: data.metricasA.totalObras,
      valorB: data.metricasB.totalObras,
      unidad: 'obra(s)',
      variacion: data.variaciones.totalObras,
    },
    {
      label: 'Objetos de obra',
      icon: HardHat,
      valorA: data.metricasA.totalObjetos,
      valorB: data.metricasB.totalObjetos,
      unidad: 'objeto(s)',
      variacion: data.variaciones.totalObjetos,
    },
    {
      label: 'Valor contratado',
      icon: Wallet,
      valorA: data.metricasA.valorContratado,
      valorB: data.metricasB.valorContratado,
      unidad: 'CUP',
      variacion: data.variaciones.valorContratado,
      esMoneda: true,
    },
    {
      label: 'Total certificado',
      icon: Calculator,
      valorA: data.metricasA.totalCertificado,
      valorB: data.metricasB.totalCertificado,
      unidad: 'CUP',
      variacion: data.variaciones.totalCertificado,
      esMoneda: true,
    },
    {
      label: 'Pendiente por facturar',
      icon: TrendingUp,
      valorA: data.metricasA.pendienteFacturar,
      valorB: data.metricasB.pendienteFacturar,
      unidad: 'CUP',
      variacion: data.variaciones.pendienteFacturar,
      esMoneda: true,
    },
  ]

  return (
    <div className="space-y-4">
      {/* Métricas comparativas */}
      <div className="space-y-3">
        {variaciones.map((m, i) => {
          const variacion = formatVariacion(m.variacion)
          const Icon = m.icon
          const VariacionIcon =
            variacion.signo === 'up'
              ? TrendingUp
              : variacion.signo === 'down'
                ? TrendingDown
                : Minus
          const colorVariacion =
            variacion.signo === 'up'
              ? 'text-emerald-500'
              : variacion.signo === 'down'
                ? 'text-destructive'
                : 'text-muted-foreground'

          return (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: i * 0.05 }}
            >
              <Card className="border-border/50 bg-card/40">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <p className="text-sm font-medium text-foreground flex-1">{m.label}</p>
                    <Badge
                      className={cn(
                        'text-xs',
                        variacion.signo === 'up'
                          ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                          : variacion.signo === 'down'
                            ? 'bg-destructive/10 text-destructive border-destructive/20'
                            : 'bg-muted/30 text-muted-foreground border-border',
                      )}
                      variant="outline"
                    >
                      <VariacionIcon className="h-3 w-3 mr-1" />
                      {variacion.porcentual}
                    </Badge>
                  </div>

                  {/* Comparación lado a lado */}
                  <div className="grid grid-cols-3 gap-3 items-center">
                    {/* Ejercicio A */}
                    <div className="text-center">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                        {data.ejercicioA.anio}
                      </p>
                      <p className="font-display font-bold text-lg">
                        {m.esMoneda
                          ? formatCUP(m.valorA)
                          : `${m.valorA} ${m.unidad}`}
                      </p>
                    </div>

                    {/* Variación */}
                    <div className="text-center border-x border-border/30 px-2">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                        Variación
                      </p>
                      <p className={cn('font-mono text-sm font-medium', colorVariacion)}>
                        {m.esMoneda ? variacion.absoluta : `${Math.abs(m.variacion.absoluta)} ${m.unidad}`}
                      </p>
                    </div>

                    {/* Ejercicio B */}
                    <div className="text-center">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                        {data.ejercicioB.anio}
                      </p>
                      <p className="font-display font-bold text-lg">
                        {m.esMoneda
                          ? formatCUP(m.valorB)
                          : `${m.valorB} ${m.unidad}`}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {/* Top 10 obras con mayor crecimiento */}
      {data.topObrasCrecimiento.length > 0 && (
        <Card className="border-border/50 bg-card/40">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-4 w-4 text-amber-500" />
              Top 10 obras con mayor variación
            </CardTitle>
            <CardDescription>
              Obras ordenadas por valor absoluto de cambio en valor contratado
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border border-border/50">
              <table className="w-full text-xs">
                <thead className="bg-muted/30 text-muted-foreground text-[10px] uppercase tracking-wide">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">#</th>
                    <th className="px-3 py-2 text-left font-medium">Obra</th>
                    <th className="px-3 py-2 text-right font-medium">{data.ejercicioA.anio}</th>
                    <th className="px-3 py-2 text-right font-medium">{data.ejercicioB.anio}</th>
                    <th className="px-3 py-2 text-right font-medium">Variación</th>
                    <th className="px-3 py-2 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topObrasCrecimiento.map((obra, i) => {
                    const signo =
                      obra.variacionAbsoluta > 0
                        ? 'up'
                        : obra.variacionAbsoluta < 0
                          ? 'down'
                          : 'neutral'
                    const VariacionIcon =
                      signo === 'up'
                        ? TrendingUp
                        : signo === 'down'
                          ? TrendingDown
                          : Minus
                    const color =
                      signo === 'up'
                        ? 'text-emerald-500'
                        : signo === 'down'
                          ? 'text-destructive'
                          : 'text-muted-foreground'
                    return (
                      <tr key={obra.obraId} className="border-t border-border/30 hover:bg-muted/20">
                        <td className="px-3 py-2 text-center text-muted-foreground font-mono">
                          {i + 1}
                        </td>
                        <td className="px-3 py-2 font-medium">{obra.nombre}</td>
                        <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                          {formatCUP(obra.valorA)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatCUP(obra.valorB)}
                        </td>
                        <td className={cn('px-3 py-2 text-right font-mono font-medium', color)}>
                          <span className="inline-flex items-center gap-1">
                            <VariacionIcon className="h-3 w-3" />
                            {signo === 'up' ? '+' : signo === 'down' ? '-' : ''}
                            {formatCUP(Math.abs(obra.variacionAbsoluta))}
                          </span>
                        </td>
                        <td className={cn('px-3 py-2 text-right font-mono', color)}>
                          {obra.variacionPorcentual > 0 ? '+' : ''}
                          {obra.variacionPorcentual.toFixed(1)}%
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
