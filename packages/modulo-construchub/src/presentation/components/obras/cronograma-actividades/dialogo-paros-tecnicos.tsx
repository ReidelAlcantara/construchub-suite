'use client'

// ===================================================================
// DIÁLOGO: Paros técnicos del objeto (v1.31.0)
// ===================================================================
// Registro de los días en que la obra estuvo DETENIDA por causas
// ajenas al ritmo del ejecutor: ciclones, lluvias intensas, falta de
// materiales o transporte, apagones prolongados, roturas de equipo…
// Cada paro es una fecha o un RANGO con su motivo.
//
// Los días de paro NO CONSUMEN PLAZO en ninguna modalidad (ni en
// días calendario): el atraso del objeto y de sus actividades se
// cuenta SIN ellos — «atraso honesto». Se montan dos instancias de
// este diálogo (la sección del cronograma de ejecución y el panel
// del cronograma de actividades); ambas se sincronizan vía el evento
// del hook useParosTecnicos.
// ===================================================================

import { useEffect, useState } from 'react'
import { Ban, CalendarX2, Loader2, Plus, Trash2, Zap } from 'lucide-react'
import { formatFechaUTC } from '../../../../lib/format'
import {
  diasParoEnRango,
  expandirParos,
  hoyNegocio,
  isoSoloFecha,
  type ParoTecnico,
} from '../../../../domain/cronograma'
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

interface DialogoParosTecnicosProps {
  abierto: boolean
  onCerrar: () => void
  /** Paros actuales del objeto (tal como los carga el hook). */
  paros: readonly ParoTecnico[]
  ocupado?: boolean
  onGuardar: (nuevos: ParoTecnico[]) => Promise<void> | void
}

/** Motivos habituales del sector cubano (chips de un clic). */
const MOTIVOS_SUGERIDOS = [
  'Ciclón',
  'Lluvias intensas',
  'Falta de materiales',
  'Falta de transporte',
  'Apagones prolongados',
  'Rotura de equipo',
  'Paralización contractual',
]

/** Fila editable local de un paro. */
interface FilaParo {
  inicio: string
  fin: string
  motivo: string
}

function aFila(p: ParoTecnico): FilaParo {
  return { inicio: p.inicio, fin: p.fin ?? '', motivo: p.motivo ?? '' }
}

function textoRango(f: FilaParo): string {
  const inicio = f.inicio ? formatFechaUTC(f.inicio) : '—'
  if (!f.fin || f.fin === f.inicio) return inicio
  return `${inicio} → ${formatFechaUTC(f.fin)}`
}

function diasFila(f: FilaParo): number {
  if (!f.inicio) return 0
  return diasParoEnRango(
    [{ inicio: f.inicio, fin: f.fin || null, motivo: f.motivo || null }],
    new Date(`${f.inicio}T00:00:00Z`),
    new Date(`${(f.fin || f.inicio).slice(0, 10)}T00:00:00Z`),
  )
}

export function DialogoParosTecnicos({
  abierto,
  onCerrar,
  paros,
  ocupado = false,
  onGuardar,
}: DialogoParosTecnicosProps) {
  const [filas, setFilas] = useState<FilaParo[]>([])
  const [nueva, setNueva] = useState<FilaParo>({ inicio: '', fin: '', motivo: '' })
  const [error, setError] = useState<string | null>(null)

  // Sincronizar el estado local al abrir con los paros del servidor.
  // (Patrón del codebase: el diálogo es un sistema externo que se
  // "abre"; el estado local se resetea al abrirse, como en el resto
  // de diálogos del panel.)
  useEffect(() => {
    if (abierto) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFilas(paros.map(aFila))
      setError(null)
    }
  }, [abierto, paros])

  const hoy = hoyNegocio()
  const totalDias = filas.reduce((s, f) => s + diasFila(f), 0)
  const set = expandirParos(
    filas
      .filter((f) => f.inicio)
      .map((f) => ({ inicio: f.inicio, fin: f.fin || null, motivo: f.motivo || null })),
  )

  const agregar = () => {
    if (!nueva.inicio) {
      setError('Indique la fecha de inicio del paro.')
      return
    }
    if (nueva.fin && nueva.fin < nueva.inicio) {
      setError('El fin del paro no puede ser anterior al inicio.')
      return
    }
    if (filas.length >= 200) {
      setError('Máximo 200 paros por objeto.')
      return
    }
    setFilas((prev) =>
      [...prev, { ...nueva, motivo: nueva.motivo.trim() }].sort((a, b) =>
        a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0,
      ),
    )
    setNueva({ inicio: '', fin: '', motivo: '' })
    setError(null)
  }

  const guardar = async () => {
    const limpios: ParoTecnico[] = filas
      .filter((f) => f.inicio)
      .map((f) => ({
        inicio: f.inicio,
        fin: f.fin && f.fin >= f.inicio ? f.fin : null,
        motivo: f.motivo.trim() ? f.motivo.trim().slice(0, 120) : null,
      }))
    if (limpios.length !== filas.length) {
      setError('Hay filas sin fecha de inicio: complételas o quítelas.')
      return
    }
    try {
      await onGuardar(limpios)
      onCerrar()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar los paros técnicos')
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(abierto2) => !abierto2 && onCerrar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="size-5 text-primary" />
            Paros técnicos del objeto
          </DialogTitle>
          <DialogDescription className="text-left leading-snug">
            Días en que la obra estuvo detenida por causas ajenas al ritmo del ejecutor
            (ciclones, falta de materiales, apagones…). Los días de paro NO consumen plazo
            en ninguna modalidad: el atraso se cuenta sin ellos.
          </DialogDescription>
        </DialogHeader>

        {/* Total a la vista */}
        <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/30 px-3 py-2">
          <CalendarX2 className="size-4 text-primary" aria-hidden />
          <span className="text-sm">
            <strong className="tabular-nums">{filas.length}</strong>{' '}
            {filas.length === 1 ? 'paro registrado' : 'paros registrados'} ·{' '}
            <strong className="tabular-nums">{totalDias}</strong>{' '}
            {totalDias === 1 ? 'día exento' : 'días exentos'} de conteo
          </span>
          {set.size > 0 ? (
            <span className="text-xs text-muted-foreground">
              (el día de hoy {set.has(isoSoloFecha(hoy)) ? 'SÍ' : 'NO'} es paro)
            </span>
          ) : null}
        </div>

        {/* Lista de paros */}
        {filas.length === 0 ? (
          <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
            Sin paros técnicos registrados. Agregue abajo el primero.
          </p>
        ) : (
          <div className="flex max-h-72 flex-col gap-1.5 overflow-y-auto pr-1">
            {filas.map((f, i) => (
              <div
                key={`${f.inicio}-${i}`}
                className="flex items-center gap-2 rounded-md border bg-card/80 px-2.5 py-2"
              >
                <Ban className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-medium tabular-nums">{textoRango(f)}</span>
                  <span className="ml-2 text-[0.6875rem] text-muted-foreground">
                    {diasFila(f)} {diasFila(f) === 1 ? 'día' : 'días'}
                    {f.motivo ? ` · ${f.motivo}` : ''}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 size-7 p-0"
                  aria-label={`Quitar el paro del ${textoRango(f)}`}
                  disabled={ocupado}
                  onClick={() => setFilas((prev) => prev.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Nuevo paro */}
        <div className="rounded-md border border-primary/30 bg-primary/5 p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="paro-inicio" className="text-xs">
                Inicio del paro
              </Label>
              <Input
                id="paro-inicio"
                type="date"
                className="h-8 text-xs"
                value={nueva.inicio}
                onChange={(e) => setNueva((p) => ({ ...p, inicio: e.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="paro-fin" className="text-xs">
                Fin (opcional: rango)
              </Label>
              <Input
                id="paro-fin"
                type="date"
                className="h-8 text-xs"
                value={nueva.fin}
                min={nueva.inicio || undefined}
                onChange={(e) => setNueva((p) => ({ ...p, fin: e.target.value }))}
              />
            </div>
          </div>
          <div className="mt-2 flex flex-col gap-1.5">
            <Label htmlFor="paro-motivo" className="text-xs">
              Motivo
            </Label>
            <Input
              id="paro-motivo"
              className="h-8 text-xs"
              placeholder="Ej.: Ciclón Ian — sin suministro eléctrico"
              maxLength={120}
              value={nueva.motivo}
              onChange={(e) => setNueva((p) => ({ ...p, motivo: e.target.value }))}
            />
          </div>
          {/* Chips de motivos habituales del sector */}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MOTIVOS_SUGERIDOS.map((m) => (
              <button
                key={m}
                type="button"
                className={cn(
                  'rounded-full border px-2 py-0.5 text-[0.625rem] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground',
                  nueva.motivo === m && 'border-primary/60 bg-primary/10 text-foreground',
                )}
                onClick={() => setNueva((p) => ({ ...p, motivo: p.motivo === m ? '' : m }))}
              >
                {m}
              </button>
            ))}
          </div>
          <Button type="button" size="sm" className="mt-2.5 h-7 text-xs" onClick={agregar}>
            <Plus className="mr-1 size-3.5" />
            Agregar a la lista
          </Button>
        </div>

        {error ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onCerrar} disabled={ocupado}>
            Cancelar
          </Button>
          <Button type="button" onClick={() => void guardar()} disabled={ocupado}>
            {ocupado ? <Loader2 className="mr-1 size-4 animate-spin" /> : null}
            Guardar paros
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
