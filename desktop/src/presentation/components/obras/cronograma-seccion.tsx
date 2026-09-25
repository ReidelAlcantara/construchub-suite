'use client'

// ===================================================================
// COMPONENTE: Cronograma de ejecución de la obra (v1.19.0)
// ===================================================================
// Sección del detalle de obra para gestionar el cronograma:
//   - Registrar fecha de INICIO y fecha de TERMINACIÓN (plazo).
//   - Marcador de obra TERMINADA con su fecha real de terminación.
//   - Estado calculado en vivo (domain/cronograma.ts):
//       · terminada en la fecha de terminación -> cumplió el cronograma
//       · terminada luego del plazo            -> X días de atraso
//       · sin terminar y plazo vencido         -> atrasada por X días
//       · sin terminar y plazo vigente         -> en término, X días restantes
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
} from '@/domain/cronograma'
import { formatFechaUTC } from '@/lib/format'
import { useActualizarCronograma } from '@/presentation/viewmodels/obras.viewmodel'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

export interface CronogramaSeccionProps {
  obra: {
    id: string
    nombre: string
    fechaInicio: string | null
    fechaFin: string | null
    terminada: boolean
    fechaFinReal: string | null
  }
  /** Intenta adquirir bloqueo antes de editar. Devuelve true si se puede editar. */
  onIntentarEditar?: (obraNombre: string) => Promise<boolean>
}

/** Datos del cronograma tal como los consume la lógica del dominio. */
function datosCronograma(obra: CronogramaSeccionProps['obra']) {
  return {
    fechaInicio: obra.fechaInicio,
    fechaFin: obra.fechaFin,
    terminada: obra.terminada,
    fechaFinReal: obra.fechaFinReal,
  }
}

export function CronogramaSeccion({ obra, onIntentarEditar }: CronogramaSeccionProps) {
  const actualizar = useActualizarCronograma()

  const [dialogoEditar, setDialogoEditar] = useState(false)
  const [dialogoTerminar, setDialogoTerminar] = useState(false)
  const [dialogoReabrir, setDialogoReabrir] = useState(false)

  const info = calcularEstadoCronograma(datosCronograma(obra))
  const progreso = progresoCronograma(datosCronograma(obra))
  const tienePlazo = Boolean(obra.fechaInicio && obra.fechaFin)

  // Color de la barra según el estado del cronograma.
  const colorBarra =
    info.estado === 'atrasada'
      ? 'bg-destructive'
      : obra.terminada
        ? info.estado === 'terminada-atraso'
          ? 'bg-yellow-500'
          : 'bg-accent'
        : 'bg-primary'

  // Pedir bloqueo (como el resto de acciones de edición de la obra).
  const intentarEditar = async (): Promise<boolean> => {
    if (!onIntentarEditar) return true
    return onIntentarEditar(obra.nombre)
  }

  /** Guardar el plazo (inicio + terminación). */
  const guardarPlazo = async (fechaInicio: string | null, fechaFin: string | null) => {
    try {
      await actualizar.mutateAsync({
        id: obra.id,
        fechaInicio,
        fechaFin,
      })
      toast.success('Cronograma actualizado', {
        description: fechaFin
          ? `Plazo de ejecución: ${formatFechaUTC(fechaInicio)} → ${formatFechaUTC(fechaFin)}`
          : 'Plazo retirado. La obra queda sin cronograma.',
      })
      setDialogoEditar(false)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Error al actualizar el cronograma',
      )
    }
  }

  /** Marcar la obra como terminada en la fecha real indicada. */
  const marcarTerminada = async (fechaFinReal: string) => {
    try {
      await actualizar.mutateAsync({
        id: obra.id,
        terminada: true,
        fechaFinReal,
      })
      // Calcular el resultado que verá el usuario para el toast.
      const previa = { ...datosCronograma(obra), terminada: true, fechaFinReal }
      const resultado = calcularEstadoCronograma(previa)
      toast.success(`Obra marcada como terminada el ${formatFechaUTC(fechaFinReal)}`, {
        description: resultado.descripcion,
      })
      setDialogoTerminar(false)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Error al marcar la obra como terminada',
      )
    }
  }

  /** Reabrir la obra (quitar la marca de terminada). */
  const reabrirObra = async () => {
    try {
      await actualizar.mutateAsync({
        id: obra.id,
        terminada: false,
      })
      toast.success('Obra reabierta', {
        description:
          'Se quitó la marca de terminada. El cronograma vuelve a evaluarse con el plazo vigente.',
      })
      setDialogoReabrir(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al reabrir la obra')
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
                Plazo de la obra y control de su cumplimiento.
              </CardDescription>
            </div>
            <GlowBadge variant={info.variante} className="self-start sm:self-auto">
              {etiquetaCompacta(info)}
            </GlowBadge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {tienePlazo ? (
            <>
              {/* === Línea de tiempo: inicio → plazo === */}
              <div className="flex items-center gap-3">
                <div className="text-right w-[86px] sm:w-[100px] flex-shrink-0">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Inicio
                  </p>
                  <p className="text-xs font-semibold tabular-nums">
                    {formatFechaUTC(obra.fechaInicio)}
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
                  {!obra.terminada && info.estado === 'en-termino' && (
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
                    {formatFechaUTC(obra.fechaFin)}
                  </p>
                </div>
              </div>

              {/* Porcentaje del plazo transcurrido */}
              {progreso !== null && (
                <p className="text-xs text-muted-foreground -mt-1">
                  {obra.terminada
                    ? `Cronograma cerrado: ${Math.round(progreso * 100)}% del plazo consumido al terminarse.`
                    : `${Math.round(progreso * 100)}% del plazo transcurrido a hoy.`}
                </p>
              )}
            </>
          ) : (
            /* === Sin plazo registrado === */
            <div className="flex items-center gap-3 rounded-lg border border-dashed border-border px-4 py-3">
              <CalendarRange className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <p className="text-sm text-muted-foreground">
                Esta obra no tiene cronograma registrado. Defina la fecha de inicio y la
                fecha de terminación para seguir su cumplimiento.
              </p>
            </div>
          )}

          {/* === Estado del cronograma (frase completa) === */}
          <div
            className="rounded-lg border px-4 py-3 text-sm"
            aria-live="polite"
          >
            {obra.terminada ? (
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

          {/* === Acciones === */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                if (await intentarEditar()) setDialogoEditar(true)
              }}
            >
              <Pencil className="mr-2 h-3.5 w-3.5" />
              {tienePlazo ? 'Editar plazo' : 'Registrar cronograma'}
            </Button>

            {obra.terminada ? (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  if (await intentarEditar()) setDialogoReabrir(true)
                }}
              >
                <RotateCcw className="mr-2 h-3.5 w-3.5" />
                Reabrir obra
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="text-accent border-accent/40 hover:bg-accent/10"
                onClick={async () => {
                  if (await intentarEditar()) setDialogoTerminar(true)
                }}
              >
                <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
                Marcar como terminada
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
        fechaInicial={isoSoloFecha(obra.fechaInicio)}
        finInicial={isoSoloFecha(obra.fechaFin)}
        onGuardar={guardarPlazo}
      />

      {/* === Diálogo: marcar como terminada === */}
      <DialogoTerminarObra
        open={dialogoTerminar}
        onOpenChange={setDialogoTerminar}
        cargando={actualizar.isPending}
        fechaFin={isoSoloFecha(obra.fechaFin)}
        onConfirmar={marcarTerminada}
      />

      {/* === Confirmación: reabrir obra === */}
      <AlertDialog
        open={dialogoReabrir}
        onOpenChange={setDialogoReabrir}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Reabrir la obra?</AlertDialogTitle>
            <AlertDialogDescription>
              Se quitará la marca de <strong>terminada</strong> y se borrará la fecha real
              de terminación registrada ({formatFechaUTC(obra.fechaFinReal)}). El
              cronograma volverá a evaluarse contra el plazo vigente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault() // Mantener el diálogo abierto durante la mutación.
                reabrirObra()
              }}
            >
              {actualizar.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Reabrir obra
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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

  // Reiniciar al abrir con los valores actuales de la obra.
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
            Registre la fecha de inicio y la fecha de terminación (plazo) de la obra.
            Puede dejar un campo vacío si aún no se conoce.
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
// Subcomponente: diálogo para marcar la obra como terminada
// ===================================================================

interface DialogoTerminarObraProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cargando: boolean
  fechaFin: string // plazo ISO YYYY-MM-DD (vacío si no hay)
  onConfirmar: (fechaFinReal: string) => Promise<void>
}

function DialogoTerminarObra({
  open,
  onOpenChange,
  cargando,
  fechaFin,
  onConfirmar,
}: DialogoTerminarObraProps) {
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
      ? 'La obra quedará registrada como CUMPLIÓ el cronograma (terminó antes del plazo).'
      : fechaReal === fechaFin
        ? 'La obra quedará registrada como CUMPLIÓ el cronograma (terminó en su fecha).'
        : `La obra quedará registrada como TERMINADA CON ATRASO de ${contarDias(fechaFin, fechaReal)} días.`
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
            Marcar obra como terminada
          </DialogTitle>
          <DialogDescription>
            El cronograma de la obra culminará en la fecha que registre como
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
            Marcar como terminada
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
