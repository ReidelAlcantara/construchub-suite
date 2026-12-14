'use client'

// ===================================================================
// VISTA: Curva S (v1.28.0)
// ===================================================================
// Gráfico SVG propio de la curva S con métricas EVM:
//   - PV (acumulado planificado) — cian, línea del plan.
//   - EV (valor ganado / ejecutado) — violeta.
//   - AC (costo real) — naranja (solo si hay costos ejecutados).
//   - Certificado acumulado — verde (vinculación financiera).
//   - Línea vertical de HOY + leyenda + badges SPI/CPI.
//   - Puntos con tooltip nativo (accesible sin dependencias).
// ===================================================================

import {
  type DatosActividad,
  type DatosDependencia,
  type RedCPM,
  type GranularidadFiltro,
  type CertificacionPeriodo,
  type InfoCurvaS,
} from '../../../../domain/cronograma-actividades'
import type { ModalidadDiasPlazo } from '../../../../domain/cronograma'
import { GlowBadge } from '../../ui-futurista'
import { cn } from '../../../../lib/utils'

interface VistaCurvaSProps {
  actividades: readonly DatosActividad[]
  dependencias: readonly DatosDependencia[]
  red: RedCPM
  certificaciones: readonly CertificacionPeriodo[]
  modalidad: ModalidadDiasPlazo
  granularidad: GranularidadFiltro
  /** v1.31.0: curva ya calculada por el panel (misma instancia que
   *  alimenta la exportación — una sola fuente de verdad, con los
   *  días de paro técnico excluidos). */
  curva: InfoCurvaS
}

const W = 720
const H = 320
const PAD = { top: 16, right: 16, bottom: 34, left: 56 }

function fmt(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(Math.round(n))
}

export function VistaCurvaS({
  actividades,
  dependencias,
  red,
  certificaciones,
  modalidad,
  granularidad,
  curva,
}: VistaCurvaSProps) {
  // v1.31.0: la curva la calcula el panel (única fuente de verdad,
  // con paros técnicos excluidos); esta vista solo dibuja.
  void actividades
  void dependencias
  void red
  void certificaciones
  void modalidad
  void granularidad

  if (curva.puntos.length < 2 || curva.pvTotal <= 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        La curva S necesita actividades con plan (fechas y/o duración) y pesos. Agregue actividades
        o importe un cronograma para trazarla.
      </div>
    )
  }

  const unidad = curva.conCostos ? 'CUP' : 'unid. físicas'
  const maxV = Math.max(
    curva.pvTotal,
    ...curva.puntos.map((p) => Math.max(p.ev, p.ac, p.certificado, p.pv)),
  ) || 1
  const wGraf = W - PAD.left - PAD.right
  const hGraf = H - PAD.top - PAD.bottom
  const n = curva.puntos.length
  const xAt = (i: number) => PAD.left + (i / Math.max(1, n - 1)) * wGraf
  const yAt = (v: number) => PAD.top + hGraf - (v / maxV) * hGraf

  const pathDe = (campo: 'pv' | 'ev' | 'ac' | 'certificado') =>
    curva.puntos
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p[campo]).toFixed(1)}`)
      .join(' ')

  const hayAC = curva.puntos.some((p) => p.ac > 0)
  const hayCert = curva.certificadoHoy > 0
  const gridY = [0, 0.25, 0.5, 0.75, 1]

  return (
    <div className="rounded-lg border bg-card/40 p-3">
      {/* Badges EVM */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <GlowBadge variant={curva.spi !== null && curva.spi < 1 ? 'danger' : 'success'}>
          SPI {curva.spi !== null ? curva.spi.toFixed(2) : '—'}
        </GlowBadge>
        {curva.cpi !== null ? (
          <GlowBadge variant={curva.cpi < 1 ? 'warning' : 'success'}>
            CPI {curva.cpi.toFixed(2)}
          </GlowBadge>
        ) : null}
        <GlowBadge variant="info">
          Plan a hoy: {fmt(curva.pvHoy)} {unidad}
        </GlowBadge>
        <GlowBadge variant="default">
          Ejecutado: {fmt(curva.evHoy)} {unidad}
        </GlowBadge>
        {hayCert ? (
          <GlowBadge variant="warning">Certificado: {fmt(curva.certificadoHoy)} CUP</GlowBadge>
        ) : null}
      </div>
      <p className="mb-2 text-xs leading-snug text-muted-foreground">{curva.diagnostico}</p>

      {/* Gráfico */}
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[560px]"
          role="img"
          aria-label="Curva S del cronograma: acumulado planificado contra ejecutado"
        >
          {/* Rejilla horizontal + eje Y */}
          {gridY.map((g) => {
            const v = maxV * g
            const y = yAt(v)
            return (
              <g key={g}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={W - PAD.right}
                  y2={y}
                  className="stroke-border"
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-muted-foreground text-[10px]"
                >
                  {fmt(v)}
                </text>
              </g>
            )
          })}
          {/* Eje X */}
          <line
            x1={PAD.left}
            y1={PAD.top + hGraf}
            x2={W - PAD.right}
            y2={PAD.top + hGraf}
            className="stroke-border"
            strokeWidth={1}
          />
          {curva.puntos.map((p, i) =>
            i % Math.ceil(n / 10) === 0 || i === n - 1 ? (
              <text
                key={p.clave}
                x={xAt(i)}
                y={H - PAD.bottom + 14}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {p.etiqueta}
              </text>
            ) : null,
          )}

          {/* PV — plan (cian punteado) */}
          <path
            d={pathDe('pv')}
            className={cn('fill-none stroke-chart-2')}
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          {/* EV — ejecutado (violeta) */}
          <path d={pathDe('ev')} className="fill-none stroke-chart-1" strokeWidth={2.4} />
          {/* AC — costo real (naranja) */}
          {hayAC ? (
            <path d={pathDe('ac')} className="fill-none stroke-chart-4" strokeWidth={1.8} />
          ) : null}
          {/* Certificado (verde) */}
          {hayCert ? (
            <path d={pathDe('certificado')} className="fill-none stroke-chart-3" strokeWidth={1.8} />
          ) : null}

          {/* Puntos con tooltip nativo */}
          {curva.puntos.map((p, i) => (
            <g key={`p-${p.clave}`}>
              <circle cx={xAt(i)} cy={yAt(p.pv)} r={9} className="fill-transparent">
                <title>{`${p.etiqueta} — Plan: ${fmt(p.pv)} ${unidad}`}</title>
              </circle>
              <circle cx={xAt(i)} cy={yAt(p.ev)} r={3} className="fill-chart-1">
                <title>{`${p.etiqueta} — Ejecutado: ${fmt(p.ev)} ${unidad}`}</title>
              </circle>
              {p.ac > 0 ? (
                <circle cx={xAt(i)} cy={yAt(p.ac)} r={2.5} className="fill-chart-4">
                  <title>{`${p.etiqueta} — Costo real: ${fmt(p.ac)} CUP`}</title>
                </circle>
              ) : null}
              {p.certificado > 0 ? (
                <circle cx={xAt(i)} cy={yAt(p.certificado)} r={2.5} className="fill-chart-3">
                  <title>{`${p.etiqueta} — Certificado: ${fmt(p.certificado)} CUP`}</title>
                </circle>
              ) : null}
            </g>
          ))}
        </svg>
      </div>

      {/* Leyenda */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.6875rem] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <svg width="20" height="6" aria-hidden>
            <line x1="0" y1="3" x2="20" y2="3" stroke="currentColor" strokeWidth="2" strokeDasharray="5 3" className="text-chart-2" />
          </svg>
          Plan (PV)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-5 bg-chart-1" /> Ejecutado (EV)
        </span>
        {hayAC ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 bg-chart-4" /> Costo real (AC)
          </span>
        ) : null}
        {hayCert ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 bg-chart-3" /> Certificado acumulado
          </span>
        ) : null}
        {!curva.conCostos ? (
          <span className="ml-auto text-[0.625rem]">
            Sin costos planificados: la curva pondera por duración (modo físico).
          </span>
        ) : null}
      </div>
    </div>
  )
}
