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

import { useMemo, useState } from 'react'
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
  Timer,
  Zap,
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
  estadisticasCronograma,
  calcularFechaFinDesdeDuracion,
  diasDuracionPlazo,
  etiquetaCompacta,
  modalidadDiasInfo,
  hoyISO,
  isoSoloFecha,
  type DatosCronograma,
  type EstadisticasCronograma,
  type InfoCronograma,
  type ModalidadDiasPlazo,
  diasParoEnRango,
} from '@/domain/cronograma'
import { formatFechaUTC } from '@/lib/format'
import { useModalidadDias } from '@/presentation/hooks/use-modalidad-dias'
import { useParosTecnicos } from '@/presentation/hooks/use-paros-tecnicos'
import { SelectorModalidadDias } from '@/presentation/components/compartidos/selector-modalidad-dias'
import { DialogoParosTecnicos } from '@/presentation/components/obras/cronograma-actividades/dialogo-paros-tecnicos'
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
  /** Estadísticas del plazo (v1.23.0): totales, transcurridos, restantes. */
  estadisticas: EstadisticasCronograma | null
  info: InfoCronograma
  terminada: boolean
}

function LineaTiempo({ fechaInicio, fechaFin, progreso, estadisticas, info, terminada }: LineaTiempoProps) {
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

      {/* === Estadísticas del plazo (v1.23.0) ===
          Además del porcentaje: días totales (plan 100%), días
          transcurridos (real) y restantes o de atraso, en la unidad
          de la modalidad activa. */}
      {estadisticas && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <MiniEstadistica
            etiqueta="Días de plazo"
            valor={`${estadisticas.diasTotales}`}
            sub="Plan: 100%"
          />
          <MiniEstadistica
            etiqueta="Transcurridos"
            valor={`${estadisticas.diasTranscurridos}`}
            sub={`${Math.round(estadisticas.progreso * 100)}% del plazo`}
            enfatizado
          />
          {info.estado === 'atrasada' ? (
            <MiniEstadistica
              etiqueta="Atraso"
              valor={`${info.dias ?? 0}`}
              sub="Días vencidos"
              tono="destructive"
            />
          ) : (
            <MiniEstadistica
              etiqueta={terminada ? 'Adelanto' : 'Restantes'}
              valor={terminada ? `${info.dias ?? 0}` : `${estadisticas.diasRestantes}`}
              sub={terminada ? 'Días antes del plazo' : 'Días hasta el plazo'}
              tono={terminada ? 'accent' : undefined}
            />
          )}
          <MiniEstadistica
            etiqueta="Avance real"
            valor={`${Math.round((progreso ?? estadisticas.progreso) * 100)}%`}
            sub={terminada ? 'Al terminarse' : 'A hoy'}
            tono={info.estado === 'atrasada' ? 'destructive' : 'primary'}
          />
        </div>
      )}

      {/* Texto de porcentaje legible (se mantiene como cierre). */}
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

/** Celda compacta de estadística (v1.23.0): etiqueta + cifra + subtexto. */
function MiniEstadistica({
  etiqueta,
  valor,
  sub,
  enfatizado,
  tono,
}: {
  etiqueta: string
  valor: string
  sub: string
  /** Cifra más grande para la métrica protagonista. */
  enfatizado?: boolean
  /** Tono del valor: destructive (peligro), accent (éxito), primary. */
  tono?: 'destructive' | 'accent' | 'primary'
}) {
  const colorValor =
    tono === 'destructive'
      ? 'text-destructive'
      : tono === 'accent'
        ? 'text-accent'
        : tono === 'primary'
          ? 'text-primary'
          : 'text-foreground'
  return (
    <div className="rounded-lg border border-border/60 bg-card/40 px-3 py-2 min-w-0">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">
        {etiqueta}
      </p>
      <p
        className={cn(
          'font-semibold tabular-nums leading-tight',
          enfatizado ? 'text-lg' : 'text-base',
          colorValor,
        )}
      >
        {valor}
      </p>
      <p className="text-[10px] text-muted-foreground/80 truncate">{sub}</p>
    </div>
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
  // v1.31.0: diálogo de paros técnicos (días que no consumen plazo).
  const [dialogoParos, setDialogoParos] = useState(false)
  const { paros, diasParo, guardar: guardarParos, mutando: mutandoParos } = useParosTecnicos(objeto.id)

  // Modalidad de conteo (v1.21.0): preferencia del negocio, leíble
  // y cambiable desde el selector de la cabecera. Al cambiar, todo
  // lo que depende de `modalidad` se recalcula al instante.
  const { modalidad } = useModalidadDias()
  const infoModalidad = modalidadDiasInfo(modalidad)

  // Sujeto 'objeto': textos y badges en masculino ("atrasado").
  // v1.31.0: el estado se calcula SIN los días de paro técnico —
  // un mes detenido por falta de cemento no es atraso del ejecutor.
  const info = calcularEstadoCronograma(objeto, undefined, 'objeto', modalidad, diasParo)
  const progreso = progresoCronograma(objeto, undefined, modalidad, diasParo)
  // v1.23.0: estadísticas — días totales, transcurridos y restantes.
  const estadisticas = estadisticasCronograma(objeto, undefined, modalidad, diasParo)
  const tienePlazo = Boolean(objeto.fechaInicio && objeto.fechaFin)
  // Días de paro dentro del plazo (para el chip informativo).
  const parosEnPlazo = useMemo(() => {
    if (!objeto.fechaInicio || !objeto.fechaFin || diasParo.size === 0) return 0
    return diasParoEnRango(diasParo, new Date(objeto.fechaInicio), new Date(objeto.fechaFin))
  }, [objeto.fechaInicio, objeto.fechaFin, diasParo])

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
      const resultado = calcularEstadoCronograma(previa, undefined, 'objeto', modalidad, diasParo)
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
                Plazo del objeto y control de su cumplimiento, contado en{' '}
                {infoModalidad.unidadPlural}: {infoModalidad.descripcion}
              </CardDescription>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-2.5 self-start">
              <GlowBadge variant={info.variante} className="self-start sm:self-auto">
                {etiquetaCompacta(info)}
              </GlowBadge>
              {/* v1.21.0: cómo se cuentan los días (sábados hábiles por
                  defecto). Preferencia persistida y compartida. */}
              <SelectorModalidadDias compacto className="w-full sm:w-auto" />
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {tienePlazo ? (
            <LineaTiempo
              fechaInicio={objeto.fechaInicio}
              fechaFin={objeto.fechaFin}
              progreso={progreso}
              estadisticas={estadisticas}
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

          {/* v1.31.0: paros técnicos — chip informativo + gestión.
              Los días de paro no consumen plazo: el atraso de arriba
              ya se cuenta sin ellos. */}
          {paros.length > 0 || parosEnPlazo > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-500/30 bg-blue-500/5 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="size-3.5 flex-shrink-0" aria-hidden />
                <span>
                  <strong className="tabular-nums">{parosEnPlazo}</strong>{' '}
                  {parosEnPlazo === 1 ? 'día' : 'días'} de paro técnico dentro del plazo no
                  consumen plazo: el estado de arriba se cuenta sin ellos.
                </span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 text-xs"
                onClick={() => setDialogoParos(true)}
                disabled={mutandoParos}
              >
                <Zap className="size-3.5" aria-hidden />
                Gestionar paros ({paros.length})
              </Button>
            </div>
          ) : null}

          {/* === Acciones === */}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setDialogoEditar(true)}>
              <Pencil className="mr-2 h-3.5 w-3.5" />
              {tienePlazo ? 'Editar plazo' : 'Registrar cronograma'}
            </Button>

            {/* v1.31.0: registrar paros técnicos (siempre visible para
                descubrirlo; abre el mismo diálogo del panel). */}
            {paros.length === 0 ? (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setDialogoParos(true)}
                disabled={mutandoParos}
                title="Ciclones, falta de materiales, apagones… días que no consumen plazo"
              >
                <Zap className="h-3.5 w-3.5" />
                Registrar paro técnico
              </Button>
            ) : null}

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
        modalidad={modalidad}
        onGuardar={guardarPlazo}
      />

      {/* v1.31.0: diálogo de paros técnicos (mismo componente que el
          panel del cronograma de actividades; sincronizado por evento). */}
      <DialogoParosTecnicos
        abierto={dialogoParos}
        paros={paros}
        ocupado={mutandoParos}
        onCerrar={() => setDialogoParos(false)}
        onGuardar={guardarParos}
      />

      {/* === Diálogo: marcar como terminado === */}
      <DialogoTerminarObjeto
        open={dialogoTerminar}
        onOpenChange={setDialogoTerminar}
        cargando={actualizar.isPending}
        fechaFin={isoSoloFecha(objeto.fechaFin)}
        modalidad={modalidad}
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
  // Modalidad de conteo (v1.21.0): la misma preferencia que en el
  // detalle de los objetos — cambia aquí y cambia allí.
  const { modalidad } = useModalidadDias()
  const infoModalidad = modalidadDiasInfo(modalidad)

  // Sujeto 'obra' (default): textos y badges en femenino ("atrasada").
  const info = calcularEstadoCronograma(cronograma, undefined, 'obra', modalidad)
  const progreso = progresoCronograma(cronograma, undefined, modalidad)
  // v1.23.0: estadísticas — días totales, transcurridos y restantes.
  const estadisticas = estadisticasCronograma(cronograma, undefined, modalidad)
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
                Consolidado a partir de las fechas registradas en sus objetos de
                obra. Plazos contados en {infoModalidad.unidadPlural}.
              </CardDescription>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-2.5 self-start">
              <GlowBadge variant={info.variante} className="self-start sm:self-auto">
                {etiquetaCompacta(info)}
              </GlowBadge>
              {/* v1.21.0: cómo se cuentan los días (sábados hábiles por
                  defecto). Preferencia persistida y compartida. */}
              <SelectorModalidadDias compacto className="w-full sm:w-auto" />
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {tienePlazo ? (
            <LineaTiempo
              fechaInicio={cronograma.fechaInicio}
              fechaFin={cronograma.fechaFin}
              progreso={progreso}
              estadisticas={estadisticas}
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
  /** Modalidad de conteo de días (v1.21.0) para los textos. */
  modalidad: ModalidadDiasPlazo
  onGuardar: (fechaInicio: string | null, fechaFin: string | null) => Promise<void>
}

function DialogoEditarPlazo({
  open,
  onOpenChange,
  cargando,
  fechaInicial,
  finInicial,
  modalidad,
  onGuardar,
}: DialogoEditarPlazoProps) {
  const [inicio, setInicio] = useState(fechaInicial)
  const [fin, setFin] = useState(finInicial)
  const [error, setError] = useState<string | null>(null)
  // v1.23.0: modo de registro del plazo — fecha de terminación directa
  // o DURACIÓN en días (el sistema calcula la fecha de terminación
  // según la modalidad de conteo activa).
  const [modo, setModo] = useState<'fecha' | 'duracion'>('fecha')
  const [duracion, setDuracion] = useState('')

  // Reiniciar al abrir con los valores actuales del objeto.
  // (patron "ajustar durante el render", sin efecto)
  const [abierta, setAbierta] = useState(false)
  if (open && !abierta) {
    setAbierta(true)
    setInicio(fechaInicial)
    setFin(finInicial)
    setError(null)
    // Si ya hay plazo registrado se edita por fecha; si no, la vía
    // natural es inicio + duración (el sistema calcula la fecha).
    setModo(finInicial ? 'fecha' : 'duracion')
    setDuracion(
      fechaInicial && finInicial
        ? String(diasDuracionPlazo(fechaInicial, finInicial, modalidad))
        : '',
    )
  }
  if (!open && abierta) setAbierta(false)

  const infoModalidad = modalidadDiasInfo(modalidad)

  // === Modo duración: fecha de terminación calculada en vivo ===
  // Solo requiere inicio + cantidad de días válida.
  const duracionNum = Number(duracion)
  const duracionValida =
    duracion.trim() !== '' && Number.isFinite(duracionNum) && duracionNum >= 1
  const finCalculado =
    modo === 'duracion' && inicio && duracionValida
      ? calcularFechaFinDesdeDuracion(new Date(`${inicio}T00:00:00Z`), duracionNum, modalidad)
      : null
  const finCalculadoISO = finCalculado ? finCalculado.toISOString().slice(0, 10) : null

  // === Modo fecha: duración equivalente (informativa) ===
  const duracionEquivalente =
    modo === 'fecha' && inicio && fin && fin > inicio
      ? diasDuracionPlazo(inicio, fin, modalidad)
      : null

  const validar = (): string | null => {
    if (modo === 'fecha') {
      if (inicio && fin && fin < inicio) {
        return 'La fecha de terminación no puede ser anterior a la fecha de inicio.'
      }
      return null
    }
    // Modo duración: exige inicio y una duración coherente.
    if (!inicio) {
      return 'Para calcular la fecha de terminación registre primero la fecha de inicio.'
    }
    if (!duracionValida) {
      return 'Indique la duración del plazo en días (número entero mayor o igual que 1).'
    }
    if (!Number.isInteger(duracionNum)) {
      return 'La duración debe ser un número entero de días.'
    }
    return null
  }

  const guardar = async () => {
    const err = validar()
    if (err) {
      setError(err)
      return
    }
    // En modo duración, el sistema calcula la fecha de terminación
    // (dominio) y se guarda como el plazo del objeto.
    const finAGuardar = modo === 'duracion' ? finCalculadoISO : fin
    await onGuardar(inicio || null, finAGuardar || null)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cronograma de ejecución</DialogTitle>
          <DialogDescription>
            Registre la fecha de inicio del objeto de obra y defina el plazo por{' '}
            <strong>fecha de terminación</strong> o por <strong>duración en días</strong>{' '}
            — el sistema calcula la terminación según el conteo de días activo (
            {infoModalidad.etiqueta.toLowerCase()}). La obra consolida automáticamente
            estas fechas.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* === Fecha de inicio (común a ambos modos) === */}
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

          {/* === Conmutador de modo (v1.23.0) === */}
          <div className="space-y-1.5">
            <Label>¿Cómo define la terminación?</Label>
            <div
              className="grid grid-cols-2 gap-1 rounded-lg border border-border/70 bg-muted/30 p-1"
              role="tablist"
              aria-label="Modo de definición del plazo"
            >
              <button
                type="button"
                role="tab"
                aria-selected={modo === 'fecha'}
                onClick={() => {
                  setModo('fecha')
                  setError(null)
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  modo === 'fecha'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
                )}
              >
                <Calendar className="h-3.5 w-3.5" />
                Fecha directa
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modo === 'duracion'}
                onClick={() => {
                  setModo('duracion')
                  setError(null)
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  modo === 'duracion'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
                )}
              >
                <Timer className="h-3.5 w-3.5" />
                Duración en días
              </button>
            </div>
          </div>

          {modo === 'fecha' ? (
            /* === Modo fecha: input directo + duración equivalente === */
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
              {duracionEquivalente !== null && (
                <p className="text-xs text-muted-foreground">
                  Equivale a <span className="font-semibold text-foreground">{duracionEquivalente} {' '}
                  {infoModalidad.unidadPlural}</span> de ejecución desde el inicio.
                </p>
              )}
            </div>
          ) : (
            /* === Modo duración: días + terminación calculada === */
            <div className="space-y-2">
              <div className="space-y-1.5">
                <Label htmlFor="crono-duracion">
                  Duración del plazo ({infoModalidad.unidadPlural})
                </Label>
                <div className="relative">
                  <Timer className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    id="crono-duracion"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    placeholder="180"
                    value={duracion}
                    onChange={(e) => {
                      setDuracion(e.target.value)
                      setError(null)
                    }}
                    className="pl-9"
                  />
                </div>
              </div>

              {/* Vista previa de la terminación calculada (dominio). */}
              <div
                className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm"
                aria-live="polite"
              >
                {finCalculadoISO ? (
                  <>
                    <p className="flex items-center gap-2">
                      <CalendarRange className="h-4 w-4 text-primary flex-shrink-0" />
                      <span>
                        Terminación calculada:{' '}
                        <strong className="text-foreground">
                          {formatFechaUTC(finCalculadoISO)}
                        </strong>
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {Math.floor(duracionNum)} {infoModalidad.unidadPlural} contados desde el{' '}
                      {formatFechaUTC(inicio)} bajo «{infoModalidad.etiqueta}». El plazo se
                      guardará con esta fecha.
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {inicio
                      ? 'Indique la duración para calcular la fecha de terminación.'
                      : 'Registre primero la fecha de inicio para calcular la terminación.'}
                  </p>
                )}
              </div>
            </div>
          )}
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
  /** Modalidad de conteo de días (v1.21.0) para la vista previa. */
  modalidad: ModalidadDiasPlazo
  onConfirmar: (fechaFinReal: string) => Promise<void>
}

function DialogoTerminarObjeto({
  open,
  onOpenChange,
  cargando,
  fechaFin,
  modalidad,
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
  // Usa la MISMA lógica del dominio (misma modalidad de conteo) que
  // verá el usuario al confirmar: una sola fuente de verdad.
  const preview = fechaFin && fechaReal
    ? `El objeto quedará registrado así: ${calcularEstadoCronograma(
        { fechaInicio: null, fechaFin, terminada: true, fechaFinReal: fechaReal },
        undefined,
        'objeto',
        modalidad,
      ).descripcion}`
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
            terminación. Se comparará contra el plazo para determinar el
            cumplimiento; los adelantos y atrasos se cuentan en{' '}
            {modalidadDiasInfo(modalidad).unidadPlural}.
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
