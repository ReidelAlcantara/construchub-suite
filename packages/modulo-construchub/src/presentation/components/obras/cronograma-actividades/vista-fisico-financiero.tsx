'use client'

// ===================================================================
// VISTA: Físico-financiero mensual (v1.28.0)
// ===================================================================
// Tabla mensual que cruza el avance FÍSICO del cronograma con el
// FINANCIERO (certificaciones del objeto — la vinculación con el
// módulo de certificaciones):
//
//   Mes | Plan físico % | Real físico % | Plan CUP | Certificado CUP
//        | (barras comparativas por mes)             | Desviación
//
// + Fila de TOTALES y resumen ejecutivo. El "real físico" se
// estima desde las fechas reales y el % de avance (mismo criterio
// que la curva S).
// ===================================================================

import { useMemo } from 'react'
import {
  type DatosActividad,
  type RedCPM,
  type CertificacionPeriodo,
  type InfoFisicoFinanciero,
} from '../../../../domain/cronograma-actividades'
import type { ModalidadDiasPlazo } from '../../../../domain/cronograma'
import { hoyNegocio } from '../../../../domain/cronograma'
import { GlowBadge } from '../../ui-futurista'
import { cn } from '../../../../lib/utils'

interface VistaFisicoFinancieroProps {
  actividades: readonly DatosActividad[]
  red: RedCPM
  certificaciones: readonly CertificacionPeriodo[]
  modalidad: ModalidadDiasPlazo
  /** v1.31.0: físico-financiero ya calculado por el panel (misma
   *  instancia que alimenta la exportación; sin días de paro). */
  fisicoFinanciero: InfoFisicoFinanciero
}

function fmtCUP(n: number): string {
  return n.toLocaleString('es-CU', { maximumFractionDigits: 0 })
}

/** Barra comparativa plan vs real (escala 0–100%). */
function BarrasComparativas({ plan, real }: { plan: number; real: number }) {
  return (
    <div className="flex min-w-28 flex-col gap-0.5">
      <div className="flex items-center gap-1.5">
        <span className="w-6 text-right text-[0.625rem] text-muted-foreground">P</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary/60"
            style={{ width: `${Math.min(100, plan)}%` }}
          />
        </div>
        <span className="w-9 text-right text-[0.625rem] tabular-nums">{plan}%</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="w-6 text-right text-[0.625rem] text-muted-foreground">R</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              'h-full rounded-full',
              real < plan ? 'bg-destructive/70' : 'bg-accent/70',
            )}
            style={{ width: `${Math.min(100, real)}%` }}
          />
        </div>
        <span
          className={cn(
            'w-9 text-right text-[0.625rem] tabular-nums',
            real < plan && 'text-destructive',
          )}
        >
          {real}%
        </span>
      </div>
    </div>
  )
}

export function VistaFisicoFinanciero({
  actividades,
  red,
  certificaciones,
  modalidad,
  fisicoFinanciero,
}: VistaFisicoFinancieroProps) {
  // v1.31.0: el cálculo lo hace el panel (única fuente de verdad,
  // con paros técnicos excluidos); esta vista solo dibuja.
  void actividades
  void red
  void certificaciones
  void modalidad
  const ff = fisicoFinanciero
  const hoy = useMemo(() => hoyNegocio(), [])

  if (ff.filas.length === 0 || ff.presupuestoTotal === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        El físico-financiero necesita actividades con plan. Agregue actividades con fechas y pesos
        (costos planificados) para el análisis mensual.
      </div>
    )
  }

  const esMesActual = (clave: string) =>
    clave === `${hoy.getUTCFullYear()}-${String(hoy.getUTCMonth() + 1).padStart(2, '0')}`

  return (
    <div className="rounded-lg border bg-card/40">
      {/* Resumen ejecutivo */}
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <GlowBadge variant="info">Físico: {ff.fisicoEjecutadoPct}%</GlowBadge>
        {ff.conCostos ? (
          <>
            <GlowBadge variant="default">
              Plan total: {fmtCUP(ff.presupuestoTotal)} CUP
            </GlowBadge>
            <GlowBadge
              variant={ff.certificadoTotal > ff.presupuestoTotal ? 'warning' : 'success'}
            >
              Certificado: {fmtCUP(ff.certificadoTotal)} CUP
            </GlowBadge>
            {ff.financieroEjecutadoPct !== null ? (
              <GlowBadge variant="default">{ff.financieroEjecutadoPct}% del plan</GlowBadge>
            ) : null}
          </>
        ) : null}
      </div>
      <p className="border-b px-3 py-2 text-xs leading-snug text-muted-foreground">{ff.resumen}</p>

      {/* Tabla mensual (grid propio, sin <table> para compartir desktop) */}
      <div className="overflow-x-auto">
        <div className="min-w-max text-xs">
          {/* Cabecera */}
          <div className="grid grid-cols-[7.5rem_1fr_6.5rem_6.5rem_6rem] items-center gap-2 border-b bg-muted/40 px-3 py-2 text-[0.6875rem] font-medium text-muted-foreground">
            <span>Mes</span>
            <span>Físico: plan / real</span>
            <span className="text-right">Plan CUP</span>
            <span className="text-right">Certificado</span>
            <span className="text-right">Desv.</span>
          </div>
          {/* Filas */}
          {ff.filas.map((f) => {
            const desviacion = ff.conCostos ? f.certificado - f.planFinanciero : 0
            const actual = esMesActual(f.clave)
            return (
              <div
                key={f.clave}
                className={cn(
                  'grid grid-cols-[7.5rem_1fr_6.5rem_6.5rem_6rem] items-center gap-2 border-b border-border/40 px-3 py-2',
                  actual && 'bg-accent/5',
                )}
              >
                <span className={cn('font-medium', actual && 'text-accent')}>
                  {f.etiqueta}
                  {actual ? <span className="ml-1 text-[0.5625rem] uppercase">· actual</span> : null}
                </span>
                <BarrasComparativas plan={f.planFisicoPct} real={f.realFisicoPct} />
                <span className="text-right tabular-nums">
                  {ff.conCostos ? fmtCUP(f.planFinanciero) : '—'}
                </span>
                <span
                  className={cn(
                    'text-right tabular-nums',
                    f.certificado > 0 && 'font-medium text-chart-3',
                  )}
                >
                  {f.certificado > 0 ? fmtCUP(f.certificado) : '—'}
                </span>
                <span
                  className={cn(
                    'text-right tabular-nums',
                    ff.conCostos && desviacion < 0 && 'text-destructive',
                    ff.conCostos && desviacion > 0 && 'text-accent',
                  )}
                >
                  {ff.conCostos && (f.planFinanciero > 0 || f.certificado > 0)
                    ? `${desviacion > 0 ? '+' : ''}${fmtCUP(desviacion)}`
                    : '—'}
                </span>
              </div>
            )
          })}
          {/* Totales */}
          <div className="grid grid-cols-[7.5rem_1fr_6.5rem_6.5rem_6rem] items-center gap-2 bg-muted/40 px-3 py-2 font-medium">
            <span>TOTAL</span>
            <span className="text-[0.625rem] text-muted-foreground">
              Acumulado: plan {ff.filas[ff.filas.length - 1]?.planAcumuladoPct ?? 0}% · real{' '}
              {ff.filas[ff.filas.length - 1]?.realAcumuladoPct ?? 0}%
            </span>
            <span className="text-right tabular-nums">
              {ff.conCostos ? fmtCUP(ff.presupuestoTotal) : '—'}
            </span>
            <span className="text-right tabular-nums">{fmtCUP(ff.certificadoTotal)}</span>
            <span
              className={cn(
                'text-right tabular-nums',
                ff.certificadoTotal < ff.presupuestoTotal && 'text-muted-foreground',
              )}
            >
              {ff.conCostos
                ? `${ff.certificadoTotal - ff.presupuestoTotal > 0 ? '+' : ''}${fmtCUP(ff.certificadoTotal - ff.presupuestoTotal)}`
                : '—'}
            </span>
          </div>
        </div>
      </div>
      <p className="px-3 py-2 text-[0.625rem] leading-snug text-muted-foreground">
        El «real físico» se estima repartiendo el % de avance de cada actividad entre sus fechas
        reales. «Certificado» sale de las certificaciones registradas del objeto (columna
        financiera). P = plan, R = real.
      </p>
    </div>
  )
}
