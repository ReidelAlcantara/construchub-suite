'use client'

// ===================================================================
// DIÁLOGO: Parte de avance del cronograma (v1.32.0)
// ===================================================================
// El registro SEMANAL de la ejecución real: de una vez, el % de
// avance físico, la fecha de inicio real y la terminación de TODAS
// las actividades vivas del objeto — lo que se llena antes de la
// reunión de producción («¿qué se hizo esta semana?»).
//
//   - Filas ordenadas por relevancia: primero las que NECESITAN
//     ATENCIÓN (vencidas / avance atrasado), luego las en curso,
//     luego las pendientes. Terminadas e hitos quedan fuera.
//   - Cada fila muestra el % ESPERADO a hoy según el plan, junto al
//     % real que se edita — la desviación se ve mientras se llena.
//   - Marcar terminada pide la fecha real de fin (hoy por defecto).
//   - Si el avance empezó pero falta la fecha de INICIO real, la fila
//     la pide (con botón «hoy») — sin ella la curva S del EV la
//     estima; con ella, la ejecución queda fechada de verdad.
//   - Las fechas reales que caigan fuera del plazo del objeto ofrecen
//     extenderlo al guardar (vínculo al 100 %, v1.28.2/v1.29.0).
//
// Solo usa primitivas compartidas web + desktop; el cálculo (qué
// filas, esperado, relevancia) vive en el dominio (construirParte).
// ===================================================================

import { useEffect, useMemo, useState } from 'react'
import {
  CalendarCheck2,
  CheckCircle2,
  Loader2,
  PlayCircle,
  TriangleAlert,
  UnfoldVertical,
} from 'lucide-react'
import {
  calcularExtensionPlazo,
  construirParteAvance,
  validarActividadEnPlazo,
  validarFilaAvance,
  type CambioAvance,
  type DatosActividad,
  type InfoAtrasoActividad,
  type PlazoObjeto,
} from '../../../../domain/cronograma-actividades'
import { hoyISO, isoSoloFecha } from '../../../../domain/cronograma'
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
import { cn } from '../../../../lib/utils'

/** Edición local de una fila del parte. */
interface Edicion {
  progreso: string
  terminada: boolean
  fechaFinReal: string
  fechaInicioReal: string
}

interface DialogoParteAvanceProps {
  abierto: boolean
  onCerrar: () => void
  actividades: readonly DatosActividad[]
  infos: Record<string, InfoAtrasoActividad>
  /** Plazo del objeto (cronograma de ejecución): las fechas reales
   *  viven dentro de él; si una queda fuera, se ofrece extenderlo. */
  plazo?: PlazoObjeto
  ocupado?: boolean
  /** Guarda el parte; true = guardado (el diálogo se cierra). */
  onGuardar: (
    cambios: CambioAvance[],
    extenderPlazo: boolean,
  ) => Promise<boolean>
}

/** Etiqueta corta del estado de una fila. */
function chipEstado(info: InfoAtrasoActividad | undefined): { texto: string; tono: string } {
  if (!info) return { texto: '—', tono: 'text-muted-foreground' }
  if (info.estado === 'vencida') {
    const d = info.desglose.dias
    return { texto: d != null ? `vencida ${d} d` : 'vencida', tono: 'text-destructive' }
  }
  if (info.atrasada) return { texto: 'avance atrasado', tono: 'text-yellow-600 dark:text-yellow-400' }
  if (info.estado === 'en-curso') return { texto: 'en curso', tono: 'text-blue-600 dark:text-blue-400' }
  return { texto: 'pendiente', tono: 'text-muted-foreground' }
}

export function DialogoParteAvance({
  abierto,
  onCerrar,
  actividades,
  infos,
  plazo,
  ocupado = false,
  onGuardar,
}: DialogoParteAvanceProps) {
  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>({})
  const [error, setError] = useState<string | null>(null)
  const [extender, setExtender] = useState(true)

  // El parte se reconstruye al abrir (estado local reseteado).
  const parte = useMemo(() => construirParteAvance(actividades, infos), [actividades, infos])

  useEffect(() => {
    if (abierto) {
      const inicial: Record<string, Edicion> = {}
      for (const f of parte.filas) {
        inicial[f.actividad.id] = {
          progreso: String(Math.round(f.actividad.progreso)),
          terminada: f.actividad.terminada,
          fechaFinReal: f.actividad.fechaFinReal
            ? isoSoloFecha(f.actividad.fechaFinReal)
            : '',
          fechaInicioReal: f.actividad.fechaInicioReal
            ? isoSoloFecha(f.actividad.fechaInicioReal)
            : '',
        }
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEdiciones(inicial)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError(null)
    }
  }, [abierto, parte.filas])

  const set = (id: string, parche: Partial<Edicion>) => {
    setEdiciones((prev) => ({ ...prev, [id]: { ...prev[id], ...parche } }))
  }

  /** Cambios reales (solo lo que difiere de la actividad guardada). */
  const cambios: CambioAvance[] = useMemo(() => {
    const out: CambioAvance[] = []
    for (const f of parte.filas) {
      const e = ediciones[f.actividad.id]
      if (!e) continue
      const a = f.actividad
      const c: CambioAvance = { id: a.id }
      const prog = Math.max(0, Math.min(100, Number(e.progreso) || 0))
      if (Math.round(prog) !== Math.round(a.progreso)) c.progreso = prog
      const finReal = e.fechaFinReal || null
      if (finReal !== (a.fechaFinReal ? isoSoloFecha(a.fechaFinReal) : null)) {
        c.fechaFinReal = finReal
      }
      const iniReal = e.fechaInicioReal || null
      if (iniReal !== (a.fechaInicioReal ? isoSoloFecha(a.fechaInicioReal) : null)) {
        c.fechaInicioReal = iniReal
      }
      if (e.terminada !== a.terminada) c.terminada = e.terminada
      if (Object.keys(c).length > 1) out.push(c)
    }
    return out
  }, [parte.filas, ediciones])

  const terminadasNuevas = useMemo(
    () =>
      cambios.filter((c) => {
        const e = ediciones[c.id]
        return e?.terminada === true && c.terminada === true
      }).length,
    [cambios, ediciones],
  )

  /** Fechas reales FINALES de las filas con cambios, para el vínculo
   *  con el plazo del objeto. */
  const fechasFinales = useMemo(
    () =>
      cambios.map((c) => {
        const a = actividades.find((x) => x.id === c.id)
        return {
          fechaInicio: a?.fechaInicio ?? null,
          fechaFin: a?.fechaFin ?? null,
          fechaInicioReal:
            c.fechaInicioReal !== undefined ? c.fechaInicioReal : a?.fechaInicioReal ?? null,
          fechaFinReal: c.fechaFinReal !== undefined ? c.fechaFinReal : a?.fechaFinReal ?? null,
        }
      }),
    [cambios, actividades],
  )

  /** ¿Algún cambio cae fuera del plazo? → ofrecer la extensión. */
  const fueraPlazo = useMemo(() => {
    if (!plazo || cambios.length === 0) return null
    const errores = fechasFinales.filter((f) => !validarActividadEnPlazo(f, plazo).ok)
    if (errores.length === 0) return null
    const propuesta = calcularExtensionPlazo(fechasFinales, plazo)
    return { cantidad: errores.length, propuesta }
  }, [plazo, cambios.length, fechasFinales])

  /** Grupos por relevancia (mismo orden del dominio, para titulares). */
  const grupos = useMemo(() => {
    const atencion: typeof parte.filas = []
    const curso: typeof parte.filas = []
    const pendientes: typeof parte.filas = []
    for (const f of parte.filas) {
      const info = infos[f.actividad.id]
      if (info?.atrasada) atencion.push(f)
      else if (info?.estado === 'en-curso') curso.push(f)
      else pendientes.push(f)
    }
    return { atencion, curso, pendientes }
  }, [parte.filas, infos])

  const guardar = async () => {
    if (cambios.length === 0) {
      setError('No hay cambios que guardar: ajuste el avance de alguna actividad.')
      return
    }
    // Validación semántica de cada fila (con nombre para ubicar).
    const errores: string[] = []
    for (const c of cambios) {
      const a = actividades.find((x) => x.id === c.id)
      if (!a) continue
      const e = validarFilaAvance(c, a)
      if (e) errores.push(`«${a.nombre}»: ${e}`)
    }
    if (errores.length > 0) {
      setError(errores.join(' '))
      return
    }
    // Vínculo con el plazo: si hay fechas fuera y NO se extiende, no
    // se puede guardar (el servidor lo rechazaría igual).
    if (fueraPlazo && !extender) {
      setError(
        'Hay fechas reales fuera del plazo del objeto. Marque «extender el plazo» para cubrirlas.',
      )
      return
    }
    setError(null)
    const okGuardado = await onGuardar(cambios, fueraPlazo ? extender : false)
    if (okGuardado) onCerrar()
  }

  /** Una fila del parte. */
  const renderFila = (f: (typeof parte.filas)[number]) => {
    const a = f.actividad
    const e = ediciones[a.id]
    if (!e) return null
    const info = infos[a.id]
    const chip = chipEstado(info)
    const prog = Math.max(0, Math.min(100, Number(e.progreso) || 0))
    const esperado = f.esperado
    const desviacion = esperado !== null ? Math.round(prog - esperado) : null
    // ¿Falta la fecha de inicio real? Se pide si hay avance (original
    // o editado) o fecha de fin real y aún no se indicó.
    const pedirInicioReal =
      !e.fechaInicioReal && (a.progreso > 0 || prog > 0 || a.fechaFinReal != null || e.terminada)
    return (
      <div
        key={a.id}
        className={cn(
          'rounded-md border border-border/60 bg-card/60 p-2',
          cambios.some((c) => c.id === a.id) && 'border-primary/50 bg-primary/5',
        )}
      >
        {/* Línea 1: quién y cómo va */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                info?.variante === 'danger'
                  ? 'bg-destructive'
                  : info?.variante === 'warning'
                    ? 'bg-yellow-400'
                    : 'bg-muted-foreground/50',
              )}
              aria-hidden
            />
            {a.codigo ? (
              <span className="shrink-0 font-mono text-[0.625rem] text-muted-foreground">
                {a.codigo}
              </span>
            ) : null}
            <span className="truncate text-xs font-medium" title={a.nombre}>
              {a.nombre}
            </span>
          </div>
          <span className={cn('shrink-0 text-[0.625rem] font-medium', chip.tono)}>
            {chip.texto}
          </span>
        </div>
        {/* Línea 2: esperado · real · terminación */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-[0.625rem] text-muted-foreground" title="% esperado a hoy según el plan">
            esperado <b className="tabular-nums">{esperado !== null ? `${Math.round(esperado)}%` : '—'}</b>
            {desviacion !== null && esperado !== null ? (
              <b
                className={cn(
                  'ml-1 tabular-nums',
                  desviacion < -10
                    ? 'text-destructive'
                    : desviacion < 0
                      ? 'text-yellow-600 dark:text-yellow-400'
                      : 'text-emerald-600 dark:text-emerald-400',
                )}
              >
                ({desviacion > 0 ? `+${desviacion}` : desviacion})
              </b>
            ) : null}
          </span>
          <span className="inline-flex items-center gap-1">
            <Input
              type="number"
              min={0}
              max={100}
              value={e.progreso}
              onChange={(ev) => set(a.id, { progreso: ev.target.value })}
              disabled={e.terminada}
              className="h-7 w-16 text-xs tabular-nums"
              aria-label={`Avance real de ${a.nombre}`}
            />
            <span className="text-[0.625rem] text-muted-foreground">%</span>
          </span>
          <Button
            type="button"
            variant={e.terminada ? 'default' : 'outline'}
            size="sm"
            className="h-7 gap-1 px-2 text-[0.625rem]"
            onClick={() => {
              if (!e.terminada && !e.fechaFinReal) set(a.id, { fechaFinReal: hoyISO() })
              set(a.id, { terminada: !e.terminada })
            }}
            aria-pressed={e.terminada}
          >
            <CheckCircle2 className="size-3" aria-hidden />
            {e.terminada ? 'Terminada' : 'Terminar'}
          </Button>
          {e.terminada ? (
            <Input
              type="date"
              value={e.fechaFinReal}
              onChange={(ev) => set(a.id, { fechaFinReal: ev.target.value })}
              className="h-7 w-[9.5rem] text-xs"
              aria-label={`Fecha real de fin de ${a.nombre}`}
            />
          ) : null}
        </div>
        {/* Línea 3 (condicional): la fecha de inicio real que falta */}
        {pedirInicioReal ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-sm bg-yellow-500/10 px-1.5 py-1 text-[0.625rem] text-yellow-700 dark:text-yellow-400">
            <PlayCircle className="size-3" aria-hidden />
            <span className="font-medium">¿Cuándo comenzó?</span>
            <Input
              type="date"
              value={e.fechaInicioReal}
              onChange={(ev) => set(a.id, { fechaInicioReal: ev.target.value })}
              className="h-6 w-[8.5rem] text-[0.625rem]"
              aria-label={`Fecha real de inicio de ${a.nombre}`}
            />
            <button
              type="button"
              className="underline underline-offset-2 hover:opacity-80"
              onClick={() => set(a.id, { fechaInicioReal: hoyISO() })}
            >
              hoy
            </button>
          </div>
        ) : null}
      </div>
    )
  }

  const titularGrupo = (
    texto: string,
    cantidad: number,
    tono: 'danger' | 'info' | 'muted',
    Icono: typeof TriangleAlert,
  ) => (
    <p
      className={cn(
        'flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-wide',
        tono === 'danger'
          ? 'text-destructive'
          : tono === 'info'
            ? 'text-blue-600 dark:text-blue-400'
            : 'text-muted-foreground',
      )}
    >
      <Icono className="size-3.5" aria-hidden />
      {texto}
      <span className="font-normal tabular-nums">({cantidad})</span>
    </p>
  )

  return (
    <Dialog open={abierto} onOpenChange={(o) => (o ? undefined : onCerrar())}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <CalendarCheck2 className="size-4 text-primary" />
            Parte de avance
          </DialogTitle>
          <DialogDescription className="text-xs leading-snug">
            El registro de la ejecución real: el % ejecutado, la fecha en que comenzó y la
            terminación de cada actividad — se llena de una vez antes de la reunión. El atraso,
            la curva S y el físico-financiero se recalculan solos al guardar.
            {' '}Hoy es {hoyISO()}.
          </DialogDescription>
        </DialogHeader>

        {/* Resumen del parte */}
        <p className="rounded-md border bg-muted/40 px-2.5 py-1.5 text-[0.6875rem] text-muted-foreground">
          {parte.resumen}
        </p>

        {error ? (
          <p className="flex items-start gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-[0.6875rem] text-destructive">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{error}</span>
          </p>
        ) : null}

        {/* Filas */}
        {parte.filas.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center">
            <p className="text-sm font-medium">Nada que actualizar</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-snug text-muted-foreground">
              No hay actividades vivas con plan. {parte.terminadas > 0 ? `Las ${parte.terminadas} terminadas ya no se editan aquí.` : ''}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {grupos.atencion.length > 0 ? (
              <section className="flex flex-col gap-1.5">
                {titularGrupo('Necesitan atención', grupos.atencion.length, 'danger', TriangleAlert)}
                {grupos.atencion.map(renderFila)}
              </section>
            ) : null}
            {grupos.curso.length > 0 ? (
              <section className="flex flex-col gap-1.5">
                {titularGrupo('En curso', grupos.curso.length, 'info', PlayCircle)}
                {grupos.curso.map(renderFila)}
              </section>
            ) : null}
            {grupos.pendientes.length > 0 ? (
              <section className="flex flex-col gap-1.5">
                {titularGrupo('Por comenzar', grupos.pendientes.length, 'muted', CalendarCheck2)}
                {grupos.pendientes.map(renderFila)}
              </section>
            ) : null}
          </div>
        )}

        {/* v1.32.0: fechas reales fuera del plazo → extensión. */}
        {fueraPlazo ? (
          <p className="flex flex-wrap items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 p-2 text-[0.6875rem] text-primary">
            <UnfoldVertical className="size-3.5" aria-hidden />
            <span>
              {fueraPlazo.cantidad} fecha(s) real(es) caen fuera del plazo del objeto. Al guardar,
              el plazo se extenderá a {fueraPlazo.propuesta?.rangoPropuesto ?? 'el rango necesario'}.
              <label className="ml-2 inline-flex cursor-pointer items-center gap-1 font-medium">
                <input
                  type="checkbox"
                  checked={extender}
                  onChange={(ev) => setExtender(ev.target.checked)}
                  className="size-3.5 accent-primary"
                />
                extender el plazo
              </label>
            </span>
          </p>
        ) : null}

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[0.6875rem] text-muted-foreground">
            {cambios.length === 0
              ? 'Sin cambios aún.'
              : `${cambios.length} ${cambios.length === 1 ? 'actividad con cambios' : 'actividades con cambios'}${terminadasNuevas > 0 ? ` · ${terminadasNuevas} por terminar` : ''}`}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => void guardar()}
              disabled={ocupado || cambios.length === 0 || parte.filas.length === 0}
            >
              {ocupado ? <Loader2 className="size-3.5 animate-spin" /> : <CalendarCheck2 className="size-3.5" />}
              Guardar parte{cambios.length > 0 ? ` (${cambios.length})` : ''}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
