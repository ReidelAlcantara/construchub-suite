'use client'

// ===================================================================
// COMPONENTE: InformeEjecucionPanel (v1.23.0)
// ===================================================================
// Informe de Ejecución de Inversiones del DETALLE DE OBJETO DE OBRA
// (justo debajo de las Estructuras de Área de Ejecución).
//
// Función: cada cierto tiempo (semanal/mensual, según el negocio) se
// registra mediante este informe el avance por constructor, las
// afectaciones, el estado de los suministros, etc. Cada informe es
// un REGISTRO HISTÓRICO (snapshot al elaborar):
//
//   - Fecha de elaboración;
//   - Inversionista: la entidad inversionista configurada en el
//     objeto;
//   - Operador: la cadena hotelera registrada para el objeto (su
//     obra);
//   - Nombre del objeto de obra;
//   - Ejecutor: el constructor contratado en el objeto;
//   - Información del cronograma (si procede): fecha de inicio,
//     fecha de terminación, plan 100% días totales, real % días
//     transcurridos y la situación (X días atrasados o en fecha X
//     días pendientes);
//   - Estado de la Inversión (se redacta al elaborar);
//   - Estado de Suministros (se redacta al elaborar);
//   - Afectaciones (se redacta al elaborar).
//
// Los informes se guardan en el detalle del objeto por fecha de
// elaboración (del más reciente al más antiguo) y el ÚLTIMO se
// incorpora a la Ficha de Objetos del módulo Informes.
//
// Escrito solo con componentes disponibles en web Y desktop.
// ===================================================================

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Briefcase,
  CalendarDays,
  Plus,
  Trash2,
  Loader2,
  Building2,
  HardHat,
  FileText,
  CalendarRange,
  Flag,
  ClipboardList,
  Package,
  AlertTriangle,
  TrendingUp,
  CheckCircle2,
  History,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Textarea } from '../../../components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../components/ui/alert-dialog'
import { GlowBadge } from '../ui-futurista'
import {
  calcularEstadoCronograma,
  estadisticasCronograma,
  modalidadDiasInfo,
  normalizarModalidad,
  pluralDiasHabiles,
  hoyISO,
  type DatosCronograma,
} from '../../../domain/cronograma'
import { formatFechaUTC } from '../../../lib/format'
import { useModalidadDias } from '../../hooks/use-modalidad-dias'
import {
  useInformesEjecucion,
  useCrearInformeEjecucion,
  useEliminarInformeEjecucion,
  type InformeEjecucionItem,
} from '../../viewmodels/informes-ejecucion.viewmodel'
import { toast } from 'sonner'
import { cn } from '../../../lib/utils'

// ===================================================================
// Tipos
// ===================================================================

export interface InformeEjecucionPanelProps {
  /** Datos del objeto (fuente del snapshot de actores + cronograma). */
  objeto: {
    id: string
    nombre: string
    constructorContratado: string
    entidadInversionistaNombre: string | null
    fechaInicio: string | null
    fechaFin: string | null
    terminada: boolean
    fechaFinReal: string | null
  }
  /** Cadena hotelera de la obra — el OPERADOR del informe. */
  cadenaHotelera: string
}

/** Situación del cronograma en una línea (misma redacción del servidor). */
function situacionDeEstado(
  estado: ReturnType<typeof calcularEstadoCronograma>,
  modalidad: string,
): string | null {
  const unidad = (n: number | null) => (n === null ? '' : ` ${pluralDiasHabiles(n, normalizarModalidad(modalidad))}`)
  switch (estado.estado) {
    case 'sin-cronograma':
      return null
    case 'atrasada':
      return `Atrasado${estado.dias !== null ? ` por ${estado.dias}${unidad(estado.dias)}` : ''}`
    case 'en-termino':
      return estado.dias === 0
        ? 'Vence hoy'
        : `En fecha, ${estado.dias}${unidad(estado.dias)} pendientes`
    default:
      return estado.etiqueta
  }
}

// ===================================================================
// PANEL PRINCIPAL
// ===================================================================

export function InformeEjecucionPanel({ objeto, cadenaHotelera }: InformeEjecucionPanelProps) {
  const { data: informes = [], isLoading } = useInformesEjecucion(objeto.id)
  const crear = useCrearInformeEjecucion(objeto.id)
  const eliminar = useEliminarInformeEjecucion(objeto.id)

  const [dialogoCrear, setDialogoCrear] = useState(false)
  const [dialogoEliminar, setDialogoEliminar] = useState(false)
  const [informeAEliminar, setInformeAEliminar] = useState<InformeEjecucionItem | null>(null)

  const confirmarEliminar = async () => {
    if (!informeAEliminar) return
    try {
      await eliminar.mutateAsync(informeAEliminar.id)
      toast.success('Informe retirado', {
        description: `Se retiró el informe del ${formatFechaUTC(informeAEliminar.fecha)}. El histórico se conserva para auditoría.`,
      })
      setDialogoEliminar(false)
      setInformeAEliminar(null)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Error al retirar el informe',
      )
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
                <Briefcase className="h-5 w-5 text-primary" />
                Informe de Ejecución de Inversiones
              </CardTitle>
              <CardDescription>
                Registro periódico del estado de la inversión: avance por constructor,
                afectaciones, suministros y cronograma. Cada informe queda congelado con
                los datos del momento en que se elabora.
              </CardDescription>
            </div>
            <Button size="sm" onClick={() => setDialogoCrear(true)} className="self-start">
              <Plus className="mr-2 h-3.5 w-3.5" />
              Elaborar informe
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : informes.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-dashed border-border px-4 py-3">
              <ClipboardList className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <p className="text-sm text-muted-foreground">
                Este objeto aún no tiene informes de ejecución de inversiones. Elabore el
                primero para dejar constancia del estado de la inversión: inversionista,
                operador, ejecutor, cronograma, suministros y afectaciones.
              </p>
            </div>
          ) : (
            informes.map((informe, idx) => (
              <InformeCard
                key={informe.id}
                informe={informe}
                esUltimo={idx === 0}
                onEliminar={() => {
                  setInformeAEliminar(informe)
                  setDialogoEliminar(true)
                }}
              />
            ))
          )}

          {informes.length > 0 && (
            <p className="text-xs text-muted-foreground">
              <History className="inline h-3.5 w-3.5 mr-1 -mt-0.5" />
              {informes.length} informe{informes.length === 1 ? '' : 's'} elaborado
              {informes.length === 1 ? '' : 's'} en el ejercicio. El último se incorpora a la
              Ficha de Objetos del módulo Informes.
            </p>
          )}
        </CardContent>
      </Card>

      {/* === Diálogo: elaborar informe === */}
      <DialogoElaborarInforme
        open={dialogoCrear}
        onOpenChange={setDialogoCrear}
        cargando={crear.isPending}
        objeto={objeto}
        cadenaHotelera={cadenaHotelera}
        onGuardar={async (input) => {
          const informe = await crear.mutateAsync(input)
          toast.success('Informe de ejecución elaborado', {
            description: informe
              ? `Registrado con fecha ${formatFechaUTC(informe.fecha)}. Ya se incorporó a la Ficha de Objetos.`
              : 'Sin conexión: la operación quedó encolada y se enviará al reconectar.',
          })
          setDialogoCrear(false)
        }}
      />

      {/* === Confirmación: retirar informe === */}
      <AlertDialog open={dialogoEliminar} onOpenChange={setDialogoEliminar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Retirar este informe?</AlertDialogTitle>
            <AlertDialogDescription>
              Se retirará el informe elaborado el{' '}
              <strong>
                {informeAEliminar ? formatFechaUTC(informeAEliminar.fecha) : ''}
              </strong>
              . Dejará de aparecer en el detalle del objeto y en la Ficha de Objetos; el
              registro se conserva en la base de datos para auditoría.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault()
                confirmarEliminar()
              }}
            >
              {eliminar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Retirar informe
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  )
}

// ===================================================================
// Tarjeta de un informe histórico
// ===================================================================

function InformeCard({
  informe,
  esUltimo,
  onEliminar,
}: {
  informe: InformeEjecucionItem
  esUltimo: boolean
  onEliminar: () => void
}) {
  const [expandido, setExpandido] = useState(esUltimo)
  const infoModalidad = modalidadDiasInfo(normalizarModalidad(informe.cronogramaModalidad))
  const tieneCronograma = Boolean(informe.cronogramaInicio || informe.cronogramaFin)

  return (
    <div
      className={cn(
        'rounded-lg border bg-card/40 overflow-hidden',
        esUltimo ? 'border-primary/40' : 'border-border',
      )}
    >
      {/* Cabecera del informe */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border/60 bg-muted/20">
        <div className="flex items-center gap-2 flex-wrap">
          <CalendarDays className="h-4 w-4 text-primary flex-shrink-0" />
          <span className="text-sm font-semibold tabular-nums">
            {formatFechaUTC(informe.fecha)}
          </span>
          {esUltimo && (
            <GlowBadge variant="info" className="text-[10px]">
              Último informe
            </GlowBadge>
          )}
          {informe.elaboradoPor && (
            <span className="text-xs text-muted-foreground">
              · Elaborado por {informe.elaboradoPor}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => setExpandido((v) => !v)}>
            {expandido ? (
              <>
                <ChevronUp className="mr-1 h-3.5 w-3.5" />
                Contraer
              </>
            ) : (
              <>
                <ChevronDown className="mr-1 h-3.5 w-3.5" />
                Ver detalle
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={onEliminar}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Actores (siempre visibles) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 px-4 py-3">
        <DatoInforme icon={Building2} label="Inversionista" valor={informe.inversionista} />
        <DatoInforme icon={Briefcase} label="Operador" valor={informe.operador} />
        <DatoInforme icon={FileText} label="Objeto de obra" valor={informe.nombreObjeto} />
        <DatoInforme icon={HardHat} label="Ejecutor" valor={informe.ejecutor} />
      </div>

      {expandido && (
        <div className="px-4 pb-4 space-y-3">
          {/* Cronograma (si procede) */}
          {tieneCronograma ? (
            <div className="rounded-lg border border-border/60 bg-muted/10 p-3 space-y-2">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                <CalendarRange className="h-3.5 w-3.5" />
                Información del cronograma
                <span className="normal-case tracking-normal font-normal">
                  · contado en {infoModalidad.unidadPlural}
                </span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <DatoInforme
                  icon={CalendarRange}
                  label="Inicio"
                  valor={
                    informe.cronogramaInicio ? formatFechaUTC(informe.cronogramaInicio) : null
                  }
                  compacto
                />
                <DatoInforme
                  icon={Flag}
                  label="Terminación"
                  valor={informe.cronogramaFin ? formatFechaUTC(informe.cronogramaFin) : null}
                  compacto
                />
                <DatoInforme
                  icon={TrendingUp}
                  label="Plan 100%"
                  valor={
                    informe.cronogramaDiasTotales !== null
                      ? `${informe.cronogramaDiasTotales} ${infoModalidad.unidadPlural}`
                      : null
                  }
                  compacto
                />
                <DatoInforme
                  icon={ClipboardList}
                  label="Real"
                  valor={
                    informe.cronogramaDiasTranscurridos !== null
                      ? `${informe.cronogramaDiasTranscurridos} ${
                          informe.cronogramaPorcientoReal !== null
                            ? `(${informe.cronogramaPorcientoReal}%)`
                            : ''
                        }`
                      : null
                  }
                  compacto
                />
              </div>
              {informe.cronogramaSituacion && (
                <p className="flex items-center gap-2 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  <span className="text-muted-foreground">Situación: </span>
                  <span className="font-medium">{informe.cronogramaSituacion}</span>
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic px-1">
              Al elaborar este informe el objeto no tenía cronograma de ejecución
              registrado.
            </p>
          )}

          {/* Redacción del informe */}
          <BloqueRedaccion
            icon={TrendingUp}
            titulo="Estado de la Inversión"
            texto={informe.estadoInversion}
          />
          <BloqueRedaccion
            icon={Package}
            titulo="Estado de Suministros"
            texto={informe.estadoSuministros}
          />
          <BloqueRedaccion
            icon={AlertTriangle}
            titulo="Afectaciones"
            texto={informe.afectaciones}
            vacio="Sin afectaciones reportadas."
          />
        </div>
      )}
    </div>
  )
}

/** Dato del snapshot con icono + etiqueta + valor. */
function DatoInforme({
  icon: Icon,
  label,
  valor,
  compacto,
}: {
  icon: typeof FileText
  label: string
  valor: string | null | undefined
  compacto?: boolean
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/30 px-3 py-2 min-w-0">
      <div className="flex items-center gap-1.5 mb-0.5 min-w-0">
        <Icon className="h-3 w-3 text-muted-foreground flex-shrink-0" />
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">
          {label}
        </p>
      </div>
      <p
        className={cn(
          'font-medium truncate min-w-0',
          compacto ? 'text-xs tabular-nums' : 'text-sm',
        )}
        title={valor ?? undefined}
      >
        {valor && valor.trim() !== '' ? valor : '—'}
      </p>
    </div>
  )
}

/** Bloque de redacción (texto multilínea del informe). */
function BloqueRedaccion({
  icon: Icon,
  titulo,
  texto,
  vacio,
}: {
  icon: typeof FileText
  titulo: string
  texto: string
  vacio?: string
}) {
  const hay = texto && texto.trim() !== ''
  return (
    <div className="rounded-lg border border-border/60 bg-muted/10 px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-1.5">
        <Icon className="h-3.5 w-3.5" />
        {titulo}
      </p>
      <p className="text-sm whitespace-pre-wrap leading-relaxed">
        {hay ? texto : <span className="text-muted-foreground italic">{vacio ?? '—'}</span>}
      </p>
    </div>
  )
}

// ===================================================================
// Diálogo: elaborar un informe nuevo
// ===================================================================

interface DialogoElaborarInformeProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  cargando: boolean
  objeto: InformeEjecucionPanelProps['objeto']
  cadenaHotelera: string
  onGuardar: (input: {
    objetoObraId: string
    fecha: string
    estadoInversion: string
    estadoSuministros: string
    afectaciones: string
  }) => Promise<void>
}

function DialogoElaborarInforme({
  open,
  onOpenChange,
  cargando,
  objeto,
  cadenaHotelera,
  onGuardar,
}: DialogoElaborarInformeProps) {
  // Modalidad de conteo preferida: las estadísticas del snapshot se
  // contarán con la misma regla que ve el usuario en el cronograma.
  const { modalidad } = useModalidadDias()
  const infoModalidad = modalidadDiasInfo(modalidad)

  const [fecha, setFecha] = useState(hoyISO())
  const [estadoInversion, setEstadoInversion] = useState('')
  const [estadoSuministros, setEstadoSuministros] = useState('')
  const [afectaciones, setAfectaciones] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Reiniciar al abrir (patrón "ajustar durante el render").
  const [abierta, setAbierta] = useState(false)
  if (open && !abierta) {
    setAbierta(true)
    setFecha(hoyISO())
    setEstadoInversion('')
    setEstadoSuministros('')
    setAfectaciones('')
    setError(null)
  }
  if (!open && abierta) setAbierta(false)

  // === Vista previa del snapshot que guardará el servidor ===
  // Misma lógica del dominio, evaluada AS OF la fecha del informe.
  const datosCronograma: DatosCronograma = {
    fechaInicio: objeto.fechaInicio,
    fechaFin: objeto.fechaFin,
    terminada: objeto.terminada,
    fechaFinReal: objeto.fechaFinReal,
  }
  const fechaRef = fecha ? new Date(`${fecha}T00:00:00Z`) : undefined
  const stats =
    fechaRef && objeto.fechaInicio && objeto.fechaFin
      ? estadisticasCronograma(datosCronograma, fechaRef, modalidad)
      : null
  const estadoCronograma =
    fechaRef && objeto.fechaFin
      ? calcularEstadoCronograma(datosCronograma, fechaRef, 'objeto', modalidad)
      : null
  const situacion =
    estadoCronograma && estadoCronograma.estado !== 'sin-cronograma'
      ? situacionDeEstado(estadoCronograma, modalidad)
      : null

  const guardar = async () => {
    if (!fecha) {
      setError('Indique la fecha de elaboración del informe.')
      return
    }
    if (estadoInversion.trim().length < 3) {
      setError('Redacte el estado de la inversión (mínimo 3 caracteres).')
      return
    }
    if (estadoSuministros.trim().length < 3) {
      setError('Redacte el estado de los suministros (mínimo 3 caracteres).')
      return
    }
    setError(null)
    await onGuardar({
      objetoObraId: objeto.id,
      fecha,
      estadoInversion: estadoInversion.trim(),
      estadoSuministros: estadoSuministros.trim(),
      afectaciones: afectaciones.trim(),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-primary" />
            Elaborar Informe de Ejecución de Inversiones
          </DialogTitle>
          <DialogDescription>
            El informe quedará congelado con los datos del objeto y su obra al momento de
            elaborarlo. Inversionista, operador, objeto, ejecutor y cronograma se toman
            automáticamente; redacte el estado de la inversión, de los suministros y las
            afectaciones.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* === Fecha de elaboración === */}
          <div className="space-y-1.5">
            <Label htmlFor="informe-fecha">Fecha de elaboración</Label>
            <div className="relative max-w-56">
              <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                id="informe-fecha"
                type="date"
                value={fecha}
                max={hoyISO()}
                onChange={(e) => {
                  setFecha(e.target.value)
                  setError(null)
                }}
                className="pl-9"
              />
            </div>
          </div>

          {/* === Vista previa del snapshot (auto, solo lectura) === */}
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-3">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
              Datos que registrará el informe (automático)
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <DatoInforme
                icon={Building2}
                label="Inversionista"
                valor={objeto.entidadInversionistaNombre}
              />
              <DatoInforme icon={Briefcase} label="Operador" valor={cadenaHotelera} />
              <DatoInforme icon={FileText} label="Objeto de obra" valor={objeto.nombre} />
              <DatoInforme icon={HardHat} label="Ejecutor" valor={objeto.constructorContratado} />
            </div>

            {/* Cronograma (si procede) */}
            <div className="rounded-lg border border-border/60 bg-background/40 p-3 space-y-2">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                <CalendarRange className="h-3.5 w-3.5" />
                Información del cronograma
                <span className="normal-case tracking-normal font-normal">
                  · {infoModalidad.unidadPlural} ({infoModalidad.etiqueta.toLowerCase()})
                </span>
              </p>
              {stats ? (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <DatoInforme
                      icon={CalendarRange}
                      label="Inicio"
                      valor={formatFechaUTC(objeto.fechaInicio)}
                      compacto
                    />
                    <DatoInforme
                      icon={Flag}
                      label="Terminación"
                      valor={formatFechaUTC(objeto.fechaFin)}
                      compacto
                    />
                    <DatoInforme
                      icon={TrendingUp}
                      label="Plan 100%"
                      valor={`${stats.diasTotales} ${infoModalidad.unidadPlural}`}
                      compacto
                    />
                    <DatoInforme
                      icon={ClipboardList}
                      label="Real"
                      valor={`${stats.diasTranscurridos} (${Math.round(stats.progreso * 100)}%)`}
                      compacto
                    />
                  </div>
                  {situacion && (
                    <p className="flex items-center gap-2 text-xs">
                      <CheckCircle2
                        className={cn(
                          'h-3.5 w-3.5 flex-shrink-0',
                          estadoCronograma?.variante === 'danger'
                            ? 'text-destructive'
                            : estadoCronograma?.variante === 'warning'
                              ? 'text-yellow-500'
                              : 'text-accent',
                        )}
                      />
                      <span className="text-muted-foreground">Situación a esa fecha: </span>
                      <span className="font-medium">{situacion}</span>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  El objeto no tiene cronograma de ejecución registrado: el informe se
                  elaborará sin información de cronograma.
                </p>
              )}
            </div>
          </div>

          {/* === Redacción del informe === */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="informe-inversion">
                Estado de la Inversión <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="informe-inversion"
                placeholder="Describa el estado de esta inversión hasta la fecha: avance físico y financiero, cumplimiento de hitos, disponibilidad de recursos..."
                value={estadoInversion}
                onChange={(e) => {
                  setEstadoInversion(e.target.value)
                  setError(null)
                }}
                rows={4}
                maxLength={5000}
              />
              <p className="text-xs text-muted-foreground">
                Se guardará tal cual lo redacte; el informe es un registro histórico.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="informe-suministros">
                Estado de Suministros <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="informe-suministros"
                placeholder="Describa el estado actual de los suministros para la obra: materiales en almacén, entregas pendientes, roturas, faltantes..."
                value={estadoSuministros}
                onChange={(e) => {
                  setEstadoSuministros(e.target.value)
                  setError(null)
                }}
                rows={3}
                maxLength={5000}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="informe-afectaciones">Afectaciones</Label>
              <Textarea
                id="informe-afectaciones"
                placeholder="Afectaciones que pueda tener la obra: lluvias, falta de fuerza de trabajo, retrasos de suministros, incidencias técnicas..."
                value={afectaciones}
                onChange={(e) => setAfectaciones(e.target.value)}
                rows={3}
                maxLength={5000}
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
            Elaborar informe
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
