'use client'

// ===================================================================
// TABLA DE ACTIVIDADES (v1.28.0)
// ===================================================================
// La superficie de EDICIÓN y MARCADO del cronograma (compartida
// web + desktop, grid propio sin <table>):
//   - Casilla de marcado (para el informe de atrasos).
//   - Código + nombre (clic = editar).
//   - Plan: fechas o duración (calculada según modalidad).
//   - Avance real con barra de progreso.
//   - Estado compacto (badge) con tooltip del atraso.
//   - Costo planificado.
//   - Últ. edición (v1.41.0): quién tocó la actividad por última
//     vez y cuándo (nombre + tiempo relativo, tooltip exacto).
//   - Acciones: editar / eliminar (confirmación).
//   - Botón «Marcar atrasadas» (marca de un clic las que el sistema
//     ya detectó como atrasadas).
// ===================================================================

import { useState } from 'react'
import { Pencil, Trash2, CheckSquare, Square, History } from 'lucide-react'
import {
  type DatosActividad,
  type InfoAtrasoActividad,
  type NodoCPM,
} from '../../../../domain/cronograma-actividades'
import { isoSoloFecha } from '../../../../domain/cronograma'
import { GlowBadge } from '../../ui-futurista'
import { Button } from '../../../../components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../../components/ui/alert-dialog'
import { cn } from '../../../../lib/utils'
import { formatTiempoRelativo, formatFechaHoraLocal } from '../../../../lib/format'

/** Plantilla de columnas de la tabla (v1.41.0: +columna de sello). */
const GRID_COLS =
  'grid-cols-[1.75rem_1fr_9.5rem_6.5rem_6rem_6.75rem_8.5rem_4.25rem]'

interface TablaActividadesProps {
  actividades: readonly DatosActividad[]
  infos: Record<string, InfoAtrasoActividad>
  nodos: Record<string, NodoCPM>
  marcadas: ReadonlySet<string>
  onAlternarMarca: (id: string) => void
  onMarcarAtrasadas: () => void
  onEditar: (actividad: DatosActividad) => void
  onEliminar: (actividad: DatosActividad) => void
  /** Mutación en curso (deshabilita acciones). */
  ocupado?: boolean
}

/** Etiqueta compacta del estado. */
function etiquetaEstado(info: InfoAtrasoActividad): string {
  switch (info.estado) {
    case 'sin-plan':
      return 'Sin plan'
    case 'pendiente':
      return 'Pendiente'
    case 'en-curso':
      return 'En curso'
    case 'vencida':
      return info.desglose.dias !== null
        ? `Vencida ${info.desglose.dias}d`
        : 'Vencida'
    case 'terminada-en-plazo':
      return 'Terminada'
    case 'terminada-adelanto':
      return `Terminada ${info.adelantoDias ?? 0}d antes`
    case 'terminada-atraso':
      return `Terminada ${info.desglose.dias ?? 0}d tarde`
  }
}

export function TablaActividades({
  actividades,
  infos,
  nodos,
  marcadas,
  onAlternarMarca,
  onMarcarAtrasadas,
  onEditar,
  onEliminar,
  ocupado = false,
}: TablaActividadesProps) {
  const [porEliminar, setPorEliminar] = useState<DatosActividad | null>(null)
  const hayAtrasadas = actividades.some((a) => infos[a.id]?.atrasada)

  if (actividades.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        Sin actividades todavía. Use «Nueva actividad» o importe un cronograma desde Excel o
        imagen.
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-card/40">
      {/* Cabecera con acción de marcado rápido */}
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">
          {actividades.length} {actividades.length === 1 ? 'actividad' : 'actividades'}
        </span>
        {hayAtrasadas ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={onMarcarAtrasadas}
            disabled={ocupado}
          >
            <CheckSquare className="size-3.5" />
            Marcar atrasadas
          </Button>
        ) : null}
        <span className="ml-auto text-[0.625rem] text-muted-foreground">
          marque actividades para el informe de atrasos
        </span>
      </div>

      {/* Filas */}
      <div className="overflow-x-auto">
        <div className="flex min-w-[47rem] flex-col">
          {/* Encabezados de columna.
              ⚠️ Cada encabezado lleva col-start EXPLÍCITO: el primero
              era <span className="sr-only">, y sr-only usa position:absolute,
              que NO ocupa pista de la grid — los demás encabezados se
              corrían una columna a la izquierda y «Actividad» quedaba
              superpuesto sobre «Plan» (fix v1.28.2). */}
          <div className={cn('grid', GRID_COLS, 'items-center gap-2 border-b bg-muted/40 px-3 py-1.5 text-[0.6875rem] font-medium text-muted-foreground')}>
            <span className="col-start-1" aria-hidden />
            <span className="sr-only">Marcar</span>
            <span className="col-start-2 min-w-0 truncate">Actividad</span>
            <span className="col-start-3">Plan</span>
            <span className="col-start-4 text-right">Duración</span>
            <span className="col-start-5 text-right">Avance</span>
            <span className="col-start-6 text-center">Estado</span>
            <span className="col-start-7">Últ. edición</span>
            <span className="col-start-8 text-right">Acc.</span>
          </div>

          {actividades.map((a) => {
            const info = infos[a.id]
            const nodo = nodos[a.id]
            const marcada = marcadas.has(a.id)
            const inicioISO = a.fechaInicio ? isoSoloFecha(a.fechaInicio) : null
            const finISO = a.fechaFin ? isoSoloFecha(a.fechaFin) : null
            const dur =
              a.esHito
                ? 0
                : nodo?.duracion ??
                  (a.duracionDias ?? (inicioISO && finISO ? null : null))
            return (
              <div
                key={a.id}
                className={cn(
                  'grid',
                  GRID_COLS,
                  'items-center gap-2 border-b border-border/40 px-3 py-1.5 text-xs',
                  marcada && 'bg-primary/5',
                  info?.atrasada && !marcada && 'bg-destructive/5',
                )}
              >
                {/* Casilla de marcado */}
                <button
                  type="button"
                  onClick={() => onAlternarMarca(a.id)}
                  className={cn(
                    'flex size-5 items-center justify-center rounded border transition-colors',
                    marcada
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border hover:border-primary/60',
                  )}
                  aria-label={`${marcada ? 'Quitar' : 'Marcar'} ${a.nombre} del informe de atrasos`}
                  aria-pressed={marcada}
                >
                  {marcada ? <CheckSquare className="size-3.5" /> : <Square className="size-3.5 opacity-40" />}
                </button>

                {/* Nombre */}
                <button
                  type="button"
                  onClick={() => onEditar(a)}
                  className="flex min-w-0 items-center gap-1.5 text-left hover:text-primary"
                  title={info?.descripcion ?? a.nombre}
                >
                  {a.codigo ? (
                    <span className="shrink-0 font-mono text-[0.625rem] text-muted-foreground">
                      {a.codigo}
                    </span>
                  ) : null}
                  <span className="truncate">{a.nombre}</span>
                  {a.esHito ? (
                    <span className="shrink-0 text-[0.5625rem] text-yellow-500" aria-label="hito">
                      ◆
                    </span>
                  ) : null}
                  {nodo?.critica ? (
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-destructive"
                      title="Ruta crítica"
                      aria-label="ruta crítica"
                    />
                  ) : null}
                </button>

                {/* Plan */}
                <span className="truncate text-[0.6875rem] tabular-nums text-muted-foreground">
                  {a.esHito
                    ? (inicioISO ?? 'sin fecha')
                    : inicioISO && finISO
                      ? `${inicioISO.slice(5)} → ${finISO.slice(5)}`
                      : inicioISO
                        ? `desde ${inicioISO.slice(5)}`
                        : a.duracionDias
                          ? `solo duración (${a.duracionDias}d)`
                          : 'sin plan'}
                </span>

                {/* Duración */}
                <span className="text-right text-[0.6875rem] tabular-nums text-muted-foreground">
                  {a.esHito ? '—' : dur !== null && dur !== undefined ? `${dur}d` : '—'}
                </span>

                {/* Avance (v1.32.0: con la mini-línea «real» debajo —
                    las fechas en que se ejecutó de verdad) */}
                <div className="flex flex-col items-end gap-0.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <div className="h-1.5 w-9 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          info?.atrasada ? 'bg-destructive/70' : 'bg-accent/70',
                        )}
                        style={{ width: `${Math.max(0, Math.min(100, a.progreso))}%` }}
                      />
                    </div>
                    <span className="w-7 text-right text-[0.6875rem] tabular-nums">
                      {a.terminada ? '100' : Math.round(a.progreso)}%
                    </span>
                  </div>
                  {a.fechaInicioReal ? (
                    <span
                      className="text-[0.5625rem] leading-none tabular-nums text-emerald-600 dark:text-emerald-400"
                      title="Fechas reales de ejecución"
                    >
                      real {a.fechaInicioReal ? isoSoloFecha(a.fechaInicioReal).slice(5) : ''}
                      {a.fechaFinReal ? ` → ${isoSoloFecha(a.fechaFinReal).slice(5)}` : ' → hoy'}
                    </span>
                  ) : null}
                </div>

                {/* Estado */}
                <span className="flex min-w-0 justify-center">
                  <span title={info?.descripcion} className="min-w-0">
                    <GlowBadge
                      className="max-w-full"
                      variant={
                        info?.variante === 'danger'
                          ? 'danger'
                          : info?.variante === 'success'
                            ? 'success'
                            : info?.variante === 'warning'
                              ? 'warning'
                              : info?.variante === 'info'
                                ? 'info'
                                : 'default'
                      }
                    >
                      <span className="truncate">
                        {info ? etiquetaEstado(info) : '—'}
                      </span>
                    </GlowBadge>
                  </span>
                </span>

                {/* Últ. edición (v1.41.0 — sello de la actividad;
                    filas legadas caen al fallback del creador) */}
                <span
                  className="flex min-w-0 items-center gap-1"
                  title={`Última edición: ${a.nombreUltimaEdicion ?? a.nombreResponsable ?? '—'} · ${formatFechaHoraLocal(a.ultimaEdicionEn ?? a.updatedAt)}`}
                >
                  <History className="size-3 shrink-0 text-primary/70" />
                  <span className="max-w-[4.5rem] truncate font-medium">
                    {a.nombreUltimaEdicion ?? a.nombreResponsable ?? '—'}
                  </span>
                  <span className="shrink-0 text-[0.625rem] text-muted-foreground">
                    · {formatTiempoRelativo(a.ultimaEdicionEn ?? a.updatedAt)}
                  </span>
                </span>

                {/* Acciones */}
                <span className="flex items-center justify-end gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="size-6 p-0"
                    onClick={() => onEditar(a)}
                    aria-label={`Editar ${a.nombre}`}
                    disabled={ocupado}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="size-6 p-0 text-destructive hover:text-destructive"
                    onClick={() => setPorEliminar(a)}
                    aria-label={`Eliminar ${a.nombre}`}
                    disabled={ocupado}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </span>
              </div>
            )
        })}
        </div>
      </div>

      {/* Confirmación de borrado */}
      <AlertDialog open={porEliminar !== null} onOpenChange={(abierto) => !abierto && setPorEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar la actividad?</AlertDialogTitle>
            <AlertDialogDescription>
              «{porEliminar?.nombre}» se archivará (borrado suave) y se cortarán sus dependencias
              con otras actividades. Podrá recuperar el historial desde la base de datos si fuera
              necesario.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (porEliminar) onEliminar(porEliminar)
                setPorEliminar(null)
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
