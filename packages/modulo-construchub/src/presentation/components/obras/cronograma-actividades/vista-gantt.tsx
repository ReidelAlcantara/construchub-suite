'use client'

// ===================================================================
// VISTA: Gantt de actividades (v1.28.0)
// ===================================================================
// Gantt 100% propio (sin librerías externas) con la gramática
// visual de la app, compartido web + desktop:
//   - Barras por actividad con relleno de % de avance.
//   - v1.32.0: BARRA REAL (esmeralda) bajo la del plan cuando hay
//     fecha de inicio real — doble barra plan vs real (MS Project).
//   - v1.33.0: SEGMENTO DEL PRONÓSTICO (ámbar punteado) del fin del
//     plan al fin pronosticado cuando la proyección se alarga.
//   - Hitos como rombos.
//   - Flechas de dependencias (FS/SS/FF/SF) sobre un SVG.
//   - Línea de HOY (ámbar).
//   - Ruta crítica resaltada (borde/flechas rojas).
//   - Estados por color: vencida (roja), terminada (cian), etc.
//   - Zoom día/semana/mes ligado al filtro de granularidad.
//   - Fondo rayado de días no contables (zoom día).
//   - Columna de nombres pegajosa (sticky) y cabecera de meses.
// ===================================================================

import { useMemo } from 'react'
import {
  aFechaDia,
  type DatosActividad,
  type DatosDependencia,
  type EntradaLineaBase,
  type RedCPM,
  type InfoAtrasoActividad,
  type GranularidadFiltro,
  type PlazoObjeto,
  type PronosticoCronograma,
} from '../../../../domain/cronograma-actividades'
import { esDiaHabil, hoyNegocio, type ModalidadDiasPlazo } from '../../../../domain/cronograma'
import { cn } from '../../../../lib/utils'

const DIA_MS = 86400000
const ETIQ_FILA = 176 // px: columna de nombres
const ALTO_FILA = 36
const ALTO_CAB = 48

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

function addDias(d: Date, n: number): Date {
  const x = new Date(d.getTime())
  x.setUTCDate(x.getUTCDate() + n)
  return x
}

function diaDiff(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / DIA_MS)
}

/** Clases de barra según estado. v1.32.0: conReal=true compacta
 *  la barra del plan (media fila superior) para dejar sitio a la
 *  barra REAL debajo (plan vs real, estilo MS Project). */
function clasesBarra(info: InfoAtrasoActividad | undefined, conReal = false): string {
  const estado = info?.estado
  const base = conReal
    ? 'absolute top-[3px] h-[13px] rounded-md border transition-colors'
    : 'absolute top-1/2 h-5 -translate-y-1/2 rounded-md border transition-colors'
  if (estado === 'vencida') {
    return cn(base, 'bg-destructive/50 border-destructive/70')
  }
  if (estado === 'terminada-atraso') {
    return cn(base, 'bg-yellow-500/40 border-yellow-500/70')
  }
  if (estado === 'terminada-en-plazo' || estado === 'terminada-adelanto') {
    return cn(base, 'bg-accent/50 border-accent/70')
  }
  return cn(base, 'bg-primary/45 border-primary/60')
}

interface VistaGanttProps {
  actividades: readonly DatosActividad[]
  dependencias: readonly DatosDependencia[]
  red: RedCPM
  infos: Record<string, InfoAtrasoActividad>
  modalidad: ModalidadDiasPlazo
  granularidad: GranularidadFiltro
  /** Plazo del objeto (cronograma de ejecución): se dibuja como
   *  límites y la zona fuera de él queda sombreada (v1.28.2). */
  plazoObjeto?: PlazoObjeto
  /** v1.31.0: días de PARO TÉCNICO (Set de ISO) — se sombrean en el
   *  zoom de días y no consumen plazo en todos los cálculos. */
  paros?: ReadonlySet<string>
  /** v1.31.0: entradas de la línea base congelada (contorno de las
   *  barras del plan original bajo las barras actuales). */
  lineaBase?: readonly EntradaLineaBase[] | null
  /** v1.33.0: pronóstico de terminación — las actividades vivas que
   *  se alargan llevan un SEGMENTO PUNTEADO ÁMBAR del fin del plan
   *  al fin pronosticado (ritmo real o ventana desplazada). */
  pronostico?: PronosticoCronograma | null
  onEditar: (actividad: DatosActividad) => void
}

export function VistaGantt({
  actividades,
  dependencias,
  red,
  infos,
  modalidad,
  granularidad,
  plazoObjeto,
  paros,
  lineaBase,
  pronostico,
  onEditar,
}: VistaGanttProps) {
  const hoy = useMemo(() => hoyNegocio(), [])

  /** Plazo del objeto normalizado a medianoche UTC. */
  const plazo = useMemo(
    () => ({
      inicio: aFechaDia(plazoObjeto?.inicio ?? null),
      fin: aFechaDia(plazoObjeto?.fin ?? null),
    }),
    [plazoObjeto],
  )

  /** Filas: plan efectivo (fechas explícitas o las de la red). */
  const filas = useMemo(() => {
    return actividades
      .map((a) => {
        const nodo = red.nodos[a.id]
        const inicio = aFechaDia(a.fechaInicio) ?? nodo?.es ?? null
        const fin = aFechaDia(a.fechaFin) ?? nodo?.ef ?? null
        return { act: a, nodo, inicio, fin }
      })
      .sort((x, y) => {
        // Sin plan al final; el resto por inicio y luego por orden.
        if (!x.inicio && !y.inicio) return x.act.orden - y.act.orden
        if (!x.inicio) return 1
        if (!y.inicio) return -1
        return x.inicio.getTime() - y.inicio.getTime() || x.act.orden - y.act.orden
      })
  }, [actividades, red])

  /** Base por id: contorno del plan congelado (v1.31.0). */
  const basePorId = useMemo(
    () => new Map((lineaBase ?? []).map((e) => [e.actividadId, e])),
    [lineaBase],
  )

  /** v1.33.0: proyección por id (para el segmento del pronóstico). */
  const pronPorId = useMemo(
    () => new Map((pronostico?.proyecciones ?? []).map((p) => [p.actividadId, p])),
    [pronostico],
  )

  /** Rango visible del timeline (incluye el plazo del objeto y la línea base). */
  const rango = useMemo(() => {
    let minMs = Number.POSITIVE_INFINITY
    let maxMs = Number.NEGATIVE_INFINITY
    for (const f of filas) {
      if (f.inicio) minMs = Math.min(minMs, f.inicio.getTime())
      if (f.fin) maxMs = Math.max(maxMs, f.fin.getTime())
      const lf = f.nodo?.lf
      if (lf) maxMs = Math.max(maxMs, lf.getTime())
      // v1.31.0: la línea base también debe caber en el lienzo.
      const lb = basePorId.get(f.act.id)
      if (lb?.fechaInicio) minMs = Math.min(minMs, new Date(`${lb.fechaInicio}T00:00:00Z`).getTime())
      if (lb?.fechaFin) maxMs = Math.max(maxMs, new Date(`${lb.fechaFin}T00:00:00Z`).getTime())
      // v1.33.0: el PRONÓSTICO también debe caber (los segmentos que
      // se alargan extienden el lienzo hasta el fin pronosticado).
      const fp = pronPorId.get(f.act.id)?.finPronostico
      if (fp) maxMs = Math.max(maxMs, fp.getTime())
    }
    // VÍNCULO con el cronograma de ejecución: el plazo del objeto
    // siempre queda visible (sus límites se dibujan).
    if (plazo.inicio) minMs = Math.min(minMs, plazo.inicio.getTime())
    if (plazo.fin) maxMs = Math.max(maxMs, plazo.fin.getTime())
    if (minMs === Number.POSITIVE_INFINITY || maxMs === Number.NEGATIVE_INFINITY) {
      return { desde: addDias(hoy, -3), hasta: addDias(hoy, 3) }
    }
    return {
      desde: addDias(new Date(minMs), -2),
      hasta: addDias(new Date(maxMs), 2),
    }
  }, [filas, hoy, plazo, basePorId, pronPorId])

  const pxPorDia = granularidad === 'dia' ? 26 : granularidad === 'semana' ? 11 : 3.6
  const totalDias = Math.max(7, diaDiff(rango.desde, rango.hasta) + 1)
  const anchoTotal = Math.max(320, Math.ceil(totalDias * pxPorDia))
  const filaIdx = new Map(filas.map((f, i) => [f.act.id, i]))
  const x = (fecha: Date) => diaDiff(rango.desde, fecha) * pxPorDia

  /** Meses de la cabecera (agrupados). */
  const celdasMes = useMemo(() => {
    const out: { etiqueta: string; desde: number; dias: number }[] = []
    const cursor = new Date(rango.desde.getTime())
    while (cursor.getTime() <= rango.hasta.getTime()) {
      const y = cursor.getUTCFullYear()
      const m = cursor.getUTCMonth()
      const finMes = new Date(Date.UTC(y, m + 1, 0))
      const limite = finMes.getTime() <= rango.hasta.getTime() ? finMes : rango.hasta
      const dias = diaDiff(cursor, limite) + 1
      out.push({
        etiqueta: `${MESES[m]} ${String(y).slice(2)}`,
        desde: diaDiff(rango.desde, cursor),
        dias,
      })
      cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1)
    }
    return out
  }, [rango])

  /** Días/semanas de la segunda fila de cabecera. */
  const celdasSub = useMemo(() => {
    if (granularidad === 'mes') return []
    const out: { etiqueta: string; desde: number; dias: number; fecha: Date }[] = []
    if (granularidad === 'dia') {
      const cursor = new Date(rango.desde.getTime())
      while (cursor.getTime() <= rango.hasta.getTime()) {
        out.push({
          etiqueta: String(cursor.getUTCDate()),
          desde: diaDiff(rango.desde, cursor),
          dias: 1,
          fecha: new Date(cursor.getTime()),
        })
        cursor.setUTCDate(cursor.getUTCDate() + 1)
      }
      return out
    }
    // Semanas: celdas alineadas al lunes.
    const cursor = new Date(rango.desde.getTime())
    const dow = (cursor.getUTCDay() + 6) % 7
    cursor.setUTCDate(cursor.getUTCDate() - dow)
    while (cursor.getTime() <= rango.hasta.getTime()) {
      const lunes = new Date(cursor.getTime())
      const dias = Math.min(7, diaDiff(cursor, rango.hasta) + 1)
      out.push({
        etiqueta: String(lunes.getUTCDate()),
        desde: diaDiff(rango.desde, lunes),
        dias,
        fecha: lunes,
      })
      cursor.setUTCDate(cursor.getUTCDate() + 7)
    }
    return out
  }, [rango, granularidad])

  if (filas.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Aún no hay actividades con plan para dibujar el Gantt. Agregue actividades con fechas o
        duración, o importe un cronograma ya elaborado.
      </div>
    )
  }

  const altoCuerpo = filas.length * ALTO_FILA
  const xHoy = x(hoy)

  return (
    <div className="overflow-x-auto rounded-lg border bg-card/40">
      <div className="min-w-max">
        {/* === Cabecera === */}
        <div className="sticky top-0 z-20 flex bg-card/95 backdrop-blur-sm">
          <div
            className="sticky left-0 z-30 flex shrink-0 items-center border-r border-b bg-card px-3 text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase"
            style={{ width: ETIQ_FILA, height: ALTO_CAB }}
          >
            Actividad
          </div>
          <div className="relative border-b" style={{ width: anchoTotal, height: ALTO_CAB }}>
            <div className="flex h-6">
              {celdasMes.map((c) => (
                <div
                  key={`${c.etiqueta}-${c.desde}`}
                  className="shrink-0 border-r px-1.5 text-[0.6875rem] font-medium text-muted-foreground"
                  style={{ width: c.dias * pxPorDia }}
                >
                  {c.etiqueta}
                </div>
              ))}
            </div>
            {celdasSub.length > 0 ? (
              <div className="flex h-6">
                {celdasSub.map((c, i) => (
                  <div
                    key={`${c.etiqueta}-${i}-${c.desde}`}
                    className={cn(
                      'flex shrink-0 items-center justify-center border-r text-[0.625rem] text-muted-foreground',
                      granularidad === 'dia' &&
                        !esDiaHabil(c.fecha, modalidad, paros) &&
                        'bg-muted/70',
                      granularidad === 'dia' &&
                        paros &&
                        paros.size > 0 &&
                        paros.has(c.fecha.toISOString().slice(0, 10)) &&
                        'bg-blue-500/20',
                    )}
                    style={{ width: c.dias * pxPorDia }}
                    title={
                      paros && paros.has(c.fecha.toISOString().slice(0, 10))
                        ? `${c.fecha.toISOString().slice(0, 10)} — PARO TÉCNICO (no consume plazo)`
                        : c.fecha.toISOString().slice(0, 10)
                    }
                  >
                    {c.etiqueta}
                  </div>
                ))}
              </div>
            ) : null}
            {xHoy >= 0 && xHoy <= anchoTotal ? (
              <div
                className="absolute top-0 flex h-6 items-center"
                style={{ left: Math.max(0, xHoy - 18), width: 36 }}
              >
                <span className="rounded-sm bg-amber-400/90 px-1 text-[0.625rem] font-semibold text-black">
                  hoy
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* === Cuerpo === */}
        <div className="relative">
          {/* SVG de dependencias + línea de hoy (debajo de las barras). */}
          <svg
            className="pointer-events-none absolute z-0"
            style={{ left: ETIQ_FILA, top: 0, width: anchoTotal, height: altoCuerpo }}
            aria-hidden
          >
            <defs>
              <marker
                id="flecha-gantt"
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 z" className="fill-muted-foreground/70" />
              </marker>
            </defs>
            {dependencias.map((dep, i) => {
              const idxP = filaIdx.get(dep.predecesoraId)
              const idxS = filaIdx.get(dep.sucesoraId)
              if (idxP === undefined || idxS === undefined) return null
              const filaP = filas[idxP]
              const filaS = filas[idxS]
              if (!filaP?.inicio || !filaP?.fin || !filaS?.inicio || !filaS?.fin) return null
              let x1: number
              let x2: number
              switch (dep.tipo) {
                case 'SS':
                  x1 = x(filaP.inicio)
                  x2 = x(filaS.inicio)
                  break
                case 'FF':
                  x1 = x(filaP.fin) + pxPorDia
                  x2 = x(filaS.fin) + pxPorDia
                  break
                case 'SF':
                  x1 = x(filaP.inicio)
                  x2 = x(filaS.fin) + pxPorDia
                  break
                default:
                  x1 = x(filaP.fin) + pxPorDia
                  x2 = x(filaS.inicio)
              }
              const y1 = idxP * ALTO_FILA + ALTO_FILA / 2
              const y2 = idxS * ALTO_FILA + ALTO_FILA / 2
              const codo = 6
              const sube = y2 >= y1
              const d =
                `M ${x1} ${y1} ` +
                `L ${x1 + codo} ${y1} ` +
                `L ${x1 + codo} ${sube ? y2 - codo : y2 + codo} ` +
                `L ${x2 - codo} ${sube ? y2 - codo : y2 + codo} ` +
                `L ${x2 - codo} ${y2} ` +
                `L ${x2 - 2} ${y2}`
              return (
                <path
                  key={i}
                  d={d}
                  className={cn(
                    'fill-none stroke-muted-foreground/60',
                    filaP.nodo?.critica && filaS.nodo?.critica && 'stroke-destructive/80',
                  )}
                  strokeWidth={1.2}
                  markerEnd="url(#flecha-gantt)"
                />
              )
            })}
            {xHoy >= 0 && xHoy <= anchoTotal ? (
              <line
                x1={xHoy}
                y1={0}
                x2={xHoy}
                y2={altoCuerpo}
                className="stroke-amber-400/80"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            ) : null}
            {/* Límites del PLAZO del objeto (vínculo con el cronograma
                de ejecución): sombreado fuera del plazo + líneas. */}
            {plazo.inicio && plazo.fin &&
            x(plazo.inicio) >= 0 &&
            x(plazo.fin) <= anchoTotal ? (
              <>
                {x(plazo.inicio) > 0 ? (
                  <rect x={0} y={0} width={x(plazo.inicio)} height={altoCuerpo} className="fill-muted-foreground/10" />
                ) : null}
                {x(plazo.fin) < anchoTotal ? (
                  <rect
                    x={x(plazo.fin)}
                    y={0}
                    width={anchoTotal - x(plazo.fin)}
                    height={altoCuerpo}
                    className="fill-muted-foreground/10"
                  />
                ) : null}
                <line
                  x1={x(plazo.inicio)}
                  y1={0}
                  x2={x(plazo.inicio)}
                  y2={altoCuerpo}
                  className="stroke-emerald-400/80"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
                <line
                  x1={x(plazo.fin)}
                  y1={0}
                  x2={x(plazo.fin)}
                  y2={altoCuerpo}
                  className="stroke-emerald-400/80"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
              </>
            ) : null}
          </svg>

          {/* Filas */}
          {filas.map((f) => {
            const info = infos[f.act.id]
            const sinPlan = !f.inicio || !f.fin
            const anchoBarra = sinPlan
              ? 0
              : Math.max(6, (diaDiff(f.inicio as Date, f.fin as Date) + 1) * pxPorDia)
            // v1.32.0: fechas reales normalizadas (para la doble barra).
            const realIni = aFechaDia(f.act.fechaInicioReal)
            const realFin = aFechaDia(f.act.fechaFinReal)
            return (
              <div
                key={f.act.id}
                className="group/fila relative flex cursor-pointer border-b border-border/40 hover:bg-accent/5"
                style={{ height: ALTO_FILA }}
                role="button"
                tabIndex={0}
                onClick={() => onEditar(f.act)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onEditar(f.act)
                }}
              >
                <div
                  className="sticky left-0 z-10 flex shrink-0 items-center gap-1.5 overflow-hidden border-r bg-card/95 px-2 text-xs"
                  style={{ width: ETIQ_FILA }}
                >
                  <span
                    className={cn(
                      'size-1.5 shrink-0 rounded-full',
                      info?.variante === 'danger'
                        ? 'bg-destructive'
                        : info?.variante === 'success'
                          ? 'bg-accent'
                          : info?.variante === 'warning'
                            ? 'bg-yellow-400'
                            : 'bg-muted-foreground/50',
                      f.nodo?.critica && 'ring-2 ring-destructive/50',
                    )}
                    aria-hidden
                  />
                  {f.act.codigo ? (
                    <span className="shrink-0 font-mono text-[0.625rem] text-muted-foreground">
                      {f.act.codigo}
                    </span>
                  ) : null}
                  <span className="truncate" title={f.act.nombre}>
                    {f.act.nombre}
                  </span>
                </div>
                <div className="relative" style={{ width: anchoTotal }}>
                  {/* v1.31.0: contorno de la LÍNEA BASE bajo la barra
                      actual — el plan congelado, para ver de un golpe
                      qué se corrió. v1.32.0: si hay barra REAL, el
                      contorno baja al borde (3 niveles por fila). */}
                  {(() => {
                    const lb = basePorId.get(f.act.id)
                    if (!lb || !lb.fechaInicio || !lb.fechaFin) return null
                    const bi = aFechaDia(lb.fechaInicio)
                    const bf = aFechaDia(lb.fechaFin)
                    if (!bi || !bf) return null
                    const xI = x(bi)
                    const ancho = Math.max(6, (diaDiff(bi, bf) + 1) * pxPorDia)
                    return (
                      <span
                        className={cn(
                          'absolute rounded-sm border border-dashed border-muted-foreground/70 bg-muted-foreground/10',
                          realIni ? 'bottom-0 h-[2px]' : 'bottom-0.5 h-1.5',
                        )}
                        style={{ left: xI, width: ancho }}
                        title={`Línea base: ${lb.fechaInicio} → ${lb.fechaFin}`}
                      />
                    )
                  })()}
                  {/* v1.32.0: BARRA REAL (esmeralda) — cuándo se
                      ejecutó de verdad: del inicio real al fin real,
                      o a HOY si sigue corriendo. Doble barra plan
                      (arriba) vs real (abajo), estilo MS Project. */}
                  {(() => {
                    const iR = realIni
                    if (!iR || sinPlan || f.act.esHito) return null
                    const fR = realFin ?? hoy
                    const xI = x(iR)
                    const ancho = Math.max(4, (diaDiff(iR, fR) + 1) * pxPorDia)
                    const finTexto = realFin
                      ? realFin.toISOString().slice(0, 10)
                      : `hoy (${Math.round(f.act.progreso)}%)`
                    return (
                      <span
                        className="absolute bottom-[3px] h-[13px] rounded-md border border-emerald-500 bg-emerald-500/50 shadow-[0_0_6px_rgba(16,185,129,0.35)]"
                        style={{ left: xI, width: ancho }}
                        title={`Real: ${iR.toISOString().slice(0, 10)} → ${finTexto}`}
                      />
                    )
                  })()}
                  {/* v1.33.0: SEGMENTO DEL PRONÓSTICO — si la proyección
                      (ritmo real o ventana desplazada) se alarga más
                      allá del fin del plan, un tramo punteado ámbar
                      lleva la vista hasta el fin pronosticado. */}
                  {(() => {
                    if (!pronostico || sinPlan || f.act.esHito || f.act.terminada) return null
                    const proy = pronPorId.get(f.act.id)
                    const fp = proy?.finPronostico
                    const finPlan = f.fin as Date
                    if (!fp || fp.getTime() <= finPlan.getTime()) return null
                    const xI = x(finPlan) + pxPorDia
                    const ancho = Math.max(4, diaDiff(finPlan, fp) * pxPorDia)
                    return (
                      <span
                        className={cn(
                          'absolute rounded-md border border-dashed border-amber-400 bg-amber-400/15',
                          realIni ? 'top-[3px] h-[13px]' : 'top-1/2 h-5 -translate-y-1/2',
                        )}
                        style={{ left: xI, width: ancho }}
                        title={`${proy?.descripcion ?? 'Pronóstico'}\nFin pronosticado: ${fp.toISOString().slice(0, 10)} (+${diaDiff(finPlan, fp)} ${diaDiff(finPlan, fp) === 1 ? 'día' : 'días'} vs plan)`}
                      />
                    )
                  })()}
                  {sinPlan ? (
                    <span className="absolute top-1/2 left-2 -translate-y-1/2 rounded-sm bg-muted px-2 py-0.5 text-[0.625rem] text-muted-foreground">
                      sin plan
                    </span>
                  ) : f.act.esHito ? (
                    <span
                      className="absolute top-1/2 block size-3 -translate-y-1/2 rotate-45 border border-yellow-300 bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.6)]"
                      style={{ left: x(f.inicio as Date) - 6 }}
                      title={`${f.act.nombre} — hito · ${f.inicio?.toISOString().slice(0, 10)}`}
                    />
                  ) : (
                    <div
                      className={cn(
                        clasesBarra(info, realIni != null),
                        f.nodo?.critica && 'ring-1 ring-destructive/80',
                      )}
                      style={{ left: x(f.inicio as Date), width: anchoBarra }}
                      title={`${f.act.nombre}\n${f.inicio?.toISOString().slice(0, 10)} → ${f.fin?.toISOString().slice(0, 10)}${realIni ? `\nReal: ${realIni.toISOString().slice(0, 10)} → ${realFin ? realFin.toISOString().slice(0, 10) : 'hoy'}` : ''}\n${info?.descripcion ?? ''}`}
                    >
                      <div
                        className="h-full rounded-[inherit] bg-primary/70"
                        style={{ width: `${Math.max(0, Math.min(100, f.act.progreso))}%` }}
                      />
                      {anchoBarra > 54 ? (
                        <span className="absolute inset-0 flex items-center justify-end pr-1.5 text-[0.625rem] font-medium text-foreground/80">
                          {Math.round(f.act.progreso)}%
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-2 text-[0.625rem] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-sm border border-primary/60 bg-primary/45" /> plan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-sm border border-emerald-500 bg-emerald-500/50" />{' '}
          real (inicio → fin/hoy)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-sm border border-accent/70 bg-accent/50" /> terminada
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-sm border border-destructive/70 bg-destructive/50" />{' '}
          vencida
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="block size-2.5 rotate-45 border border-yellow-300 bg-yellow-400" /> hito
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-sm ring-1 ring-destructive/80" /> ruta crítica
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-0.5 bg-amber-400" /> hoy
        </span>
        {paros && paros.size > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded-sm bg-blue-500/25" /> paro técnico (
            {paros.size} {paros.size === 1 ? 'día' : 'días'}: no consume plazo)
          </span>
        ) : null}
        {basePorId.size > 0 ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-5 rounded-sm border border-dashed border-muted-foreground/70 bg-muted-foreground/10" />{' '}
            línea base (plan congelado)
          </span>
        ) : null}
        {pronostico ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded-sm border border-dashed border-amber-400 bg-amber-400/15" />{' '}
            pronóstico (se alarga)
          </span>
        ) : null}
        {plazo.inicio && plazo.fin ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-0.5 bg-emerald-400" /> plazo del objeto (
            {plazo.inicio.toISOString().slice(0, 10)} → {plazo.fin.toISOString().slice(0, 10)}
            ): las actividades viven dentro
          </span>
        ) : null}
        <span className="ml-auto hidden sm:inline">clic en una fila para editar</span>
      </div>
    </div>
  )
}
