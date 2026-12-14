'use client'

// ===================================================================
// DIÁLOGO: Línea base del cronograma (v1.31.0)
// ===================================================================
// Congela el plan aprobado del objeto (la "línea base" de gestión de
// proyectos) y muestra la comparación del plan ACTUAL contra ella:
//   - Actividades CORRIDAS: cuántos días contables se movió su fin.
//   - NUEVAS: agregadas tras congelar.
//   - ELIMINADAS: estaban en la base y ya no viven.
//   - El FIN del plan contra el fin de la base: ¿la replanificación
//     comprometió la fecha original?
// Distinguir «el plan cambió» de «la obra se atrasó» es la base de
// cualquier reclamación contractual seria.
//
// El cálculo (compararLineaBase) lo hace el DOMINIO en runtime; este
// diálogo solo presenta y dispara las mutaciones del hook.
// ===================================================================

import { useEffect, useState } from 'react'
import {
  Flag,
  Loader2,
  Pin,
  PinOff,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { formatFechaUTC } from '../../../../lib/format'
import { hoyNegocio, isoSoloFecha } from '../../../../domain/cronograma'
import type { InfoLineaBase } from '../../../../domain/cronograma-actividades'
import { GlowBadge } from '../../ui-futurista'
import type { LineaBaseInfo } from '../../../hooks/use-linea-base'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../../components/ui/dialog'
import { Button } from '../../../../components/ui/button'
import { Input } from '../../../../components/ui/input'
import { Label } from '../../../../components/ui/label'
import { cn } from '../../../../lib/utils'

interface DialogoLineaBaseProps {
  abierto: boolean
  onCerrar: () => void
  /** La línea base vigente (null = nunca congelada). */
  vigente: LineaBaseInfo | null
  /** Comparación del plan actual contra la base (null = sin base). */
  comparacion: InfoLineaBase | null
  /** Actividades vivas actuales (para habilitar «congelar»). */
  totalActividades: number
  ocupado?: boolean
  onCongelar: (comentario?: string | null) => Promise<void> | void
  onEliminar: (id: string) => Promise<void> | void
}

export function DialogoLineaBase({
  abierto,
  onCerrar,
  vigente,
  comparacion,
  totalActividades,
  ocupado = false,
  onCongelar,
  onEliminar,
}: DialogoLineaBaseProps) {
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [confirmarReemplazo, setConfirmarReemplazo] = useState(false)
  const [confirmarEliminar, setConfirmarEliminar] = useState(false)

  // Reset del estado local al abrir el diálogo (patrón del codebase:
  // el estado vive en el hook; aquí solo se limpia la vista).
  useEffect(() => {
    if (abierto) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setComentario('')
      setError(null)
      setConfirmarReemplazo(false)
      setConfirmarEliminar(false)
    }
  }, [abierto])

  const hoy = hoyNegocio()

  const congelar = async () => {
    if (totalActividades === 0) {
      setError('El cronograma no tiene actividades: no hay plan que congelar.')
      return
    }
    try {
      await onCongelar(comentario.trim() || null)
      onCerrar()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al congelar la línea base')
    }
  }

  const eliminar = async () => {
    if (!vigente) return
    try {
      await onEliminar(vigente.id)
      setConfirmarEliminar(false)
      onCerrar()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al eliminar la línea base')
    }
  }

  const hayDesvios =
    comparacion !== null &&
    (comparacion.corridas > 0 || comparacion.nuevas > 0 || comparacion.eliminadas > 0)

  return (
    <Dialog open={abierto} onOpenChange={(abierto2) => !abierto2 && onCerrar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="size-5 text-primary" />
            Línea base del cronograma
          </DialogTitle>
          <DialogDescription className="text-left leading-snug">
            La fotografía congelada del plan aprobado. Comparar cualquier replanificación
            contra ella distingue «el plan cambió» de «la obra se atrasó» — la base de
            cualquier reclamación contractual.
          </DialogDescription>
        </DialogHeader>

        {vigente === null ? (
          /* === Sin línea base: ofrecer congelar el plan actual === */
          <div className="flex flex-col gap-3">
            <div className="rounded-md border border-dashed p-4 text-center">
              <Pin className="mx-auto size-6 text-muted-foreground" aria-hidden />
              <p className="mt-1.5 text-sm font-medium">Este objeto no tiene línea base</p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-snug text-muted-foreground">
                Cuando el cronograma quede aprobado, congélelo: las fechas de hoy quedan
                como referencia contractual y cualquier cambio posterior se verá como
                desvío frente a ella.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lb-comentario" className="text-xs">
                Comentario del congelamiento (opcional)
              </Label>
              <Input
                id="lb-comentario"
                className="h-8 text-xs"
                placeholder="Ej.: Plan aprobado en la reunión del inversionista"
                maxLength={300}
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
              />
            </div>
            <Button type="button" onClick={() => void congelar()} disabled={ocupado}>
              {ocupado ? (
                <Loader2 className="mr-1 size-4 animate-spin" />
              ) : (
                <Pin className="mr-1 size-4" />
              )}
              Congelar línea base ({totalActividades} actividades)
            </Button>
          </div>
        ) : (
          /* === Con línea base: resumen y desvíos === */
          <div className="flex flex-col gap-3">
            {/* Cabecera de la base vigente */}
            <div className="rounded-md border bg-muted/30 px-3 py-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-medium">
                  Congelada el {formatFechaUTC(vigente.createdAt)}
                </span>
                <span className="text-muted-foreground">
                  {vigente.cantidad} actividades
                  {vigente.plazoFin ? ` · plazo hasta ${formatoCorto(vigente.plazoFin)}` : ''}
                </span>
                {vigente.comentario ? (
                  <span className="text-muted-foreground">· «{vigente.comentario}»</span>
                ) : null}
              </div>
            </div>

            {/* Métricas del desvío */}
            {comparacion ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <GlowBadge variant={hayDesvios ? 'warning' : 'success'}>
                    {comparacion.corridas} corrida{comparacion.corridas === 1 ? '' : 's'}
                  </GlowBadge>
                  {comparacion.nuevas > 0 ? (
                    <GlowBadge variant="info">{comparacion.nuevas} nuevas</GlowBadge>
                  ) : null}
                  {comparacion.eliminadas > 0 ? (
                    <GlowBadge variant="default">{comparacion.eliminadas} eliminadas</GlowBadge>
                  ) : null}
                  {comparacion.peorDesfaseDias !== null && comparacion.peorDesfaseDias > 0 ? (
                    <GlowBadge variant="danger">
                      Peor: +{comparacion.peorDesfaseDias} d
                    </GlowBadge>
                  ) : null}
                  {comparacion.desfaseFinProyectoDias !== null &&
                  comparacion.desfaseFinProyectoDias !== 0 ? (
                    <GlowBadge variant="warning">
                      Fin del plan:{' '}
                      {comparacion.desfaseFinProyectoDias > 0
                        ? `+${comparacion.desfaseFinProyectoDias} d vs base`
                        : `${comparacion.desfaseFinProyectoDias} d vs base`}
                    </GlowBadge>
                  ) : null}
                </div>
                <p className="text-xs leading-snug text-muted-foreground">
                  {comparacion.resumen}
                </p>

                {/* Tabla de desvíos (solo las que se movieron) */}
                {hayDesvios ? (
                  <div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
                    {comparacion.filas
                      .filter((f) => f.estado !== 'igual')
                      .map((f) => (
                        <div
                          key={`${f.actividadId}-${f.estado}`}
                          className="flex items-center gap-2 rounded-md border bg-card/80 px-2.5 py-1.5"
                        >
                          <span
                            className={cn(
                              'shrink-0 rounded-sm px-1 text-[0.5625rem] font-medium uppercase',
                              f.estado === 'corrida'
                                ? 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400'
                                : f.estado === 'nueva'
                                  ? 'bg-primary/10 text-primary'
                                  : 'bg-muted text-muted-foreground',
                            )}
                          >
                            {f.estado}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-xs" title={f.nombre}>
                            {f.codigo ? (
                              <span className="mr-1 font-mono text-[0.625rem] text-muted-foreground">
                                {f.codigo}
                              </span>
                            ) : null}
                            {f.nombre}
                            {f.critica ? ' ⚠' : ''}
                          </span>
                          <span className="shrink-0 text-[0.6875rem] tabular-nums text-muted-foreground">
                            {f.estado === 'corrida'
                              ? f.baseFin && f.actualFin
                                ? `${formatoCorto(isoSoloFecha(f.baseFin))} → ${formatoCorto(
                                    isoSoloFecha(f.actualFin),
                                  )} (${(f.desfaseFinDias ?? 0) >= 0 ? '+' : ''}${
                                    f.desfaseFinDias ?? 0
                                  } d)`
                                : 'fechas incomparables'
                              : f.estado === 'nueva'
                                ? `no estaba en la base${f.actualFin ? ` · fin ${formatoCorto(isoSoloFecha(f.actualFin))}` : ''}`
                                : 'ya no vive en el cronograma'}
                          </span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="rounded-md border border-accent/40 bg-accent/5 p-3 text-center text-xs text-muted-foreground">
                    El plan actual coincide con la línea base: nada se ha corrido.
                  </p>
                )}
              </>
            ) : null}

            {/* Acciones sobre la base */}
            <div className="flex flex-col gap-2 rounded-md border border-primary/30 bg-primary/5 p-3">
              <p className="text-xs leading-snug text-muted-foreground">
                ¿Se aprobó un plan nuevo? Reemplace la línea base con el plan actual (la
                anterior queda en el historial consultable). Hoy:{' '}
                {formatoCorto(isoSoloFecha(hoy))}.
              </p>
              <Input
                className="h-8 text-xs"
                placeholder="Comentario del nuevo congelamiento (opcional)"
                maxLength={300}
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {confirmarReemplazo ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={ocupado}
                      onClick={() => void congelar()}
                    >
                      {ocupado ? (
                        <Loader2 className="mr-1 size-3.5 animate-spin" />
                      ) : (
                        <Pin className="mr-1 size-3.5" />
                      )}
                      Confirmar: congelar el plan actual
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setConfirmarReemplazo(false)}
                      disabled={ocupado}
                    >
                      Cancelar
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setConfirmarReemplazo(true)}
                    disabled={ocupado || totalActividades === 0}
                  >
                    <Plus className="mr-1 size-3.5" />
                    Reemplazar por el plan actual
                  </Button>
                )}
                {confirmarEliminar ? (
                  <>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={ocupado}
                      onClick={() => void eliminar()}
                    >
                      <Trash2 className="mr-1 size-3.5" />
                      Confirmar: eliminar línea base
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setConfirmarEliminar(false)}
                      disabled={ocupado}
                    >
                      Cancelar
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-destructive hover:text-destructive"
                    onClick={() => setConfirmarEliminar(true)}
                    disabled={ocupado}
                  >
                    <PinOff className="mr-1 size-3.5" />
                    Eliminar línea base
                  </Button>
                )}
              </div>
            </div>

            {/* Aviso de intención */}
            {hayDesvios && comparacion && comparacion.desfaseFinProyectoDias !== null && comparacion.desfaseFinProyectoDias > 0 ? (
              <p className="flex items-start gap-1.5 rounded-md border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-[0.6875rem] leading-snug text-yellow-600 dark:text-yellow-400">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                El fin del plan actual va {comparacion.desfaseFinProyectoDias} días contables
                después del fin de la línea base: la replanificación comprometió la fecha
                original del plan congelado.
              </p>
            ) : null}
          </div>
        )}

        {error ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCerrar} disabled={ocupado}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** "5 ene 2026" compacto (etiquetas de la tabla de desvíos). */
function formatoCorto(iso: string): string {
  return formatFechaUTC(iso)
}
