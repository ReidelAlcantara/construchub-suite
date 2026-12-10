// ===================================================================
// COMPONENTE: Habitaciones Fuera de Orden (nivel de obra, v1.42.0)
// ===================================================================
// Sección del detalle de una obra que registra las habitaciones fuera
// de orden del inmueble:
//   - Identificación de la habitación (o grupo/bloque) y cantidad
//   - Motivo / nota breve de por qué está fuera de orden
//   - Responsabilidad: CADENA HOTELERA (opera el inmueble) o
//     ENTIDAD INVERSIONISTA (dueña del inmueble)
//   - Fecha desde la que está fuera de orden y fecha de recupero
//
// Función fácil de editar y actualizar: el mismo diálogo sirve para
// registrar y editar; hay acciones rápidas para marcar RECUPERADA
// (volvió a servicio) y reabrir; el borrado es suave (auditoría).
//
// Resumen en cabecera: X de N habitaciones fuera de orden ·
// disponibles · % de disponibilidad + desglose por responsabilidad.
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BedDouble,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Hotel,
  Building2,
  CalendarClock,
  Undo2,
  CheckCircle2,
  ChevronDown,
  AlertTriangle,
  History,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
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
import {
  CampoFormulario,
  DialogoFormulario,
  PieFormulario,
} from '@/presentation/components/compartidos/formulario'
import { useErroresFormulario } from '@/presentation/components/compartidos/use-errores'
import { EstadoVacio } from '@/presentation/components/compartidos/estado-vacio'
import {
  useHabitacionesFueraOrden,
  useCrearHabitacionFueraOrden,
  useEditarHabitacionFueraOrden,
  useRecuperarHabitacion,
  useReabrirHabitacion,
  useEliminarHabitacion,
  type HabitacionFueraOrdenItem,
} from '@/presentation/viewmodels/habitaciones-fuera-orden.viewmodel'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatFechaUTC, fechaHoyLocal } from '@/lib/format'
import type { ResponsabilidadHabitacion } from '@/domain/types'

interface HabitacionesSeccionProps {
  obraId: string
  /** Total de habitaciones del inmueble (formulario de la obra). */
  habitacionesTotales: number
}

export function HabitacionesFueraOrdenSeccion({
  obraId,
  habitacionesTotales,
}: HabitacionesSeccionProps) {
  const { data: habitaciones = [], isLoading } = useHabitacionesFueraOrden(obraId)
  const { offline } = usePuedeEscribir()

  const [modalNueva, setModalNueva] = useState(false)
  const [editarTarget, setEditarTarget] = useState<HabitacionFueraOrdenItem | null>(null)
  const [eliminarTarget, setEliminarTarget] = useState<HabitacionFueraOrdenItem | null>(null)
  const [mostrarRecuperadas, setMostrarRecuperadas] = useState(false)

  const crear = useCrearHabitacionFueraOrden(obraId)
  const editar = useEditarHabitacionFueraOrden(obraId)
  const recuperar = useRecuperarHabitacion(obraId)
  const reabrir = useReabrirHabitacion(obraId)
  const eliminar = useEliminarHabitacion(obraId)

  // === Estadísticas del resumen ===
  const activas = habitaciones.filter((h) => !h.recuperadaEn)
  const recuperadas = habitaciones.filter((h) => h.recuperadaEn)
  const totalFueraOrden = activas.reduce((sum, h) => sum + h.cantidad, 0)
  const fueraCadena = activas
    .filter((h) => h.responsable === 'CADENA_HOTELERA')
    .reduce((sum, h) => sum + h.cantidad, 0)
  const fueraInversionista = activas
    .filter((h) => h.responsable === 'ENTIDAD_INVERSIONISTA')
    .reduce((sum, h) => sum + h.cantidad, 0)
  const disponibles = Math.max(habitacionesTotales - totalFueraOrden, 0)
  const pctDisponibles =
    habitacionesTotales > 0
      ? Math.round((disponibles / habitacionesTotales) * 100)
      : 100
  const pctFueraOrden = habitacionesTotales > 0
    ? Math.min(Math.round((totalFueraOrden / habitacionesTotales) * 100), 100)
    : 0

  const visibleList = mostrarRecuperadas
    ? [...activas, ...recuperadas]
    : activas

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BedDouble className="h-5 w-5 text-primary" />
                Habitaciones fuera de orden
                {totalFueraOrden > 0 && (
                  <Badge variant="destructive" className="ml-1">
                    {totalFueraOrden}
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                Registro a nivel de obra con el motivo y la responsabilidad
                (cadena hotelera o entidad inversionista dueña del inmueble).
              </CardDescription>
            </div>
            <Button
              size="sm"
              onClick={() => setModalNueva(true)}
              title={offline ? 'Se guardará cuando recuperes conexión' : undefined}
              className="bg-gradient-to-r from-primary to-accent text-primary-foreground"
            >
              <Plus className="mr-1 h-4 w-4" />
              Registrar{offline ? ' (offline)' : ''}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* === Resumen: disponibilidad del inmueble === */}
          {habitacionesTotales > 0 && (
            <div className="rounded-xl border border-border bg-card/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p className="text-sm font-medium flex items-center gap-2">
                  <Hotel className="h-4 w-4 text-primary" />
                  {totalFueraOrden} de {habitacionesTotales} habitaciones fuera de orden
                </p>
                <p className="text-sm text-muted-foreground">
                  <strong className={cn(
                    'font-display',
                    pctFueraOrden > 20 ? 'text-destructive' : 'text-foreground',
                  )}>
                    {disponibles}
                  </strong>{' '}
                  disponibles · {pctDisponibles}% de disponibilidad
                </p>
              </div>
              <Progress value={pctFueraOrden} className="h-2" />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs">
                <span className="flex items-center gap-1.5">
                  <Hotel className="h-3.5 w-3.5 text-orange-500" />
                  Cadena hotelera:{' '}
                  <strong className="font-display">{fueraCadena}</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-cyan-500" />
                  Entidad inversionista:{' '}
                  <strong className="font-display">{fueraInversionista}</strong>
                </span>
              </div>
            </div>
          )}

          {/* === Lista de registros === */}
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : visibleList.length === 0 ? (
            <EstadoVacio
              icono={BedDouble}
              titulo={
                habitaciones.length === 0
                  ? 'No hay habitaciones fuera de orden'
                  : 'Todas las habitaciones registradas están recuperadas'
              }
              descripcion={
                habitaciones.length === 0
                  ? 'Registre una habitación fuera de orden con su motivo y responsabilidad usando el botón Registrar.'
                  : 'Las habitaciones que estuvieron fuera de orden ya volvieron a servicio. Se conservan más abajo como historial.'
              }
            />
          ) : (
            <div className="space-y-2">
              <AnimatePresence initial={false}>
                {visibleList.map((h) => (
                  <HabitacionRow
                    key={h.id}
                    habitacion={h}
                    onEditar={() => setEditarTarget(h)}
                    onEliminar={() => setEliminarTarget(h)}
                    onRecuperar={async () => {
                      try {
                        await recuperar.mutateAsync(h.id)
                        toast.success(`Habitación ${h.habitacion} recuperada`)
                      } catch (error) {
                        toast.error(
                          error instanceof Error ? error.message : 'Error',
                        )
                      }
                    }}
                    onReabrir={async () => {
                      try {
                        await reabrir.mutateAsync(h.id)
                        toast.info(`Habitación ${h.habitacion} fuera de orden de nuevo`)
                      } catch (error) {
                        toast.error(
                          error instanceof Error ? error.message : 'Error',
                        )
                      }
                    }}
                    ocupado={
                      recuperar.isPending || reabrir.isPending || editar.isPending
                    }
                  />
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* === Historial de recuperadas (plegable) === */}
          {recuperadas.length > 0 && (
            <button
              onClick={() => setMostrarRecuperadas((v) => !v)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors"
            >
              <History className="h-3.5 w-3.5" />
              {mostrarRecuperadas
                ? 'Ocultar historial de recuperadas'
                : `Ver historial (${recuperadas.length} recuperada${recuperadas.length !== 1 ? 's' : ''})`}
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform',
                  mostrarRecuperadas && 'rotate-180',
                )}
              />
            </button>
          )}
        </CardContent>
      </Card>

      {/* === Diálogo: registrar / editar (mismo formulario) === */}
      {(modalNueva || editarTarget) && (
        <HabitacionFormDialog
          key={editarTarget?.id ?? 'nueva'}
          habitacionInicial={editarTarget}
          cargando={crear.isPending || editar.isPending}
          onOpenChange={(open) => {
            if (!open) {
              setModalNueva(false)
              setEditarTarget(null)
            }
          }}
          onGuardar={async (input) => {
            if (editarTarget) {
              try {
                await editar.mutateAsync({ id: editarTarget.id, ...input })
                toast.success('Habitación actualizada')
                setEditarTarget(null)
              } catch (error) {
                toast.error(
                  error instanceof Error ? error.message : 'Error al actualizar',
                )
              }
              return
            }
            try {
              await crear.mutateAsync(input)
              toast.success('Habitación registrada fuera de orden')
              setModalNueva(false)
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : 'Error al registrar',
              )
            }
          }}
        />
      )}

      {/* === Confirmar eliminación === */}
      <AlertDialog
        open={!!eliminarTarget}
        onOpenChange={(open) => !open && setEliminarTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar el registro de la habitación?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará el registro de <strong>{eliminarTarget?.habitacion}</strong>
              {eliminarTarget && !eliminarTarget.recuperadaEn && ' (sigue fuera de orden)'}
              . Esta acción es irreversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!eliminarTarget) return
                try {
                  await eliminar.mutateAsync(eliminarTarget.id)
                  toast.success('Registro eliminado')
                  setEliminarTarget(null)
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : 'Error')
                }
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.section>
  )
}

// ===================================================================
// Fila de una habitación fuera de orden
// ===================================================================

function HabitacionRow({
  habitacion,
  onEditar,
  onEliminar,
  onRecuperar,
  onReabrir,
  ocupado,
}: {
  habitacion: HabitacionFueraOrdenItem
  onEditar: () => void
  onEliminar: () => void
  onRecuperar: () => Promise<void>
  onReabrir: () => Promise<void>
  ocupado: boolean
}) {
  const esCadena = habitacion.responsable === 'CADENA_HOTELERA'
  const recuperada = !!habitacion.recuperadaEn

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: recuperada ? 0.65 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className={cn(
        'group rounded-xl border bg-card/40 p-3 transition-colors',
        recuperada
          ? 'border-border/60 border-dashed'
          : 'border-border hover:border-primary/40',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-sm font-semibold">
              {habitacion.habitacion}
            </p>
            {habitacion.cantidad > 1 && (
              <Badge variant="outline" className="text-[10px] font-mono">
                ×{habitacion.cantidad}
              </Badge>
            )}
            {/* Responsabilidad */}
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                esCadena
                  ? 'bg-orange-500/10 text-orange-500'
                  : 'bg-cyan-500/10 text-cyan-500',
              )}
              title={
                esCadena
                  ? 'Responsabilidad de la cadena hotelera (opera el inmueble)'
                  : 'Responsabilidad de la entidad inversionista (dueña del inmueble)'
              }
            >
              {esCadena ? (
                <Hotel className="h-3 w-3" />
              ) : (
                <Building2 className="h-3 w-3" />
              )}
              {esCadena ? 'Cadena hotelera' : 'Entidad inversionista'}
            </span>
            {recuperada ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                <CheckCircle2 className="h-3 w-3" />
                Recuperada
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                <AlertTriangle className="h-3 w-3" />
                Fuera de orden
              </span>
            )}
          </div>

          <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed line-clamp-2" title={habitacion.motivo}>
            {habitacion.motivo}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalendarClock className="h-3 w-3" />
              Fuera desde {formatFechaUTC(habitacion.fechaFueraOrden)}
            </span>
            {habitacion.recuperadaEn && (
              <span className="flex items-center gap-1">
                <Undo2 className="h-3 w-3" />
                Recuperada el {formatFechaUTC(habitacion.recuperadaEn)}
              </span>
            )}
            <span className="flex items-center gap-1" title="Registrada/actualizada por">
              <History className="h-3 w-3" />
              {habitacion.nombreUsuario}
            </span>
          </div>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {ocupado ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : recuperada ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px]"
              onClick={onReabrir}
              title="Volver a marcar fuera de orden"
            >
              <Undo2 className="mr-1 h-3.5 w-3.5" />
              Reabrir
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px] text-emerald-500 hover:text-emerald-500"
              onClick={onRecuperar}
              title="Marcar como recuperada (volvió a servicio)"
            >
              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
              Recuperada
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onEditar}
            title="Editar registro"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive hover:text-destructive"
            onClick={onEliminar}
            title="Eliminar registro"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </motion.div>
  )
}

// ===================================================================
// Diálogo de registro / edición (mismo formulario)
// ===================================================================

const OPCIONES_RESPONSABLE: {
  valor: ResponsabilidadHabitacion
  etiqueta: string
  descripcion: string
}[] = [
  {
    valor: 'CADENA_HOTELERA',
    etiqueta: 'Cadena hotelera',
    descripcion: 'La cadena que opera el inmueble se hace cargo de la reparación',
  },
  {
    valor: 'ENTIDAD_INVERSIONISTA',
    etiqueta: 'Entidad inversionista',
    descripcion: 'La dueña del inmueble se hace cargo de la reparación',
  },
]

function HabitacionFormDialog({
  habitacionInicial,
  cargando,
  onOpenChange,
  onGuardar,
}: {
  habitacionInicial: HabitacionFueraOrdenItem | null
  cargando: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    habitacion: string
    cantidad: number
    motivo: string
    responsable: ResponsabilidadHabitacion
    fechaFueraOrden: string
  }) => Promise<void>
}) {
  const [habitacion, setHabitacion] = useState(habitacionInicial?.habitacion ?? '')
  const [cantidad, setCantidad] = useState(
    habitacionInicial ? String(habitacionInicial.cantidad) : '1',
  )
  const [motivo, setMotivo] = useState(habitacionInicial?.motivo ?? '')
  const [responsable, setResponsable] = useState<ResponsabilidadHabitacion>(
    habitacionInicial?.responsable ?? 'CADENA_HOTELERA',
  )
  const [fechaFueraOrden, setFechaFueraOrden] = useState(
    habitacionInicial
      ? habitacionInicial.fechaFueraOrden.slice(0, 10)
      : fechaHoyLocal(),
  )

  const { errores, validar, limpiar } = useErroresFormulario()

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const cantidadNum = parseInt(cantidad, 10)

    const esValido = validar([
      {
        campo: 'habitacion',
        id: 'hab-identificacion',
        error:
          habitacion.trim().length < 1
            ? 'Identifique la habitación (ej. 204, 204-A).'
            : undefined,
      },
      {
        campo: 'cantidad',
        id: 'hab-cantidad',
        error:
          cantidad.trim() === '' || Number.isNaN(cantidadNum) || cantidadNum < 1
            ? 'La cantidad debe ser 1 o más.'
            : undefined,
      },
      {
        campo: 'motivo',
        id: 'hab-motivo',
        error:
          motivo.trim().length < 3
            ? 'Describa brevemente por qué está fuera de orden.'
            : undefined,
      },
      {
        campo: 'fechaFueraOrden',
        id: 'hab-fecha',
        error: !fechaFueraOrden ? 'Indique desde cuándo está fuera de orden.' : undefined,
      },
    ])
    if (!esValido) return

    await onGuardar({
      habitacion: habitacion.trim(),
      cantidad: cantidadNum,
      motivo: motivo.trim(),
      responsable,
      fechaFueraOrden,
    })
  }

  return (
    <DialogoFormulario
      open
      onOpenChange={onOpenChange}
      titulo={habitacionInicial ? 'Editar habitación fuera de orden' : 'Registrar habitación fuera de orden'}
      descripcion="Identifique la habitación, el motivo y a quién corresponde la reparación."
      icono={<BedDouble className="h-5 w-5 text-primary" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <CampoFormulario
            id="hab-identificacion"
            etiqueta="Habitación"
            requerido
            error={errores.habitacion}
            className="sm:col-span-2"
          >
            <Input
              id="hab-identificacion"
              value={habitacion}
              onChange={(e) => {
                setHabitacion(e.target.value)
                limpiar('habitacion')
              }}
              placeholder="Ej. 204, 204-A, Bloque 300 — 301 a 312"
              autoFocus
            />
          </CampoFormulario>
          <CampoFormulario
            id="hab-cantidad"
            etiqueta="Cantidad"
            requerido
            ayuda="Habitaciones que representa."
            error={errores.cantidad}
          >
            <Input
              id="hab-cantidad"
              type="number"
              min={1}
              max={999}
              value={cantidad}
              onChange={(e) => {
                setCantidad(e.target.value)
                limpiar('cantidad')
              }}
              inputMode="numeric"
            />
          </CampoFormulario>
        </div>

        <CampoFormulario
          id="hab-motivo"
          etiqueta="Motivo (¿por qué está fuera de orden?)"
          requerido
          error={errores.motivo}
        >
          <Textarea
            id="hab-motivo"
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value)
              limpiar('motivo')
            }}
            placeholder="Ej. Infiltración de agua en el techo del baño; pendiente de impermeabilización."
            rows={3}
          />
        </CampoFormulario>

        <CampoFormulario
          id="hab-responsable"
          etiqueta="Responsabilidad de la reparación"
          requerido
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {OPCIONES_RESPONSABLE.map((opcion) => {
              const seleccionada = responsable === opcion.valor
              return (
                <button
                  key={opcion.valor}
                  type="button"
                  onClick={() => setResponsable(opcion.valor)}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-all',
                    seleccionada
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border hover:border-primary/40',
                  )}
                >
                  <div className="flex items-center gap-2">
                    {opcion.valor === 'CADENA_HOTELERA' ? (
                      <Hotel className="h-4 w-4 text-orange-500" />
                    ) : (
                      <Building2 className="h-4 w-4 text-cyan-500" />
                    )}
                    <p className="text-sm font-medium">{opcion.etiqueta}</p>
                    {seleccionada && (
                      <CheckCircle2 className="ml-auto h-4 w-4 text-primary" />
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground leading-snug">
                    {opcion.descripcion}
                  </p>
                </button>
              )
            })}
          </div>
        </CampoFormulario>

        <CampoFormulario
          id="hab-fecha"
          etiqueta="Fuera de orden desde"
          requerido
          error={errores.fechaFueraOrden}
        >
          <Input
            id="hab-fecha"
            type="date"
            value={fechaFueraOrden}
            onChange={(e) => {
              setFechaFueraOrden(e.target.value)
              limpiar('fechaFueraOrden')
            }}
          />
        </CampoFormulario>
      </form>

      <PieFormulario
        onCancelar={() => onOpenChange(false)}
        onGuardar={() => void handleSubmit()}
        cargando={cargando}
        etiquetaGuardar={habitacionInicial ? 'Guardar cambios' : 'Registrar'}
      />
    </DialogoFormulario>
  )
}
