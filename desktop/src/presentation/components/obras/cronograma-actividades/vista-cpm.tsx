'use client'

// ===================================================================
// VISTA: Red CPM (v1.28.0)
// ===================================================================
// El cálculo del Camino Crítico del objeto:
//   - Resumen: duración del proyecto, ventana inicio→fin, número de
//     actividades críticas y la CADENA crítica (A → B → C).
//   - Tabla CPM por actividad: duración, ES/EF (temprano),
//     LS/LF (tardío), holgura total y criticidad.
//   - Advertencia si las dependencias forman un ciclo.
//
// Los ES/EF/LS/LF se expresan en fechas; la holgura, en días
// contables de la modalidad del negocio.
// ===================================================================

import { useMemo } from 'react'
import {
  type DatosActividad,
  type RedCPM,
  type InfoAtrasoActividad,
} from '@/domain/cronograma-actividades'
import { GlowBadge } from '@/presentation/components/ui-futurista'
import { cn } from '@/lib/utils'

interface VistaRedCPMProps {
  actividades: readonly DatosActividad[]
  red: RedCPM
  infos: Record<string, InfoAtrasoActividad>
  onEditar: (actividad: DatosActividad) => void
}

function f(fecha: Date | null | undefined): string {
  if (!fecha) return '—'
  const d = fecha.getUTCDate()
  const m = fecha.getUTCMonth() + 1
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

export function VistaRedCPM({ actividades, red, infos, onEditar }: VistaRedCPMProps) {
  const porId = useMemo(() => new Map(actividades.map((a) => [a.id, a])), [actividades])

  const criticas = red.rutaCritica
    .map((id) => porId.get(id))
    .filter((a): a is DatosActividad => Boolean(a))

  if (red.ordenTopologico.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        La red CPM necesita actividades con plan (fechas o duración). Agregue actividades para
        calcular el camino crítico.
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-card/40">
      {/* Resumen del proyecto */}
      <div className="flex flex-col gap-2 border-b p-3">
        <div className="flex flex-wrap items-center gap-2">
          <GlowBadge variant="danger">
            {criticas.length} {criticas.length === 1 ? 'actividad crítica' : 'actividades críticas'}
          </GlowBadge>
          <GlowBadge variant="info">
            Duración: {red.duracionProyecto} {red.duracionProyecto === 1 ? 'día' : 'días'}
          </GlowBadge>
          <GlowBadge variant="default">
            {f(red.inicioProyecto)} → {f(red.finProyecto)}
          </GlowBadge>
        </div>
        {/* Cadena crítica */}
        {criticas.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <span className="text-[0.6875rem] font-medium text-muted-foreground">
              Ruta crítica:
            </span>
            {criticas.map((a, i) => (
              <span key={a.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEditar(a)}
                  className="rounded-sm border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 text-[0.6875rem] text-destructive hover:bg-destructive/20"
                >
                  {a.codigo ?? a.nombre}
                </button>
                {i < criticas.length - 1 ? (
                  <span className="text-destructive/60" aria-hidden>
                    →
                  </span>
                ) : null}
              </span>
            ))}
          </div>
        ) : null}
        {red.hayCiclos ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs leading-snug text-destructive">
            ⚠ Las dependencias forman un CICLO (A→B→…→A): no existe solución de calendario. Revise
            y corrija los vínculos de las actividades implicadas para que la red calcule bien.
          </p>
        ) : null}
      </div>

      {/* Tabla CPM (grid propio, sin <table> para compartir desktop) */}
      <div className="overflow-x-auto">
        <div className="min-w-max text-xs">
          <div className="grid grid-cols-[12rem_3.5rem_4rem_4rem_4rem_4rem_4.5rem_4.5rem] items-center gap-1 border-b bg-muted/40 px-3 py-2 text-[0.6875rem] font-medium text-muted-foreground">
            <span>Actividad</span>
            <span className="text-right">Dur.</span>
            <span className="text-center" title="Inicio más temprano">ES</span>
            <span className="text-center" title="Fin más temprano">EF</span>
            <span className="text-center" title="Inicio más tardío">LS</span>
            <span className="text-center" title="Fin más tardío">LF</span>
            <span className="text-right" title="Días de margen sin retrasar el proyecto">Holg.</span>
            <span className="text-center">Estado</span>
          </div>
          {red.ordenTopologico.map((id) => {
            const a = porId.get(id)
            const n = red.nodos[id]
            if (!a || !n) return null
            const info = infos[id]
            const enCiclo = red.idsCiclo.includes(id)
            return (
              <button
                type="button"
                key={id}
                onClick={() => onEditar(a)}
                className={cn(
                  'grid w-full grid-cols-[12rem_3.5rem_4rem_4rem_4rem_4rem_4.5rem_4.5rem] items-center gap-1 border-b border-border/40 px-3 py-1.5 text-left hover:bg-accent/5',
                  n.critica && 'bg-destructive/5',
                  enCiclo && 'bg-yellow-500/5',
                )}
              >
                <span className="flex items-center gap-1.5 truncate">
                  {a.codigo ? (
                    <span className="shrink-0 font-mono text-[0.625rem] text-muted-foreground">
                      {a.codigo}
                    </span>
                  ) : null}
                  <span className="truncate">{a.nombre}</span>
                  {a.esHito ? (
                    <span className="shrink-0 text-[0.5625rem] text-yellow-500">◆</span>
                  ) : null}
                </span>
                <span className="text-right tabular-nums text-muted-foreground">{n.duracion}</span>
                <span className="text-center tabular-nums">{f(n.es)}</span>
                <span className="text-center tabular-nums">{f(n.ef)}</span>
                <span className="text-center tabular-nums">{f(n.ls)}</span>
                <span className="text-center tabular-nums">{f(n.lf)}</span>
                <span
                  className={cn(
                    'text-right font-medium tabular-nums',
                    n.critica ? 'text-destructive' : 'text-muted-foreground',
                    (n.holguraTotal ?? 0) < 0 && 'text-yellow-500',
                  )}
                  title={
                    (n.holguraTotal ?? 0) < 0
                      ? 'Holgura NEGATIVA: el plan no cabe con estas dependencias/restricciones.'
                      : 'Días contables de margen sin retrasar el fin del objeto.'
                  }
                >
                  {n.holguraTotal !== null ? `${n.holguraTotal > 0 ? '+' : ''}${n.holguraTotal}` : '—'}
                </span>
                <span className="text-center">
                  <span
                    className={cn(
                      'inline-block size-1.5 rounded-full',
                      info?.variante === 'danger'
                        ? 'bg-destructive'
                        : info?.variante === 'success'
                          ? 'bg-accent'
                          : info?.variante === 'warning'
                            ? 'bg-yellow-400'
                            : 'bg-muted-foreground/50',
                    )}
                    title={info?.descripcion}
                  />
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <p className="px-3 py-2 text-[0.625rem] leading-snug text-muted-foreground">
        ES/EF = inicio/fin más temprano según la red · LS/LF = más tardío sin retrasar el objeto ·
        Holgura = días de margen (0 o menos = RUTA CRÍTICA: cualquier atraso mueve el fin). Las
        fechas de plan explícitas actúan como restricciones de fecha.
      </p>
    </div>
  )
}
