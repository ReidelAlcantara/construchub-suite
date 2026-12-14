'use client'

// ===================================================================
// COMPONENTE: Radar del cronograma de la obra (v1.34.0)
// ===================================================================
// El cronograma de actividades de TODOS los objetos de la obra en un
// solo vistazo — la vista del que dirige la obra completa, no un
// objeto suelto:
//
//   - KPIs de la obra: fin pronosticado (contra el plan y el plazo),
//     avance físico global, objetos con alertas, atrasadas.
//   - Un semáforo por objeto (crítico / atención / en orden / sin
//     cronograma) con su avance, sus alertas y una MINI LÍNEA DE
//     TIEMPO con escala compartida: plan (color del estado), tramo
//     punteado ámbar del plan al pronóstico y la marca del plazo.
//   - Clic en un objeto → abre su detalle (donde vive el cronograma
//     completo con el parte de avance).
//
// Mismo motor y misma verdad que ve el usuario dentro de cada
// cronograma: el servidor consolida con consolidarCronogramas() y
// aquí solo se pinta. Escrito solo con componentes disponibles en
// web Y desktop para mantener ambos src sincronizados.
// ===================================================================

import { useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Radar,
  Loader2,
  ChevronRight,
  CalendarRange,
  Activity,
  AlertTriangle,
  TriangleAlert,
  Layers,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card'
import { Badge } from '../../../components/ui/badge'
import { useModalidadDias } from '../../hooks/use-modalidad-dias'
import {
  useCronogramaConsolidado,
  type ResumenObjetoRadar,
} from '../../hooks/use-cronograma-consolidado'
import { hoyISO } from '../../../domain/cronograma'
import { formatFechaUTC } from '../../../lib/format'
import { cn } from '../../../lib/utils'

interface CronogramaRadarSeccionProps {
  obraId: string
  /** Clic en un objeto → navega a su detalle (donde vive el cronograma). */
  onAbrirObjeto: (objetoId: string) => void
}

/** Gramática visual del semáforo. */
const ESTILO: Record<
  ResumenObjetoRadar['estado'],
  { punto: string; barra: string; chip: string; etiqueta: string }
> = {
  critico: {
    punto: 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.7)]',
    barra: 'bg-red-500/70',
    chip: 'bg-red-500/10 text-red-500 border-red-500/30',
    etiqueta: 'Crítico',
  },
  atencion: {
    punto: 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.6)]',
    barra: 'bg-amber-400/70',
    chip: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
    etiqueta: 'Atención',
  },
  ok: {
    punto: 'bg-emerald-500',
    barra: 'bg-emerald-500/70',
    chip: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    etiqueta: 'En orden',
  },
  'sin-plan': {
    punto: 'bg-muted-foreground/40',
    barra: 'bg-muted-foreground/30',
    chip: 'bg-muted/30 text-muted-foreground border-border',
    etiqueta: 'Sin cronograma',
  },
}

/** Orden de gravedad para listar los objetos. */
const ORDEN: Record<ResumenObjetoRadar['estado'], number> = {
  critico: 0,
  atencion: 1,
  ok: 2,
  'sin-plan': 3,
}

/** "24/1" compacto para las celdas del radar. */
function corto(iso: string | null): string {
  if (!iso) return '—'
  const [a, m, d] = iso.split('-')
  return `${d}/${m}` + (a ? '' : '')
}

export function CronogramaRadarSeccion({ obraId, onAbrirObjeto }: CronogramaRadarSeccionProps) {
  const { modalidad } = useModalidadDias()
  const { data, cargando, error } = useCronogramaConsolidado(obraId, modalidad)

  // v1.43.1 — FIX de hooks: los useMemo van ANTES de cualquier return
  // condicional. Antes, una obra sin objetos (p. ej. una obra global
  // recién creada) tomaba el `return null` de abajo tras el primer
  // render (cargando) y React lanzaba «Rendered fewer hooks than
  // expected», desmontando la página entera («This page couldn't
  // load» en producción). Los dos useMemo ya toleran data null.

  // Objetos por gravedad (conservando el orden de alta entre iguales).
  const ordenados = useMemo(
    () =>
      data
        ? [...data.objetos].sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado])
        : [],
    [data],
  )

  // Escala COMPARTIDA de las mini líneas de tiempo: de la fecha más
  // antigua (plan) a la más lejana (pronóstico / plazo), con hoy.
  const escala = useMemo(() => {
    if (!data) return null
    const hoy = hoyISO()
    const fechas: number[] = [new Date(`${hoy}T00:00:00Z`).getTime()]
    for (const o of data.objetos) {
      for (const f of [o.inicioPlan, o.finPlan, o.finPronostico, o.finPlazo]) {
        if (f) fechas.push(new Date(`${f}T00:00:00Z`).getTime())
      }
    }
    const min = Math.min(...fechas)
    const max = Math.max(...fechas)
    const span = Math.max(1, max - min)
    const pos = (iso: string | null): number | null => {
      if (!iso) return null
      const t = new Date(`${iso}T00:00:00Z`).getTime()
      return Math.max(0, Math.min(100, ((t - min) / span) * 100))
    }
    return { min, max, pos, hoy }
  }, [data])

  // Sin objetos o fallando (el radar es un PLUS, nunca un estorbo).
  if (error) return null
  if (!cargando && data && data.objetos.length === 0) return null

  if (cargando || !data || !escala) {
    return (
      <Card className="bg-card/50">
        <CardContent className="flex items-center gap-3 p-4">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">
            Consolidando el cronograma de la obra…
          </p>
        </CardContent>
      </Card>
    )
  }

  // Obra con objetos pero SIN cronogramas: una pista mínima, no un
  // bloque vacío.
  if (data.conPlan === 0) {
    return (
      <Card className="bg-card/50">
        <CardContent className="flex items-center gap-3 p-4">
          <Radar className="h-4 w-4 text-muted-foreground/60" />
          <p className="text-xs text-muted-foreground">
            Ningún objeto tiene aún su cronograma de actividades: créelo
            desde el detalle de cada objeto y aquí verá el radar de toda
            la obra.
          </p>
        </CardContent>
      </Card>
    )
  }

  const { pos, hoy } = escala

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Radar className="h-4 w-4 text-primary" />
              {data.objetosCriticos > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">
                  {data.objetosCriticos}
                </span>
              )}
            </span>
            Radar del cronograma
          </CardTitle>
          <CardDescription className="max-w-3xl">{data.resumen}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* === KPIs de la obra === */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {/* Fin plan → fin pronóstico */}
            <div className="rounded-lg border bg-card/60 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Terminación (pronóstico)
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <p className="font-display text-lg font-bold tabular-nums">
                  {corto(data.finPronostico ?? data.finPlan)}
                </p>
                {data.finPronostico && data.finPlan && data.finPronostico > data.finPlan && (
                  <span className="text-[10px] text-amber-500">
                    plan {corto(data.finPlan)}
                  </span>
                )}
              </div>
              {data.desvioPlazoDias !== null && data.desvioPlazoDias > 0 ? (
                <p className="mt-1 text-[10px] text-destructive">
                  +{data.desvioPlazoDias} {data.desvioPlazoDias === 1 ? 'día' : 'días'} sobre el plazo
                </p>
              ) : (
                <p className="mt-1 text-[10px] text-muted-foreground">dentro de los plazos</p>
              )}
            </div>

            {/* Avance físico global */}
            <div className="rounded-lg border bg-card/60 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Avance físico global
              </p>
              <div className="mt-1 flex items-baseline gap-1">
                <p className="font-display text-lg font-bold tabular-nums">
                  {data.avanceFisico !== null ? `${Math.round(data.avanceFisico)} %` : '—'}
                </p>
                <span className="text-[10px] text-muted-foreground">
                  / {data.conPlan} {data.conPlan === 1 ? 'cronograma' : 'cronogramas'}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    data.objetosCriticos > 0 ? 'bg-red-500/80' : 'bg-primary',
                  )}
                  style={{ width: `${Math.max(2, Math.min(100, data.avanceFisico ?? 0))}%` }}
                />
              </div>
            </div>

            {/* Objetos con alertas */}
            <div className="rounded-lg border bg-card/60 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Objetos con alertas
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                <p className="font-display text-lg font-bold tabular-nums text-destructive">
                  {data.objetosCriticos}
                </p>
                <span className="text-[10px] text-destructive">crítico(s)</span>
                <p className="font-display text-lg font-bold tabular-nums text-amber-500">
                  {data.objetosAtencion}
                </p>
                <span className="text-[10px] text-amber-500">atención</span>
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {data.totalAlertasDanger} danger · {data.totalAlertasWarning} warning
              </p>
            </div>

            {/* Atrasadas */}
            <div className="rounded-lg border bg-card/60 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Actividades atrasadas
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <p className="font-display text-lg font-bold tabular-nums">
                  {data.totalAtrasadas}
                </p>
                {data.totalCriticasAtrasadas > 0 && (
                  <Badge
                    variant="destructive"
                    className="h-4 min-w-4 px-1 text-[9px] font-bold"
                  >
                    {data.totalCriticasAtrasadas} críticas
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                de la ruta crítica: {data.totalCriticasAtrasadas}
              </p>
            </div>
          </div>

          {/* === Semáforo por objeto === */}
          <div className="space-y-1.5">
            {ordenados.map((o) => {
              const estilo = ESTILO[o.estado]
              const pInicio = pos(o.inicioPlan)
              const pFin = pos(o.finPlan)
              const pPron = pos(o.finPronostico)
              const pPlazo = pos(o.finPlazo)
              const pHoy = pos(hoy)
              const titulos = o.titulosAlertas.slice(0, 4).join('\n')
              return (
                <button
                  key={o.objetoId}
                  onClick={() => onAbrirObjeto(o.objetoId)}
                  title={
                    titulos ||
                    `${o.nombre}: ${o.totalActividades} actividades, ${o.terminadas} terminadas.`
                  }
                  className={cn(
                    'group flex w-full flex-col gap-2 rounded-lg border p-2.5 text-left transition-colors hover:bg-muted/40 sm:flex-row sm:items-center',
                    o.estado === 'critico' && 'border-red-500/30 bg-red-500/5',
                    o.estado === 'atencion' && 'border-amber-500/25 bg-amber-500/5',
                    o.estado === 'ok' && 'border-border/60',
                    o.estado === 'sin-plan' && 'border-border/40 opacity-70',
                  )}
                >
                  {/* Nombre + semáforo + conteos */}
                  <div className="flex min-w-0 flex-1 items-center gap-2 sm:w-[260px] sm:flex-none">
                    <span className={cn('h-2 w-2 shrink-0 rounded-full', estilo.punto)} />
                    <span className="truncate text-xs font-semibold">{o.nombre}</span>
                    <span className="hidden shrink-0 text-[10px] text-muted-foreground md:inline">
                      {o.totalActividades} act. · {o.terminadas} ok
                    </span>
                    {(o.alertasDanger > 0 || o.alertasWarning > 0) && (
                      <span className="flex shrink-0 items-center gap-1">
                        {o.alertasDanger > 0 && (
                          <span className="flex items-center gap-0.5 rounded-sm bg-red-500/15 px-1 py-0.5 text-[9px] font-bold text-red-500">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {o.alertasDanger}
                          </span>
                        )}
                        {o.alertasWarning > 0 && (
                          <span className="flex items-center gap-0.5 rounded-sm bg-amber-500/15 px-1 py-0.5 text-[9px] font-bold text-amber-500">
                            <TriangleAlert className="h-2.5 w-2.5" />
                            {o.alertasWarning}
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Avance */}
                  <div className="flex items-center gap-2 sm:w-[110px] sm:flex-none">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted sm:w-14 sm:flex-none">
                      <div
                        className={cn('h-full rounded-full', estilo.barra)}
                        style={{
                          width: `${o.avanceFisico !== null ? Math.max(2, Math.min(100, o.avanceFisico)) : 0}%`,
                        }}
                      />
                    </div>
                    <span className="w-8 shrink-0 text-right text-[10px] font-semibold tabular-nums">
                      {o.avanceFisico !== null ? `${Math.round(o.avanceFisico)}%` : '—'}
                    </span>
                  </div>

                  {/* Mini línea de tiempo (escala compartida) */}
                  <div className="hidden h-5 min-w-0 flex-1 items-center lg:flex">
                    <div className="relative h-2 w-full rounded-full bg-muted/60">
                      {/* plan */}
                      {pInicio !== null && pFin !== null && (
                        <div
                          className={cn('absolute top-0 h-2 rounded-full', estilo.barra)}
                          style={{
                            left: `${pInicio}%`,
                            width: `${Math.max(0.5, pFin - pInicio)}%`,
                          }}
                        />
                      )}
                      {/* tramo pronóstico (punteado ámbar) */}
                      {pFin !== null && pPron !== null && pPron > pFin && (
                        <div
                          className="absolute top-0 h-2 rounded-full border border-dashed border-amber-400 bg-amber-400/20"
                          style={{ left: `${pFin}%`, width: `${Math.max(0.5, pPron - pFin)}%` }}
                        />
                      )}
                      {/* marca del plazo */}
                      {pPlazo !== null && (
                        <div
                          className="absolute -top-0.5 h-3 w-0.5 rounded-full bg-sky-400"
                          style={{ left: `${pPlazo}%` }}
                          title={`Plazo: ${formatFechaUTC(o.finPlazo)}`}
                        />
                      )}
                      {/* hoy */}
                      {pHoy !== null && (
                        <div
                          className="absolute -top-0.5 h-3 w-0.5 bg-foreground/60"
                          style={{ left: `${pHoy}%` }}
                        />
                      )}
                    </div>
                  </div>

                  {/* Fin pronosticado + desvío */}
                  <div className="flex items-center gap-1.5 sm:w-[104px] sm:flex-none sm:justify-end">
                    <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <CalendarRange className="h-3 w-3" />
                      {corto(o.finPronostico ?? o.finPlazo)}
                    </span>
                    {o.desvioPlazoDias !== null && o.desvioPlazoDias > 0 && (
                      <span className="rounded-sm bg-red-500/15 px-1 py-0.5 text-[9px] font-bold text-red-500 tabular-nums">
                        +{o.desvioPlazoDias}d
                      </span>
                    )}
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              )
            })}
          </div>

          {/* Nota metodológica + leyenda */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-2 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Layers className="h-3 w-3" />
              Clic en un objeto para abrir su cronograma
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-4 rounded-full bg-muted-foreground/40" />
              plan
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-4 rounded-full border border-dashed border-amber-400 bg-amber-400/20" />
              pronóstico
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2.5 w-0.5 rounded-full bg-sky-400" />
              plazo
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2.5 w-0.5 rounded-full bg-foreground/60" />
              hoy
            </span>
            <span className="flex items-center gap-1">
              <Activity className="h-3 w-3" />
              Mismo motor del cronograma: CPM, atrasos honestos y ritmo real
            </span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}
