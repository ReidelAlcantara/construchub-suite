// ===================================================================
// COMPONENTE: CartasVsAreasPanel
// ===================================================================
// Dashboard visual que compara, por cada especialidad:
//   - Valor límite (cartas límites)
//   - Valor ejecutado (áreas de ejecución)
//   - % de ejecución
//   - Semáforo verde/amarillo/rojo/gris
//
// Se integra en el detalle del objeto, debajo de los módulos de
// Cartas Límites y Áreas de Ejecución.
//
// Lógica de semáforos:
//   - 🟢 Verde: ejecutado < 80% del límite
//   - 🟡 Amarillo: ejecutado 80-100% del límite
//   - 🔴 Rojo: ejecutado > 100% del límite (sobregirado)
//   - ⚪ Gris: no hay carta límite ni ejecución para esa especialidad
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import {
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Circle,
  TrendingUp,
  TrendingDown,
  Minus,
  ScrollText,
  FolderTree,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  useInformeCartasVsAreas,
  type SemaforoEspecialidad,
} from '@/presentation/viewmodels/informes.viewmodel'
import { ESPECIALIDADES_CARTA_LIMITE } from '@/presentation/viewmodels/cartas-limites.viewmodel'
import { GradientText } from '@/presentation/components/ui-futurista'
import { cn } from '@/lib/utils'

// === Helpers ===
function formatCUP(n: number): string {
  return (
    new Intl.NumberFormat('es-CU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n) + ' CUP'
  )
}

const SEMAFORO_CONFIG: Record<
  SemaforoEspecialidad,
  {
    label: string
    color: string
    bg: string
    border: string
    icon: typeof CheckCircle2
    progressColor: string
  }
> = {
  verde: {
    label: 'En rango',
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/5',
    border: 'border-emerald-500/30',
    icon: CheckCircle2,
    progressColor: 'bg-emerald-500',
  },
  amarillo: {
    label: 'Cerca del límite',
    color: 'text-amber-500',
    bg: 'bg-amber-500/5',
    border: 'border-amber-500/30',
    icon: AlertTriangle,
    progressColor: 'bg-amber-500',
  },
  rojo: {
    label: 'Sobregirado',
    color: 'text-destructive',
    bg: 'bg-destructive/5',
    border: 'border-destructive/30',
    icon: AlertCircle,
    progressColor: 'bg-destructive',
  },
  gris: {
    label: 'Sin datos',
    color: 'text-muted-foreground',
    bg: 'bg-muted/20',
    border: 'border-border',
    icon: Circle,
    progressColor: 'bg-muted-foreground',
  },
}

function getEspecialidadInfo(esp: string) {
  return ESPECIALIDADES_CARTA_LIMITE.find((e) => e.value === esp)
}

interface CartasVsAreasPanelProps {
  objetoObraId: string
}

export function CartasVsAreasPanel({ objetoObraId }: CartasVsAreasPanelProps) {
  const { data, isLoading, error } = useInformeCartasVsAreas(objetoObraId)

  if (isLoading) {
    return (
      <Card className="border-border/50 bg-card/40">
        <CardContent className="py-12 text-center text-muted-foreground">
          Cargando dashboard de especialidades...
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className="border-border/50 bg-card/40">
        <CardContent className="py-12 text-center">
          <AlertCircle className="h-10 w-10 mx-auto text-destructive mb-2" />
          <p className="text-sm text-muted-foreground">
            Error al cargar el dashboard: {error.message}
          </p>
        </CardContent>
      </Card>
    )
  }

  if (!data || (data.especialidades.length === 0 && data.total.limite === 0)) {
    return (
      <Card className="border-border/50 bg-card/40">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <GradientText variant="neon">Cartas Límites vs Áreas de Ejecución</GradientText>
          </CardTitle>
          <CardDescription>
            Sin datos para mostrar. Crea cartas límites y registra cantidades
            en áreas de ejecución para ver el análisis cruzado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-center">
            <div className="rounded-lg border border-border/50 bg-muted/10 p-4">
              <ScrollText className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
              <p className="text-xs font-medium text-muted-foreground">Cartas límites</p>
              <p className="text-[11px] text-muted-foreground/70">
                Crea al menos una carta por especialidad
              </p>
            </div>
            <div className="rounded-lg border border-border/50 bg-muted/10 p-4">
              <FolderTree className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
              <p className="text-xs font-medium text-muted-foreground">Áreas de ejecución</p>
              <p className="text-[11px] text-muted-foreground/70">
                Registra cantidades con especialidad asociada
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const totalConfig = SEMAFORO_CONFIG[data.total.semaforo]
  const TotalIcon = totalConfig.icon

  return (
    <Card className="border-border/50 bg-card/40">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="h-11 w-11 rounded-xl bg-violet-500/10 flex items-center justify-center flex-shrink-0">
              <TrendingUp className="h-6 w-6 text-violet-500" />
            </div>
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-lg">
                <GradientText variant="neon">Cartas vs Áreas de Ejecución</GradientText>
              </CardTitle>
              <CardDescription className="mt-0.5">
                Análisis cruzado de valor límite vs ejecutado por especialidad.
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              className={cn(
                'text-xs',
                totalConfig.bg,
                totalConfig.color,
                totalConfig.border,
              )}
              variant="outline"
            >
              <TotalIcon className="h-3 w-3 mr-1" />
              {totalConfig.label}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* === Resumen general === */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-lg border border-border/50 bg-card/40 p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
              Límite total
            </p>
            <p className="text-sm font-display font-bold font-mono">
              {formatCUP(data.total.limite)}
            </p>
          </div>
          <div className="rounded-lg border border-border/50 bg-card/40 p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
              Ejecutado
            </p>
            <p className="text-sm font-display font-bold font-mono text-amber-500">
              {formatCUP(data.total.ejecutado)}
            </p>
          </div>
          <div className="rounded-lg border border-border/50 bg-card/40 p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
              Pendiente
            </p>
            <p
              className={cn(
                'text-sm font-display font-bold font-mono',
                data.total.pendiente < 0
                  ? 'text-destructive'
                  : 'text-emerald-500',
              )}
            >
              {formatCUP(data.total.pendiente)}
            </p>
          </div>
          <div className="rounded-lg border border-border/50 bg-card/40 p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
              % Ejecución
            </p>
            <p
              className={cn(
                'text-sm font-display font-bold font-mono',
                totalConfig.color,
              )}
            >
              {data.total.porcentajeEjecucion.toFixed(1)}%
            </p>
          </div>
        </div>

        {/* === Progress bar general === */}
        <div className="space-y-1">
          <Progress
            value={Math.min(data.total.porcentajeEjecucion, 100)}
            className={cn('h-2', totalConfig.progressColor)}
          />
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>0%</span>
            <span className="text-amber-500">80%</span>
            <span className="text-destructive">100%</span>
          </div>
        </div>

        {/* === Lista por especialidad === */}
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Detalle por especialidad ({data.especialidades.length})
          </p>
          {data.especialidades.map((esp, i) => {
            const config = SEMAFORO_CONFIG[esp.semaforo]
            const Icon = config.icon
            const espInfo = getEspecialidadInfo(esp.especialidad)
            return (
              <motion.div
                key={esp.especialidad}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: i * 0.03 }}
                className={cn(
                  'rounded-lg border p-3',
                  config.bg,
                  config.border,
                )}
              >
                <div className="flex items-center gap-3 flex-wrap">
                  {/* Icono especialidad */}
                  <div className="text-xl flex-shrink-0">
                    {espInfo?.icon ?? '⚙️'}
                  </div>

                  {/* Nombre especialidad */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{espInfo?.label ?? esp.especialidad}</p>
                    {esp.cantidadItems > 0 && (
                      <p className="text-[10px] text-muted-foreground">
                        {esp.cantidadItems}{' '}
                        {esp.cantidadItems === 1 ? 'ítem' : 'ítems'} ejecutados
                        {esp.tiposTrabajo.length > 0 && (
                          <>
                            {' '}· {esp.tiposTrabajo.slice(0, 3).join(', ')}
                            {esp.tiposTrabajo.length > 3 && '...'}
                          </>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Semáforo */}
                  <Badge
                    className={cn(
                      'text-[10px]',
                      config.bg,
                      config.color,
                      config.border,
                    )}
                    variant="outline"
                  >
                    <Icon className="h-3 w-3 mr-1" />
                    {config.label}
                  </Badge>
                </div>

                {/* Barra de progreso por especialidad */}
                <div className="mt-2 space-y-1">
                  <Progress
                    value={Math.min(esp.porcentajeEjecucion, 100)}
                    className={cn('h-1.5', config.progressColor)}
                  />
                  <div className="flex justify-between text-[10px] font-mono">
                    <span className="text-muted-foreground">
                      Límite: {formatCUP(esp.limite)}
                    </span>
                    <span className={config.color}>
                      {esp.porcentajeEjecucion.toFixed(1)}%
                    </span>
                    <span className="text-muted-foreground">
                      Ejec: {formatCUP(esp.ejecutado)}
                    </span>
                  </div>
                </div>

                {/* Pendiente */}
                {esp.limite > 0 && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                    {esp.pendiente > 0 ? (
                      <>
                        <Minus className="h-3 w-3 text-muted-foreground" />
                        <span className="text-muted-foreground">
                          Pendiente: <span className="font-mono">{formatCUP(esp.pendiente)}</span>
                        </span>
                      </>
                    ) : esp.pendiente < 0 ? (
                      <>
                        <TrendingDown className="h-3 w-3 text-destructive" />
                        <span className="text-destructive">
                          Sobregiro: <span className="font-mono">{formatCUP(Math.abs(esp.pendiente))}</span>
                        </span>
                      </>
                    ) : (
                      <>
                        <TrendingUp className="h-3 w-3 text-amber-500" />
                        <span className="text-amber-500">
                          Límite alcanzado exactamente
                        </span>
                      </>
                    )}
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
