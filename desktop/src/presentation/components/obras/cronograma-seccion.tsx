'use client'

// ===================================================================
// COMPONENTE: Cronograma de ejecución (v1.19.0)
// ===================================================================
// Dos secciones que comparten la misma gramática visual:
//
//   1. CronogramaObjetoSeccion (interactiva) — en el DETALLE DE cada
//      OBJETO de obra: registrar fecha de inicio y terminación
//      (plazo), marcador de terminado con fecha real y estado
//      calculado en vivo (domain/cronograma.ts, sujeto 'objeto').
//
//   2. CronogramaObraSeccion (solo lectura) — en el DETALLE DE LA
//      OBRA: el cronograma se CONSOLIDA automáticamente desde las
//      fechas registradas en los objetos hijos: inicio = la fecha
//      más antigua, terminación = la más lejana, terminada cuando
//      todos los objetos lo están. No se edita aquí: se edita en
//      cada objeto.
//
// Escrito solo con componentes disponibles en web Y desktop
// (Card, Button, Input, Label, Dialog, AlertDialog, GlowBadge) para
// mantener ambos src sincronizados.
// ===================================================================

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  CalendarRange,
  Calendar,
  Pencil,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Flag,
  Layers,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { GlowBadge } from '@/presentation/components/ui-futurista'
import {
  calcularEstadoCronograma,
  progresoCronograma,
  etiquetaCompacta,
  hoyISO,
  isoSoloFecha,
  type DatosCronograma,
  type InfoCronograma,
} from '@/domain/cronograma'
import { formatFechaUTC } from '@/lib/format'
import { useActualizarCronogramaObjeto } from '@/presentation/viewmodels/objetos.viewmodel'
import type { CronogramaObraItem } from '@/presentation/viewmodels/obras.viewmodel'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// ===================================================================
// Pieza compartida: línea de tiempo inicio → terminación
// ===================================================================

interface LineaTiempoProps {
  fechaInicio: string | null
  fechaFin: string | null
  progreso: number | null
  info: InfoCronograma
  terminada: boolean
}

function LineaTiempo({ fechaInicio, fechaFin, progreso, info, terminada }: LineaTiempoProps) {
  // Color de la barra según el estado del cronograma.
  const colorBarra =
    info.estado === 'atrasada'
      ? 'bg-destructive'
      : terminada
        ? info.estado === 'terminada-atraso'
          ? 'bg-yellow-500'
          : 'bg-accent'
        : 'bg-primary'

  return (
    <>
      <div className="flex items-center gap-3">
        <div className="text-right w-[86px] sm:w-[100px] flex-shrink-0">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Inicio
          </p>
          <p className="text-xs font-semibold tabular-nums">
            {formatFechaUTC(fechaInicio)}
          </p>
        </div>

        <div className="relative flex-1 h-2.5 py-1.5">
          {/* Riel */}
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-muted" />
          {/* Avance */}
          <div
            className={cn('absolute left-0 top-1/2 -translate-y-1/2 h-2 rounded-full transition-all duration-500', colorBarra)}
            style={{ width: `${Math.round((progreso ?? 0) * 100)}%` }}
          />
          {/* Punto de inicio */}
          <div className="absolute left-0 top-1/2 -translate-y-1/2 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-primary bg-background" />
          {/* Punto del plazo (terminación planificada) */}
          <div
            className={cn(
              'absolute right-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5 translate-x-1/2 rounded-full border-2 bg-background',
              info.estado === 'atrasada' ? 'border-destructive' : 'border-primary',
            )}
          />
          {/* Marcador de HOY (solo si no está terminada) */}
          {!terminada && info.estado === 'en-termino' && (
            <div
              className="absolute top-1/2 -translate-y-1/2 h-4 w-[3px] -translate-x-1/2 rounded-full bg-blue-500"
              style={{ left: `${Math.round((progreso ?? 0) * 100)}%` }}
              title="Hoy"
            />
          )}
        </div>

        <div className="w-[86px] sm:w-[100px] flex-shrink-0">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Terminación
          </p>
          <p className="text-xs font-semibold tabular-nums">
            {formatFechaUTC(fechaFin)}
          </p>
        </div>
      </div>

      {/* Porcentaje del plazo transcurrido */}
      {progreso !== null && (
        <p className="text-xs text-muted-foreground -mt-1">
          {terminada
            ? `Cronograma cerrado: ${Math.round(progreso * 100)}% del plazo consumido al terminarse.`
            : `${Math.round(progreso * 100)}% del plazo transcurrido a hoy.`}
        </p>
      )}
    </>
  )
}

// ===================================================================
// Pieza compartida: frase de estado con icono según resultado
// ===================================================================

function FraseEstado({ info, terminada }: { info: InfoCronograma; terminada: boolean }) {
  return (
    <div className="rounded-lg border px-4 py-3 text-sm" aria-live="polite">
      {terminada ? (
        <p className="flex items-start gap-2">
          <CheckCircle2
            className={cn(
              'h-4 w-4 mt-0.5 flex-shrink-0',
              info.estado === 'terminada-atraso' ? 'text-yellow-500' : 'text-accent',
            )}
          />
          <span>{info.descripcion}</span>
        </p>
      ) : info.estado === 'atrasada' ? (
        <p className="flex items-start gap-2">
          <Flag className="h-4 w-4 mt-0.5 flex-shrink-0 text-destructive" />
          <span className="text-destructive">{info.descripcion}</span>
        </p>
      ) : (
        <p className="flex items-start gap-2">
          <CalendarRange className="h-4 w-4 mt-0.5 flex-shrink-0 text-primary" />
          <span>{info.descripcion}</span>
        </p>
      )}
    </div>
  )
}

// ===================================================================
// 1) CRONOGRAMA DEL OBJETO DE OBRA (interactivo)
// ===================================================================

export interface CronogramaObjetoSeccionProps {
  objeto: {
    id: string
    nombre: string
    obraId: string
    fechaInicio: string | null
    fechaFin: string | null
    terminada: boolean
    fechaFinReal: string | null
  }
}

export function CronogramaObjetoSeccion({ objeto }: CronogramaObjetoSeccionProps) {
  const actualizar = useActualizarCronogramaObjeto(objeto.obraId)

  const [dialogoEditar, setDialogoEditar] = useState(false)
  const [dialogoTerminar, setDialogoTerminar] = useState(false)
  const [dialogoReabrir, setDialogoReabrir] = useState(false)

  // Sujeto 'objeto': textos y badges en masculino ("atrasado").
  const info = calcularEstadoCronograma(objeto, undefined, 'objeto')
  const progreso = progresoCronograma(objeto)
  const tienePlazo = Boolean(objeto.fechaInicio && objeto.fechaFin)

  /** Guardar el plazo (inicio + terminación). */
  const guardarPlazo = async (fechaInicio: string | null, fechaFin: string | null) => {
    try {
      await actualizar.mutateAsync({
        id: objeto.id,
        fechaInicio,
        fechaFin,
      })
      toast.success('Cronograma del objeto actualizado', {
        description: fechaFin
          ? `Plazo de ejecución: ${formatFechaUTC(fechaInicio)} → ${formatFechaUTC(fechaFin)}`
          : 'Plazo retirado. El objeto queda sin cronograma.',
      })
      setDialogoEditar(false)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Error al actualizar el cronograma',
      )
    }
  }

  /** Marcar el objeto como terminado en la fecha real indicada. */
  const marcarTerminado = async (fechaFinReal: string) => {
    try {
      await actualizar.mutateAsync({
        id: objeto.id,
        terminada: true,
        fechaFinReal,
      })
      // Calcular el resultado que verá el usuario para el toast.
      const previa: DatosCronograma = { ...objeto, terminada: true, fechaFinReal }
      const resultado = calcularEstadoCronograma(previa, undefined, 'objeto')
      toast.success(`Objeto marcado como terminado el ${formatFechaUTC(fechaFinReal)}`, {
        description: resultado.descripcion,
      })
      setDialogoTerminar(false)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Error al marcar el objeto como terminado',
      )
    }
  }

  /** Reabrir el objeto (quitar la marca de terminado). */
  const reabrirObjeto = async () => {
    try {
      await actualizar.mutateAsync({
        id: objeto.id,
        terminada: false,
      })
      toast.success('Objeto reabierto', {
        description:
          'Se quitó la marca de terminado. El cronograma vuelve a evaluarse con el plazo vigente.',
      })
      setDialogoReabrir(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al reabrir el objeto')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.12 }}
    >
      <Card className="bg-card/50">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarRange className="h-5 w-5 text-primary" />
                Cronograma de ejecución
              </CardTitle>
              <CardDescription>
                Plazo del objeto y control de su cumplimiento.
              </CardDescription>
            </div>
            <GlowBadge variant={info.variante} className="self-start sm:self-auto">
              {etiquetaCompacta(info)}
            </GlowBadge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {tienePlazo ? (
            <LineaTiempo
              fechaInicio={objeto.fechaInicio}
              fechaFin={objeto.fechaFin}
              progreso={progreso}
              info={info}
              terminada={objeto.terminada}
            />
          ) : (
            /* === Sin plazo registrado === */
            <div className="flex items-center gap-3 rounded-lg border border-dashed border-border px-4 py-3">
              <CalendarRange className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <p className="text-sm text-muted-foreground">
                Este objeto no tiene cronograma registrado. Defina la fecha de inicio y la
                fecha de terminación para seguir su cumplimiento.
              </p>
            </div>
          )}

          {/* === Estado del cronograma (frase completa) === */}
          <FraseEstado info={info} terminada={objeto.terminada} />

          {/* === Acciones === */}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setDialogoEditar(true)}>
              <Pencil className="mr-2 h-3.5 w-3.5" />
              {tienePlazo ? 'Editar plazo' : 'Registrar cronograma'}
            </Button>

            {objeto.terminada ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDialogoReabrir(true)}
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5" />
                Reabrir objeto
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="text-accent border-accent/40 hover:bg-accent/10"
                onClick={() => setDialogoTerminar(true)}
              >
                <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
                Marcar como terminado
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* === Diálogo: editar plazo del cronograma === */}
      <DialogoEditarPlazo
        open={dialogoEditar}
        onOpenChange={setDialogoEditar}
        cargando={actualizar.isPending}
        fechaInicial={isoSoloFecha(objeto.fechaInicio)}
        finInicial={isoSoloFecha(objeto.fechaFin)}
        onGuardar={guardarPlazo}
      />

      {/* === Diálogo: marcar como terminado === */}
      <DialogoTerminarObjeto
        open={dialogoTerminar}
        onOpenChange={setDialogoTerminar}
        cargando={actualizar.isPending}
        fechaFin={isoSoloFecha(objeto.fechaFin)}
        onConfirmar={marcarTerminado}
      />

      {/* === Confirmación: reabrir objeto === */}
      <AlertDialog open={dialogoReabrir} onOpenChange={setDialogoReabrir}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Reabrir el objeto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se quitará la marca de <strong>terminado</strong> y se borrará la fecha real
              de terminación registrada ({formatFechaUTC(objeto.fechaFinReal)}). El
              cronograma volverá a evaluarse contra el plazo vigente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault() // Mantener el diálogo abierto durante la mutación.
                reabrirObjeto()
              }}
            >
              {actualizar.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Reabrir objeto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  )
}

// ===================================================================
// 2) CRONOGRAMA DE LA OBRA (consolidado, solo lectura)
// ===================================================================

export interface CronogramaObraSeccionProps {
  /** Consolidado calculado en el servidor desde los objetos de la obra. */
  cronograma: CronogramaObraItem
}

export function CronogramaObraSeccion({ cronograma }: CronogramaObraSeccionProps) {
  // Sujeto 'obra' (default): textos y badges en femenino ("atrasada").
  const info = calcularEstadoCronograma(cronograma)
  const progreso = progresoCronograma(cronograma)
  const tienePlazo = Boolean(cronograma.fechaInicio && cronograma.fechaFin)
  const total = cronograma.totalObjetos
  const terminados = cronograma.objetosTerminados
  const conPlazo = cronograma.objetosConPlazo

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.12 }}
    >
      <Card className="bg-card/50">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarRange className="h-5 w-5 text-primary" />
                Cronograma de la obra
              </CardTitle>
              <CardDescription>
                Consolidado a partir de las fechas registradas en sus objetos de obra.
              </CardDescription>
            </div>
            <GlowBadge variant={info.variante} className="self-start sm:self-auto">
              {etiquetaCompacta(info)}
            </GlowBadge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {tienePlazo ? (
            <LineaTiempo
              fechaInicio={cronograma.fechaInicio}
              fechaFin={cronograma.fechaFin}
              progreso={progreso}
              info={info}
              terminada={cronograma.terminada}
            />
          ) : (
            /* === Sin fechas registradas en los objetos === */
            <div className="flex items-center gap-3 rounded-lg border border-dashed border-border px-4 py-3">
              <CalendarRange className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <p className="text-sm text-muted-foreground">
                {total === 0
                  ? 'Esta obra aún no tiene objetos de obra. El cronograma se construirá con las fechas que registre en cada objeto.'
                  : 'Ningún objeto de esta obra tiene fechas de cronograma registradas. Registre el plazo de ejecución en el detalle de cada objeto de obra.'}
              </p>
            </div>
          )}

          {/* === Estado del cronograma (frase completa) === */}
          <FraseEstado info={info} terminada={cronograma.terminada} />

          {/* === Resumen por objetos (fuente del consolidado) === */}
          {total > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                {total} objeto{total === 1 ? '' : 's'} en el ejercicio
              </span>
              <span className="text-border">·</span>
              <span>
                <span className="font-semibold tabular-nums text-foreground">
                  {terminados}
                </span>{' '}
                de {total} terminado{terminados === 1 ? '' : 's'}
              </span>
              <span className="text-border">·</span>
              <span>
                <span className="font-semibold tabular-nums text-foreground">
                  {conPlazo}
                </span>{' '}
                con plazo registrado
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ===================================================================
// Subcomponente: diálogo para editar el plazo (inicio + terminación)
// ===================================================================

interface DialogoEditarPlazoProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cargando: boolean
  fechaInicial: string
  finInicial: string
  onGuardar: (fechaInicio: string | null, fechaFin: string | null) => Promise<void>
}

function DialogoEditarPlazo({
  open,
  onOpenChange,
  cargando,
  fechaInicial,
  finInicial,
  onGuardar,
}: DialogoEditarPlazoProps) {
  const [inicio, setInicio] = useState(fechaInicial)
  const [fin, setFin] = useState(finInicial)
  const [error, setError] = useState<string | null>(null)

  // Reiniciar al abrir con los valores actuales del objeto.
  // (patron "ajustar durante el render", sin efecto)
  const [abierta, setAbierta] = useState(false)
  if (open && !abierta) {
    setAbierta(true)
    setInicio(fechaInicial)
    setFin(finInicial)
    setError(null)
  }
  if (!open && abierta) setAbierta(false)

  const validar = (): string | null => {
    if (inicio && fin && fin < inicio) {
      return 'La fecha de terminación no puede ser anterior a la fecha de inicio.'
    }
    return null
  }

  const guardar = async () => {
    const err = validar()
    if (err) {
      setError(err)
      return
    }
    await onGuardar(inicio || null, fin || null)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cronograma de ejecución</DialogTitle>
          <DialogDescription>
            Registre la fecha de inicio y la fecha de terminación (plazo) del objeto de
            obra. La obra consolida automáticamente estas fechas. Puede dejar un campo
            vacío si aún no se conoce.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="crono-inicio">Fecha de inicio</Label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                id="crono-inicio"
                type="date"
                value={inicio}
                onChange={(e) => {
                  setInicio(e.target.value)
                  setError(null)
                }}
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="crono-fin">Fecha de terminación</Label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                id="crono-fin"
                type="date"
                value={fin}
                onChange={(e) => {
                  setFin(e.target.value)
                  setError(null)
                }}
                className="pl-9"
              />
            </div>
          </div>
        </div>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
            Cancelar
          </Button>
          <Button onClick={guardar} disabled={cargando}>
            {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar plazo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ===================================================================
// Subcomponente: diálogo para marcar el objeto como terminado
// ===================================================================

interface DialogoTerminarObjetoProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cargando: boolean
  fechaFin: string // plazo ISO YYYY-MM-DD (vacío si no hay)
  onConfirmar: (fechaFinReal: string) => Promise<void>
}

function DialogoTerminarObjeto({
  open,
  onOpenChange,
  cargando,
  fechaFin,
  onConfirmar,
}: DialogoTerminarObjetoProps) {
  const [fechaReal, setFechaReal] = useState(hoyISO())
  const [error, setError] = useState<string | null>(null)

  const [abierta, setAbierta] = useState(false)
  if (open && !abierta) {
    setAbierta(true)
    setFechaReal(hoyISO())
    setError(null)
  }
  if (!open && abierta) setAbierta(false)

  // Vista previa del resultado según la fecha que va registrando.
  const preview = fechaFin && fechaReal
    ? fechaReal < fechaFin
      ? 'El objeto quedará registrado como CUMPLIÓ el cronograma (terminó antes del plazo).'
      : fechaReal === fechaFin
        ? 'El objeto quedará registrado como CUMPLIÓ el cronograma (terminó en su fecha).'
        : `El objeto quedará registrado como TERMINADO CON ATRASO de ${contarDias(fechaFin, fechaReal)} días.`
    : null

  const confirmar = async () => {
    if (!fechaReal) {
      setError('Indique la fecha real de terminación.')
      return
    }
    await onConfirmar(fechaReal)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-accent" />
            Marcar objeto como terminado
          </DialogTitle>
          <DialogDescription>
            El cronograma del objeto culminará en la fecha que registre como
            terminación. Se comparará contra el plazo para determinar el cumplimiento.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="crono-real">Fecha real de terminación</Label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              id="crono-real"
              type="date"
              value={fechaReal}
              onChange={(e) => {
                setFechaReal(e.target.value)
                setError(null)
              }}
              className="pl-9"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Por defecto se registra la fecha de hoy.
          </p>
        </div>

        {preview && (
          <p className="text-sm rounded-lg bg-muted/50 px-3 py-2" aria-live="polite">
            {preview}
          </p>
        )}

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
            Cancelar
          </Button>
          <Button onClick={confirmar} disabled={cargando}>
            {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Marcar como terminado
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Días de calendario entre dos fechas "YYYY-MM-DD" (b - a). */
function contarDias(a: string, b: string): number {
  const fa = new Date(`${a}T00:00:00.000Z`).getTime()
  const fb = new Date(`${b}T00:00:00.000Z`).getTime()
  return Math.round((fb - fa) / 86_400_000)
}
