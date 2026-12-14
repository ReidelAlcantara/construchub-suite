'use client'

// ===================================================================
// DIÁLOGO: Crear / editar actividad del cronograma (v1.28.0)
// ===================================================================
// Formulario completo de una actividad constructiva:
//   - Identificación: código, nombre, hito.
//   - Plan: fecha de inicio, fecha de fin o duración (días
//     contables de la modalidad). Si trae ambas fechas, la duración
//     se deriva; si solo duración, la red CPM la programa.
//   - Avance real: % de avance, terminada + fecha real.
//   - Financiero: costo planificado / ejecutado (CUP).
//   - Dependencias (predecesoras): actividad + tipo (FS/SS/FF/SF) +
//     lag. Se guardan tras guardar la actividad.
// Solo usa primitivas compartidas web + desktop.
// ===================================================================

import { useEffect, useMemo, useState } from 'react'
import { Loader2, Plus, Trash2, Milestone, CalendarRange, UnfoldVertical } from 'lucide-react'
import {
  TIPOS_RELACION,
  calcularExtensionPlazo,
  validarActividadEnPlazo,
  type DatosActividad,
  type DatosDependencia,
  type PlazoObjeto,
  type TipoRelacion,
} from '../../../../domain/cronograma-actividades'
import { isoSoloFecha, hoyISO } from '../../../../domain/cronograma'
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
import { Textarea } from '../../../../components/ui/textarea'
import { Separator } from '../../../../components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../../components/ui/select'
import { cn } from '../../../../lib/utils'

interface DialogoActividadProps {
  abierto: boolean
  onCerrar: () => void
  /** Actividad a editar; null = crear nueva. */
  actividad: DatosActividad | null
  /** Las demás actividades del objeto (para el selector de predecesoras). */
  actividades: readonly DatosActividad[]
  dependencias: readonly DatosDependencia[]
  /** Plazo del objeto (cronograma de ejecución): límite de TODAS las
   *  fechas de la actividad — vínculo al 100 % (v1.28.2). */
  plazo?: PlazoObjeto
  ocupado?: boolean
  onGuardar: (datos: {
    id: string | null
    entrada: {
      codigo: string | null
      nombre: string
      esHito: boolean
      fechaInicio: string | null
      fechaFin: string | null
      duracionDias: number | null
      progreso: number
      terminada: boolean
      fechaInicioReal: string | null
      fechaFinReal: string | null
      costoPlanificado: number | null
      costoEjecutado: number | null
      responsable: string | null
      /** v1.29.0: ensanchar el plazo del objeto (solo hacia afuera)
       *  para cubrir estas fechas antes de validar en el servidor. */
      extenderPlazo?: boolean
    }
    /** Dependencias nuevas/editadas a aplicar tras guardar. */
    dependenciasNuevas: { predecesoraId: string; tipo: TipoRelacion; lagDias: number }[]
    /** Pares a desvincular tras guardar. */
    dependenciasFuera: { predecesoraId: string; sucesoraId: string }[]
  }) => void
}

interface FilaDep {
  predecesoraId: string
  tipo: TipoRelacion
  lagDias: number
  existente?: boolean
  eliminada?: boolean
}

export function DialogoActividad({
  abierto,
  onCerrar,
  actividad,
  actividades,
  dependencias,
  plazo,
  ocupado = false,
  onGuardar,
}: DialogoActividadProps) {
  const esNueva = actividad === null

  // Plazo del objeto en ISO «YYYY-MM-DD» (para min/max de los inputs
  // y para la validación al guardar).
  const plazoISO = useMemo(() => {
    if (!plazo) return null
    const inicio = plazo.inicio ? isoSoloFecha(plazo.inicio) : null
    const fin = plazo.fin ? isoSoloFecha(plazo.fin) : null
    return inicio && fin ? { inicio, fin } : null
  }, [plazo])

  // --- Estado del formulario ---
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const [esHito, setEsHito] = useState(false)
  const [fechaInicio, setFechaInicio] = useState('')
  const [fechaFin, setFechaFin] = useState('')
  const [duracion, setDuracion] = useState('')
  const [progreso, setProgreso] = useState('0')
  const [terminada, setTerminada] = useState(false)
  const [fechaInicioReal, setFechaInicioReal] = useState('')
  const [fechaFinReal, setFechaFinReal] = useState('')
  const [costoPlan, setCostoPlan] = useState('')
  const [costoEjec, setCostoEjec] = useState('')
  const [responsable, setResponsable] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [deps, setDeps] = useState<FilaDep[]>([])
  // v1.29.0: el usuario pidió ENSANCHAR el plazo del objeto para
  // cubrir las fechas de esta actividad (solo hacia afuera).
  const [extender, setExtender] = useState(false)

  // Cargar valores al abrir.
  useEffect(() => {
    if (!abierto) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- inicializa el formulario desde la actividad (patrón de los diálogos de edición)
    setError(null)
    setExtender(false)
    if (actividad) {
      setCodigo(actividad.codigo ?? '')
      setNombre(actividad.nombre)
      setEsHito(actividad.esHito)
      setFechaInicio(actividad.fechaInicio ? isoSoloFecha(actividad.fechaInicio) : '')
      setFechaFin(actividad.fechaFin ? isoSoloFecha(actividad.fechaFin) : '')
      setDuracion(actividad.duracionDias !== null ? String(actividad.duracionDias) : '')
      setProgreso(String(Math.round(actividad.progreso)))
      setTerminada(actividad.terminada)
      setFechaInicioReal(actividad.fechaInicioReal ? isoSoloFecha(actividad.fechaInicioReal) : '')
      setFechaFinReal(actividad.fechaFinReal ? isoSoloFecha(actividad.fechaFinReal) : '')
      setCostoPlan(actividad.costoPlanificado !== null ? String(actividad.costoPlanificado) : '')
      setCostoEjec(actividad.costoEjecutado !== null ? String(actividad.costoEjecutado) : '')
      setResponsable(actividad.responsable ?? '')
      // Predecesoras existentes (yo = sucesora).
      setDeps(
        dependencias
          .filter((d) => d.sucesoraId === actividad.id)
          .map((d) => ({
            predecesoraId: d.predecesoraId,
            tipo: d.tipo,
            lagDias: d.lagDias,
            existente: true,
          })),
      )
    } else {
      setCodigo('')
      setNombre('')
      setEsHito(false)
      setFechaInicio('')
      setFechaFin('')
      setDuracion('')
      setProgreso('0')
      setTerminada(false)
      setFechaInicioReal('')
      setFechaFinReal('')
      setCostoPlan('')
      setCostoEjec('')
      setResponsable('')
      setDeps([])
    }
     
  }, [abierto, actividad?.id])

  const candidatas = useMemo(
    () => actividades.filter((a) => a.id !== actividad?.id),
    [actividades, actividad?.id],
  )

  // v1.29.0: propuesta para ENSANCHAR el plazo del objeto según las
  // fechas actuales del formulario (null si ya caen dentro).
  const propuestaExt = useMemo(
    () =>
      plazoISO
        ? calcularExtensionPlazo(
            [
              {
                fechaInicio: fechaInicio || null,
                fechaFin: fechaFin || null,
                fechaInicioReal: fechaInicioReal || null,
                fechaFinReal: fechaFinReal || null,
              },
            ],
            plazoISO,
          )
        : null,
    [plazoISO, fechaInicio, fechaFin, fechaInicioReal, fechaFinReal],
  )

  // Límites del calendario: el plazo vigente… o el AMPLIADO cuando
  // el usuario decidió extender (así el selector puede llegar a las
  // fechas nuevas, v1.29.0).
  const limites = useMemo(() => {
    if (!plazoISO) return null
    if (extender && propuestaExt) {
      return {
        inicio: isoSoloFecha(propuestaExt.nuevoInicio),
        fin: isoSoloFecha(propuestaExt.nuevoFin),
      }
    }
    return plazoISO
  }, [plazoISO, extender, propuestaExt])

  const nombreDe = (id: string) => {
    const a = actividades.find((x) => x.id === id)
    return a ? `${a.codigo ? `${a.codigo} — ` : ''}${a.nombre}` : '?'
  }

  const alternarDep = (id: string) => {
    setDeps((prev) => {
      const existente = prev.find((d) => d.predecesoraId === id)
      if (existente) return prev.filter((d) => d.predecesoraId !== id)
      return [...prev, { predecesoraId: id, tipo: 'FS' as TipoRelacion, lagDias: 0 }]
    })
  }

  const guardar = () => {
    const nombreLimpio = nombre.trim()
    if (!nombreLimpio) {
      setError('El nombre de la actividad es obligatorio.')
      return
    }
    if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
      setError('La fecha de fin no puede ser anterior a la de inicio.')
      return
    }
    if (!esHito && !fechaInicio && !fechaFin && !duracion.trim()) {
      setError('Indique las fechas del plan o la duración en días.')
      return
    }
    if (terminada && !fechaFinReal) {
      setError('Al marcar terminada, indique la fecha real de terminación.')
      return
    }
    if (fechaInicioReal && fechaFinReal && fechaFinReal < fechaInicioReal) {
      setError('La fecha real de fin no puede ser anterior a la de inicio real.')
      return
    }
    // VÍNCULO TOTAL con el cronograma de ejecución del objeto
    // (v1.28.2): ninguna fecha puede salirse del plazo.
    // v1.29.0: si el usuario pidió EXTENDER el plazo y hay una
    // propuesta, la validación local cede — el servidor ensancha el
    // plazo (solo hacia afuera) y valida contra él.
    if (plazoISO && !(extender && propuestaExt)) {
      const v = validarActividadEnPlazo(
        {
          fechaInicio: fechaInicio || null,
          fechaFin: fechaFin || null,
          fechaInicioReal: fechaInicioReal || null,
          fechaFinReal: fechaFinReal || null,
        },
        plazoISO,
      )
      if (!v.ok) {
        setError(`Fuera del plazo del objeto (${v.rangoTexto}): ${v.errores.join(' ')}`)
        return
      }
    }
    const dur = duracion.trim() === '' ? null : Math.max(0, Math.round(Number(duracion)))
    if (dur !== null && Number.isNaN(dur)) {
      setError('La duración debe ser un número de días.')
      return
    }
    setError(null)
    onGuardar({
      id: actividad?.id ?? null,
      entrada: {
        codigo: codigo.trim() || null,
        nombre: nombreLimpio,
        esHito,
        fechaInicio: fechaInicio || null,
        fechaFin: esHito ? null : fechaFin || null,
        duracionDias: esHito ? null : dur,
        progreso: terminada ? 100 : Math.max(0, Math.min(100, Number(progreso) || 0)),
        terminada,
        fechaInicioReal: fechaInicioReal || null,
        fechaFinReal: terminada ? fechaFinReal || null : null,
        costoPlanificado: costoPlan.trim() === '' ? null : Number(costoPlan),
        costoEjecutado: costoEjec.trim() === '' ? null : Number(costoEjec),
        responsable: responsable.trim() || null,
        extenderPlazo: extender && propuestaExt ? true : undefined,
      },
      dependenciasNuevas: deps.map((d) => ({
        predecesoraId: d.predecesoraId,
        tipo: d.tipo,
        lagDias: d.lagDias,
      })),
      dependenciasFuera: dependencias
        .filter(
          (d) =>
            d.sucesoraId === actividad?.id &&
            !deps.some((n) => n.predecesoraId === d.predecesoraId),
        )
        .map((d) => ({ predecesoraId: d.predecesoraId, sucesoraId: d.sucesoraId })),
    })
  }

  return (
    <Dialog open={abierto} onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {esNueva ? 'Nueva actividad constructiva' : 'Editar actividad'}
          </DialogTitle>
          <DialogDescription>
            Plan, avance real, peso financiero y dependencias. Los atrasos y la ruta crítica se
            calculan solos a partir de estos datos.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* === Identificación === */}
          <div className="grid grid-cols-[6rem_1fr_auto] items-end gap-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="act-codigo" className="text-xs">
                Código
              </Label>
              <Input
                id="act-codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="A-1"
                className="h-8 text-xs"
                maxLength={24}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="act-nombre" className="text-xs">
                Nombre de la actividad *
              </Label>
              <Input
                id="act-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Cimentación y zapatas"
                className="h-8 text-xs"
                maxLength={180}
              />
            </div>
            <Button
              type="button"
              variant={esHito ? 'default' : 'outline'}
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => {
                setEsHito(!esHito)
                if (!esHito) {
                  setDuracion('')
                  setFechaFin('')
                }
              }}
              aria-pressed={esHito}
            >
              <Milestone className="size-3.5" />
              Hito
            </Button>
          </div>

          {/* === Plan === */}
          <div>
            <p className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[0.6875rem] font-medium text-muted-foreground uppercase">
              Plan {esHito ? '(hito: solo la fecha)' : ''}
              {plazoISO ? (
                <span className="inline-flex items-center gap-1 rounded-sm border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[0.625rem] tracking-normal normal-case">
                  <CalendarRange className="size-3" aria-hidden />
                  {plazoISO.inicio} → {plazoISO.fin}
                </span>
              ) : null}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="act-inicio" className="text-xs">
                  Inicio {esHito ? 'del hito' : 'planificado'}
                </Label>
                <Input
                  id="act-inicio"
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  min={limites?.inicio}
                  max={limites?.fin}
                  className="h-8 text-xs"
                />
              </div>
              {esHito ? null : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="act-fin" className="text-xs">
                      Fin planificado
                    </Label>
                    <Input
                      id="act-fin"
                      type="date"
                      value={fechaFin}
                      onChange={(e) => setFechaFin(e.target.value)}
                      min={limites?.inicio}
                      max={limites?.fin}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="act-dur" className="text-xs">
                      Duración (días contables)
                    </Label>
                    <Input
                      id="act-dur"
                      type="number"
                      min={0}
                      value={duracion}
                      onChange={(e) => setDuracion(e.target.value)}
                      placeholder={fechaFin && fechaInicio ? 'derivada' : '45'}
                      className="h-8 text-xs"
                      disabled={Boolean(fechaFin && fechaInicio)}
                    />
                  </div>
                </>
              )}
            </div>
            {fechaInicio && fechaFin && fechaFin < fechaInicio ? (
              <p className="mt-1 text-[0.6875rem] text-destructive">
                El fin no puede ser anterior al inicio.
              </p>
            ) : (
              <p className="mt-1 text-[0.625rem] leading-snug text-muted-foreground">
                {plazoISO
                  ? `Las fechas deben caer DENTRO del plazo del objeto (${plazoISO.inicio} → ${plazoISO.fin}): es el vínculo al 100 % con su cronograma de ejecución. Si la actividad necesita ir más lejos, puede extender ese plazo aquí mismo.`
                  : 'El objeto aún no tiene plazo definido: fije las fechas de su cronograma de ejecución para acotar las actividades. Con inicio y fin, la duración se cuenta en días contables de la modalidad vigente.'}
              </p>
            )}

            {/* v1.29.0: confirmación de la extensión del plazo. */}
            {extender && propuestaExt ? (
              <p className="mt-1 flex flex-wrap items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 p-2 text-[0.6875rem] text-primary">
                <UnfoldVertical className="size-3.5" aria-hidden />
                <span>
                  El plazo del objeto se EXTENDERÁ a {propuestaExt.rangoPropuesto} al guardar —
                  cubriendo las fechas de esta actividad.{' '}
                  <button
                    type="button"
                    className="underline underline-offset-2 hover:opacity-80"
                    onClick={() => setExtender(false)}
                  >
                    No extender
                  </button>
                </span>
              </p>
            ) : null}
          </div>

          {/* === Avance real === */}
          <div>
            <p className="mb-1.5 text-[0.6875rem] font-medium text-muted-foreground uppercase">
              Avance real
            </p>
            <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3">
              {/* v1.32.0: fecha de INICIO real — cuándo comenzó de
                  verdad. Con ella la curva S del EV reparte el valor
                  ganado en el tiempo real (sin estimarlo). */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="act-inireal" className="text-xs">
                  Comenzó el (real)
                </Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="act-inireal"
                    type="date"
                    value={fechaInicioReal}
                    onChange={(e) => setFechaInicioReal(e.target.value)}
                    min={limites?.inicio}
                    max={fechaFinReal || limites?.fin}
                    className="h-8 text-xs"
                    disabled={esHito}
                  />
                  {fechaInicioReal !== hoyISO() ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 text-[0.625rem]"
                      onClick={() => setFechaInicioReal(hoyISO())}
                      disabled={esHito}
                    >
                      hoy
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="act-progreso" className="text-xs">
                  Avance físico (%)
                </Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="act-progreso"
                    type="number"
                    min={0}
                    max={100}
                    value={progreso}
                    onChange={(e) => setProgreso(e.target.value)}
                    className="h-8 w-20 text-xs"
                    disabled={terminada || esHito}
                  />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={terminada || esHito ? 100 : progreso}
                    onChange={(e) => setProgreso(e.target.value)}
                    disabled={terminada || esHito}
                    className="flex-1 accent-primary"
                    aria-label="Avance físico porcentual"
                  />
                </div>
              </div>
              <Button
                type="button"
                variant={terminada ? 'default' : 'outline'}
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  if (!terminada && !fechaFinReal) setFechaFinReal(hoyISO())
                  setTerminada(!terminada)
                }}
                aria-pressed={terminada}
                disabled={esHito}
              >
                {terminada ? 'Terminada ✓' : 'Marcar terminada'}
              </Button>
              {terminada ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="act-finreal" className="text-xs">
                    Terminada el (real)
                  </Label>
                  <Input
                    id="act-finreal"
                    type="date"
                    value={fechaFinReal}
                    onChange={(e) => setFechaFinReal(e.target.value)}
                    min={limites?.inicio}
                    max={limites?.fin}
                    className="h-8 text-xs"
                  />
                </div>
              ) : null}
            </div>
          </div>

          {/* === Financiero === */}
          <div>
            <p className="mb-1.5 text-[0.6875rem] font-medium text-muted-foreground uppercase">
              Peso financiero (CUP, opcional)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="act-costo" className="text-xs">
                  Costo planificado
                </Label>
                <Input
                  id="act-costo"
                  type="number"
                  min={0}
                  step="0.01"
                  value={costoPlan}
                  onChange={(e) => setCostoPlan(e.target.value)}
                  placeholder="120000"
                  className="h-8 text-xs"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="act-costoejec" className="text-xs">
                  Costo ejecutado
                </Label>
                <Input
                  id="act-costoejec"
                  type="number"
                  min={0}
                  step="0.01"
                  value={costoEjec}
                  onChange={(e) => setCostoEjec(e.target.value)}
                  placeholder="0"
                  className="h-8 text-xs"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="act-resp" className="text-xs">
                  Responsable
                </Label>
                <Input
                  id="act-resp"
                  value={responsable}
                  onChange={(e) => setResponsable(e.target.value)}
                  placeholder="Brigada 3 / EPROM"
                  className="h-8 text-xs"
                  maxLength={80}
                />
              </div>
            </div>
            <p className="mt-1 text-[0.625rem] leading-snug text-muted-foreground">
              El costo planificado alimenta la curva S y el físico-financiero; las certificaciones
              del objeto se cruzan automáticamente por mes.
            </p>
          </div>

          <Separator />

          {/* === Dependencias (predecesoras) === */}
          <div>
            <p className="mb-1.5 text-[0.6875rem] font-medium text-muted-foreground uppercase">
              Predecesoras (red CPM)
            </p>
            {deps.length === 0 ? (
              <p className="text-[0.6875rem] text-muted-foreground">
                Sin predecesoras: la actividad arranca en su fecha de inicio o junto al resto del
                cronograma.
              </p>
            ) : (
              <div className="mb-2 flex flex-col gap-1.5">
                {deps.map((d) => (
                  <div
                    key={d.predecesoraId}
                    className="flex flex-wrap items-center gap-1.5 rounded-md border bg-card/60 p-1.5"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs" title={nombreDe(d.predecesoraId)}>
                      {nombreDe(d.predecesoraId)}
                    </span>
                    <Select
                      value={d.tipo}
                      onValueChange={(v) => {
                        setDeps((prev) =>
                          prev.map((x) =>
                            x.predecesoraId === d.predecesoraId
                              ? { ...x, tipo: v as TipoRelacion }
                              : x,
                          ),
                        )
                      }}
                    >
                      <SelectTrigger className="h-7 w-32 text-[0.6875rem]" aria-label="Tipo de vínculo">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TIPOS_RELACION.map((t) => (
                          <SelectItem key={t.valor} value={t.valor} className="text-xs">
                            {t.etiqueta}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      value={d.lagDias}
                      onChange={(e) => {
                        const v = Math.round(Number(e.target.value)) || 0
                        setDeps((prev) =>
                          prev.map((x) =>
                            x.predecesoraId === d.predecesoraId ? { ...x, lagDias: v } : x,
                          ),
                        )
                      }}
                      className="h-7 w-16 text-[0.6875rem]"
                      aria-label="Lag en días (negativo = adelanto)"
                      title="Lag en días contables; negativo = adelanto/solape"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="size-7 p-0 text-destructive"
                      onClick={() => alternarDep(d.predecesoraId)}
                      aria-label="Quitar predecesora"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            {candidatas.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1">
                <span className="inline-flex items-center gap-1 text-[0.6875rem] text-muted-foreground">
                  <Plus className="size-3" /> Añadir predecesora:
                </span>
                {candidatas.slice(0, 8).map((c) => {
                  const ya = deps.some((d) => d.predecesoraId === c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => alternarDep(c.id)}
                      className={cn(
                        'max-w-40 truncate rounded-full border px-2 py-0.5 text-[0.625rem] transition-colors',
                        ya
                          ? 'border-primary/50 bg-primary/10 text-primary'
                          : 'border-border hover:border-primary/40 hover:bg-accent/5',
                      )}
                      title={`${c.codigo ? `${c.codigo} — ` : ''}${c.nombre}`}
                    >
                      {c.codigo ?? c.nombre}
                    </button>
                  )
                })}
                {candidatas.length > 8 ? (
                  <span className="text-[0.625rem] text-muted-foreground">
                    +{candidatas.length - 8} más…
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {error ? (
            <div className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
              <span>{error}</span>
              {/* v1.29.0: la validación chocó con el plazo — ofrecer
                  ENSANCHARLO en un clic (solo hacia afuera). */}
              {propuestaExt ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1.5 self-start text-xs text-primary"
                  onClick={() => {
                    setExtender(true)
                    setError(null)
                  }}
                >
                  <UnfoldVertical className="size-3.5" aria-hidden />
                  Extender el plazo del objeto a {propuestaExt.rangoPropuesto}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onCerrar} disabled={ocupado}>
            Cancelar
          </Button>
          <Button size="sm" onClick={guardar} disabled={ocupado}>
            {ocupado ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            {esNueva ? 'Crear actividad' : 'Guardar cambios'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
