// ===================================================================
// COMPONENTE: Detalle de Obra (lista de objetos con resumen financiero)
// ===================================================================
// Muestra la información de una obra y la lista de objetos de obra
// asociados al ejercicio contable activo. Permite:
// - Crear nuevo objeto (botón "Nuevo objeto")
// - Editar un objeto (icono lápiz)
// - Eliminar un objeto (icono papelera)
//
// Cada objeto muestra su RESUMEN FINANCIERO:
// - Valor Total Contratado = contrato inicial + suplementos
// - Diferencia contra Plan = plan - total contratado
//   * Positivo → texto azul
//   * Negativo → texto rojo
//
// Aislamiento: los objetos mostrados son SOLO los del ejercicio activo.
// ===================================================================

'use client'

import { useState, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Building2,
  Hotel,
  BedDouble,
  Layers,
  FileText,
  HardHat,
  CalendarRange,
  History,
  TrendingUp,
  TrendingDown,
  Wallet,
  Calculator,
  ChevronDown,
  Repeat,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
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
import { useAuthViewModel } from '../../viewmodels/auth.viewmodel'
import { useObras } from '../../viewmodels/obras.viewmodel'
import {
  useObjetosObra,
  useCrearObjeto,
  useActualizarObjeto,
  useEliminarObjeto,
  useMarcarContinuidad,
} from '../../viewmodels/objetos.viewmodel'
import {
  formatTiempoRelativo,
  formatFechaHoraLocal,
} from '../../../lib/format'
import { ObjetoFormDialog } from './objeto-form-dialog'
import { CronogramaObraSeccion } from './cronograma-seccion'
import { CronogramaRadarSeccion } from './cronograma-radar-seccion'
import { ControlObraSeccion } from './control-obra-seccion'
import { LineaTiempoSeccion } from './linea-tiempo-seccion'
import { EscenarioPreciosSeccion } from './escenario-precios-seccion'
import { HabitacionesFueraOrdenSeccion } from './habitaciones-fuera-orden-seccion'
import { DialogoContinuidad } from './dialogo-continuidad'
import { GlowBadge } from '../ui-futurista'
import {
  calcularEstadoCronograma,
  etiquetaCompacta,
} from '../../../domain/cronograma'
import { useModalidadDias } from '../../hooks/use-modalidad-dias'
import { PorcentajeCertificado } from '../compartidos/porcentaje-certificado'
import { toast } from 'sonner'

interface ObraDetalleProps {
  obraId: string
  onVolver: () => void
  /** Callback al hacer clic en un objeto → navega a la vista de detalle. */
  onSeleccionarObjeto: (objetoId: string) => void
  /** Intenta adquirir bloqueo antes de editar. Devuelve true si se puede editar. */
  onIntentarEditar?: (obraNombre: string) => Promise<boolean>
}

/**
 * Formatea un número como moneda CUP.
 * Ej: 1234567.89 → "1,234,567.89 CUP"
 */
function formatCUP(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor) + ' CUP'
}

/**
 * Formatea sin el sufijo CUP (para tablas compactas).
 */
function formatNumero(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor)
}

export function ObraDetalle({ obraId, onVolver, onSeleccionarObjeto, onIntentarEditar }: ObraDetalleProps) {
  const { sesion } = useAuthViewModel()
  const { data: obras = [] } = useObras()
  const { data: objetos = [], isLoading } = useObjetosObra(obraId)
  const crearObjeto = useCrearObjeto()
  const actualizarObjeto = useActualizarObjeto(obraId)
  const eliminarObjeto = useEliminarObjeto(obraId)
  // v1.42.0 — pase de objeto de continuidad al siguiente ejercicio.
  const marcarContinuidad = useMarcarContinuidad(obraId)
  const [objetoContinuidad, setObjetoContinuidad] = useState<{
    id: string
    nombre: string
  } | null>(null)

  const [modalCrear, setModalCrear] = useState(false)
  const [objetoEditar, setObjetoEditar] = useState<{
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    valorContratoInicial?: number | null
    suplemento1?: number | null
    suplemento2?: number | null
    suplemento3?: number | null
    suplemento4?: number | null
  } | null>(null)
  const [objetoEliminar, setObjetoEliminar] = useState<{
    id: string
    nombre: string
  } | null>(null)

  if (!sesion) return null

  const obra = obras.find((o) => o.id === obraId)

  if (!obra) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Obra no encontrada.</p>
        <Button variant="outline" onClick={onVolver} className="mt-4">
          Volver a obras
        </Button>
      </div>
    )
  }

  // Calcular totales del resumen financiero (sumando todos los objetos).
  const totales = objetos.reduce(
    (acc, o) => {
      if (o.valorTotalContratado !== null) acc.totalContratado += o.valorTotalContratado
      acc.totalCertificado += o.totalCertificado
      if (o.pendientePorFacturar !== null) acc.totalPendiente += o.pendientePorFacturar
      return acc
    },
    { totalContratado: 0, totalCertificado: 0, totalPendiente: 0 },
  )

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Encabezado con botón volver */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Button
          variant="ghost"
          size="sm"
          onClick={onVolver}
          className="mb-4 -ml-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver a obras
        </Button>

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Hotel className="h-7 w-7 text-primary" />
            </div>
            <div className="min-w-0">
              {/* === NOMBRE DE LA OBRA ===
                  Tipografía diferenciada: font-display (Space Grotesk),
                  mayor tamaño (text-3xl sm:text-4xl), color primary
                  (ámbar) para alto contraste vs. los datos. */}
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-primary mb-2 break-words">
                {obra.nombre}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" />
                  {obra.instalacionHotelera}
                </span>
                <span className="text-border">·</span>
                <span>{obra.cadenaHotelera}</span>
                <span className="text-border">·</span>
                <span className="flex items-center gap-1">
                  <BedDouble className="h-3.5 w-3.5" />
                  {obra.habitacionesTotales} hab.
                </span>
                {/* v1.42.0: habitaciones fuera de orden ahora (chip
                    informativo; el registro vive en la sección
                    dedicada del detalle). */}
                {obra.habitacionesFueraOrden > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                    {obra.habitacionesFueraOrden} fuera de orden
                  </span>
                )}
              </div>
            </div>
          </div>

          <Button onClick={async () => {
            if (onIntentarEditar) {
              const puede = await onIntentarEditar(obra.nombre)
              if (!puede) return
            }
            setModalCrear(true)
          }} className="h-11 self-start">
            <Plus className="mr-2 h-4 w-4" />
            Nuevo objeto
          </Button>
        </div>
      </motion.div>

      {/* Banner de aviso: aislamiento por ejercicio */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 flex items-center gap-3"
      >
        <CalendarRange className="h-5 w-5 text-primary flex-shrink-0" />
        <div className="text-sm">
          <p className="font-medium">
            Obra global · objetos del ejercicio <strong>{sesion.ejercicioAnio}</strong>
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            La obra se registra una sola vez y es visible en todos los años;
            los objetos de obra sí son específicos de cada ejercicio. Cambie
            el ejercicio en la barra superior para ver objetos de otros años.
          </p>
        </div>
      </motion.div>

      {/* === Habitaciones fuera de orden (v1.42.0) ===
          Registro a nivel de obra: habitaciones (o grupos), motivo y
          responsabilidad (cadena hotelera vs. entidad inversionista). */}
      <HabitacionesFueraOrdenSeccion
        obraId={obraId}
        habitacionesTotales={obra.habitacionesTotales}
      />

      {/* === Cronograma de la obra (v1.19.0) ===
          CONSOLIDADO en solo lectura a partir de las fechas
          registradas en los objetos de obra: inicio = la más
          antigua, terminación = la más lejana, terminada cuando
          todos los objetos lo están. Se edita en cada objeto. */}
      <CronogramaObraSeccion cronograma={obra.cronograma} />

      {/* === Radar del cronograma de actividades (v1.34.0) ===
          TODOS los cronogramas de actividades de la obra en un solo
          vistazo: semáforo por objeto (crítico/atención/ok), avance
          físico global, fin pronosticado contra el plazo y alertas.
          Clic en un objeto → su detalle (donde vive el cronograma). */}
      <CronogramaRadarSeccion obraId={obraId} onAbrirObjeto={onSeleccionarObjeto} />

      {/* === Presupuesto y Certificaciones (F-E.3 · FD-2) ===
          El control presupuestario del módulo del inversionista,
          visible DENTRO de la obra de gestión: contratado vs
          certificado, % de ejecución, saldos por código RC, alertas
          al 90 % y tope del concepto 17 (match por número de
          contrato). La sección se autodesmonta sin FD-2. */}
      <ControlObraSeccion obraId={obraId} />

      {/* === Línea de tiempo unificada (F-E.4 · FD-10) ===
          El cronograma CPM (inicios/fines reales, hitos) junto a las
          anotaciones del Libro de Obra (Res. 742/2000) de cada
          expediente, en UNA cronología por obra. Se autodesmonta sin
          FD-10. */}
      <LineaTiempoSeccion obraId={obraId} />

      {/* === Escenario de precios what-if (F-E.5 · FD-11) ===
          Recálculo de las partidas contra los precios oficiales
          vigentes para simular suplementos/reajustes. Efímero; se
          autodesmonta sin FD-11. */}
      <EscenarioPreciosSeccion obraId={obraId} />

      {/* === Resumen financiero consolidado (solo si hay objetos) === */}
      {objetos.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <Calculator className="h-5 w-5 text-accent" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  Total Contratado
                </p>
                <p className="font-display text-lg font-bold truncate">
                  {formatCUP(totales.totalContratado)}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Wallet className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  Total Certificado
                </p>
                <div className="flex items-center gap-2 min-w-0">
                  <p className="font-display text-lg font-bold truncate">
                    {formatCUP(totales.totalCertificado)}
                  </p>
                  {/* v1.24.0: pequeño diálogo con el % real sobre el
                      valor contratado (hover o foco/tap en la píldora). */}
                  <PorcentajeCertificado
                    totalCertificado={totales.totalCertificado}
                    valorContratado={totales.totalContratado || null}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div
                className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                  totales.totalPendiente >= 0
                    ? 'bg-blue-500/10'
                    : 'bg-destructive/10'
                }`}
              >
                {totales.totalPendiente >= 0 ? (
                  <TrendingUp className="h-5 w-5 text-blue-500" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-destructive" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  Pendiente por Facturar
                </p>
                <p
                  className={`font-display text-lg font-bold truncate ${
                    totales.totalPendiente >= 0
                      ? 'text-blue-500'
                      : 'text-destructive'
                  }`}
                >
                  {formatCUP(totales.totalPendiente)}
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Lista de objetos */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" />
                Objetos de obra
              </CardTitle>
              <CardDescription>
                {objetos.length === 0
                  ? 'No hay objetos registrados para este ejercicio.'
                  : `${objetos.length} objeto(s) en el ejercicio ${sesion.ejercicioAnio}`}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : objetos.length === 0 ? (
            <div className="text-center py-12">
              <Layers className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground mb-4">
                No hay objetos de obra para el ejercicio {sesion.ejercicioAnio}.
              </p>
              <p className="text-xs text-muted-foreground mb-6">
                Los objetos son donde se llevan las estadísticas: constructor,
                contrato, valores y suplementos.
              </p>
              <Button onClick={async () => {
                if (onIntentarEditar) {
                  const puede = await onIntentarEditar(obra.nombre)
                  if (!puede) return
                }
                setModalCrear(true)
              }}>
                <Plus className="mr-2 h-4 w-4" />
                Crear primer objeto
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {objetos.map((objeto) => (
                <ObjetoCard
                  key={objeto.id}
                  objeto={objeto}
                  onAbrirDetalle={() => onSeleccionarObjeto(objeto.id)}
                  onEditar={async () => {
                    if (onIntentarEditar) {
                      const puede = await onIntentarEditar(obra.nombre)
                      if (!puede) return
                    }
                    setObjetoEditar({
                      id: objeto.id,
                      nombre: objeto.nombre,
                      constructorContratado: objeto.constructorContratado,
                      numeroContrato: objeto.numeroContrato,
                      valorContratoInicial: objeto.valorContratoInicial,
                      suplemento1: objeto.suplemento1,
                      suplemento2: objeto.suplemento2,
                      suplemento3: objeto.suplemento3,
                      suplemento4: objeto.suplemento4,
                    })
                  }}
                  onEliminar={async () => {
                    if (onIntentarEditar) {
                      const puede = await onIntentarEditar(obra.nombre)
                      if (!puede) return
                    }
                    setObjetoEliminar({
                      id: objeto.id,
                      nombre: objeto.nombre,
                    })
                  }}
                  onMarcarContinuidad={async () => {
                    if (onIntentarEditar) {
                      const puede = await onIntentarEditar(obra.nombre)
                      if (!puede) return
                    }
                    setObjetoContinuidad({
                      id: objeto.id,
                      nombre: objeto.nombre,
                    })
                  }}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal: Crear objeto */}
      <ObjetoFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crearObjeto.isPending}
        contexto={{
          nombreObra: obra.nombre,
          ejercicioAnio: sesion.ejercicioAnio,
        }}
        onGuardar={async (input) => {
          try {
            await crearObjeto.mutateAsync({ obraId, ...input })
            toast.success(`Objeto "${input.nombre}" creado en ${sesion.ejercicioAnio}`)
            setModalCrear(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al crear objeto',
            )
          }
        }}
      />

      {/* Modal: Editar objeto */}
      {objetoEditar && (
        <ObjetoFormDialog
          open
          onOpenChange={(open) => !open && setObjetoEditar(null)}
          cargando={actualizarObjeto.isPending}
          objetoInicial={objetoEditar}
          contexto={{
            nombreObra: obra.nombre,
            ejercicioAnio: sesion.ejercicioAnio,
          }}
          onGuardar={async (input) => {
            try {
              await actualizarObjeto.mutateAsync({ id: objetoEditar.id, ...input })
              toast.success('Objeto actualizado')
              setObjetoEditar(null)
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : 'Error al actualizar objeto',
              )
            }
          }}
        />
      )}

      {/* Diálogo: pasar objeto de continuidad al siguiente
          ejercicio (v1.42.0) — copia tal como está creado con
          estadísticas en cero; el original queda marcado. */}
      <DialogoContinuidad
        open={!!objetoContinuidad}
        onOpenChange={(open) => !open && setObjetoContinuidad(null)}
        objetoNombre={objetoContinuidad?.nombre ?? ''}
        anioActual={sesion.ejercicioAnio ?? new Date().getFullYear()}
        cargando={marcarContinuidad.isPending}
        onConfirmar={async (ejercicioDestinoId) => {
          if (!objetoContinuidad) return
          try {
            const resultado = await marcarContinuidad.mutateAsync({
              objetoId: objetoContinuidad.id,
              ejercicioDestinoId,
            })
            toast.success(`Objeto pasado al ejercicio ${resultado.anioDestino}`, {
              description: resultado.mensaje,
              duration: 8000,
            })
            setObjetoContinuidad(null)
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : 'Error al pasar el objeto',
            )
          }
        }}
      />

      {/* Confirmar eliminación de objeto */}
      <AlertDialog
        open={!!objetoEliminar}
        onOpenChange={(open) => !open && setObjetoEliminar(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar objeto de obra?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará el objeto <strong>{objetoEliminar?.nombre}</strong>{' '}
              del ejercicio {sesion.ejercicioAnio}. Esta acción no afecta a
              objetos de otros ejercicios.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!objetoEliminar) return
                try {
                  await eliminarObjeto.mutateAsync(objetoEliminar.id)
                  toast.success('Objeto eliminado')
                  setObjetoEliminar(null)
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : 'Error al eliminar objeto',
                  )
                }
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

// ===================================================================
// Subcomponente: Tarjeta de un objeto con su resumen financiero
// ===================================================================

interface ObjetoCardProps {
  objeto: {
    id: string
    nombre: string
    constructorContratado: string
    numeroContrato: string
    valorContratoInicial: number | null
    suplemento1: number | null
    suplemento2: number | null
    suplemento3: number | null
    suplemento4: number | null
    valorTotalContratado: number | null
    totalCertificado: number
    pendientePorFacturar: number | null
    nombreResponsable: string
    // v1.39.0 — "Última edición" en la tarjeta del objeto (updatedAt
    // es el fallback de fecha para filas legadas sin sello).
    nombreUltimaEdicion: string | null
    ultimaEdicionEn: string | null
    updatedAt: string
    ejercicioAnio: number
    // v1.42.0 — continuidad: badges en la tarjeta + acción de pase.
    continuidad: boolean
    pasoAEjercicioAnio: number | null
    continuidadDeAnio: number | null
    // Cronograma de ejecución (v1.19.0).
    fechaInicio: string | null
    fechaFin: string | null
    terminada: boolean
    fechaFinReal: string | null
  }
  onAbrirDetalle: () => void
  onEditar: () => void
  onEliminar: () => void
  /** v1.42.0: abrir el diálogo de pase al siguiente ejercicio. */
  onMarcarContinuidad?: () => void
}

const ObjetoCard = memo(function ObjetoCard({ objeto, onAbrirDetalle, onEditar, onEliminar, onMarcarContinuidad }: ObjetoCardProps) {
  // Estado local: ¿está la tarjeta expandida mostrando los datos financieros?
  const [expandido, setExpandido] = useState(false)

  // Modalidad de conteo de plazos (v1.21.0): la misma preferencia
  // global del cronograma (selector en la sección de la obra).
  const { modalidad } = useModalidadDias()

  // Determinar si el pendiente es positivo (azul) o negativo (rojo).
  // null = no se puede calcular (faltan datos).
  const pendientePositivo =
    objeto.pendientePorFacturar !== null && objeto.pendientePorFacturar >= 0
  const pendienteNegativo =
    objeto.pendientePorFacturar !== null && objeto.pendientePorFacturar < 0

  // Determinar color del indicador compacto de pendiente (en el header).
  const colorPendiente = pendientePositivo
    ? 'text-blue-500'
    : pendienteNegativo
    ? 'text-destructive'
    : 'text-muted-foreground'

  // Badge del cronograma del objeto (v1.19.0): solo si tiene plazo
  // o está marcado como terminado (evita ruido con "Sin plazo").
  const tieneCronograma = Boolean(objeto.fechaFin || objeto.terminada)
  const infoCronograma = tieneCronograma
    ? calcularEstadoCronograma(objeto, undefined, 'objeto', modalidad)
    : null

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="group rounded-xl border border-border hover:border-primary/40 hover:shadow-md transition-all overflow-hidden bg-card"
    >
      {/* === HEADER (siempre visible) ===
          Contiene: icono, nombre, datos básicos, badge de diferencia,
          indicador de expandir, y botones de acción.

          El header es lo único visible cuando la tarjeta está colapsada.
          Click en el header (excepto en botones) → toggle expand.
      */}
      <div
        className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 cursor-pointer"
        onClick={(e) => {
          // Evitar toggle si el clic fue en los botones de acción.
          const target = e.target as HTMLElement
          if (target.closest('[data-action-buttons]')) return
          setExpandido((v) => !v)
        }}
      >
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center flex-shrink-0 group-hover:bg-accent/20 transition-colors">
            <HardHat className="h-5 w-5 text-accent" />
          </div>
          <div className="min-w-0 flex-1">
            {/* === TÍTULO DEL OBJETO ===
                Tipografía diferenciada: font-display, mayor tamaño,
                color foreground con alto contraste. */}
            <h3 className="font-display text-lg font-bold text-foreground truncate group-hover:text-primary transition-colors">
              {objeto.nombre}
            </h3>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <HardHat className="h-3 w-3" />
                {objeto.constructorContratado}
              </span>
              <span className="text-border">·</span>
              <span className="flex items-center gap-1 font-mono">
                <FileText className="h-3 w-3" />
                {objeto.numeroContrato}
              </span>
              <span className="text-border">·</span>
              {/* v1.39.0 — "Última edición": sustituye al antiguo
                  "Por {responsable}". Filas legadas sin sello muestran el
                  fallback (responsable + última actualización). */}
              <span
                className="flex items-center gap-1"
                title={`Última edición: ${
                  objeto.nombreUltimaEdicion ?? objeto.nombreResponsable
                } · ${formatFechaHoraLocal(objeto.ultimaEdicionEn ?? objeto.updatedAt)}`}
              >
                <History className="h-3 w-3" />
                {objeto.nombreUltimaEdicion ?? objeto.nombreResponsable} ·{' '}
                {formatTiempoRelativo(objeto.ultimaEdicionEn ?? objeto.updatedAt)}
              </span>
            </div>
          </div>
        </div>

        {/* Lado derecho: badge compacto de pendiente + indicador + acciones */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Badge compacto de pendiente (siempre visible, indica el estado financiero) */}
          {objeto.pendientePorFacturar !== null ? (
            <div
              className={`hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono font-semibold ${
                pendientePositivo
                  ? 'bg-blue-500/10 text-blue-500'
                  : 'bg-destructive/10 text-destructive'
              }`}
              title={
                pendientePositivo
                  ? 'Pendiente por facturar (positivo)'
                  : 'Facturado en exceso (negativo)'
              }
            >
              {pendientePositivo ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {formatCUP(objeto.pendientePorFacturar)}
            </div>
          ) : (
            <div
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-muted-foreground bg-muted/40"
              title="Faltan datos para calcular el pendiente"
            >
              <Wallet className="h-3 w-3" />
              —
            </div>
          )}

          {infoCronograma && (
            <span title={infoCronograma.descripcion} className="hidden sm:inline-flex">
              <GlowBadge variant={infoCronograma.variante}>
                {etiquetaCompacta(infoCronograma)}
              </GlowBadge>
            </span>
          )}

          <Badge variant="outline" className="text-[10px]">
            {objeto.ejercicioAnio}
          </Badge>

          {/* v1.42.0 — badges de continuidad:
              - original marcado: «De continuidad → {año}»
              - copia: «Continuidad de {año}» */}
          {objeto.continuidad && objeto.pasoAEjercicioAnio && (
            <Badge
              variant="outline"
              className="text-[10px] border-primary/40 bg-primary/10 text-primary whitespace-nowrap"
              title={`Pasado al ejercicio ${objeto.pasoAEjercicioAnio}: la copia nació con estadísticas en cero`}
            >
              <Repeat className="mr-1 h-3 w-3" />
              → {objeto.pasoAEjercicioAnio}
            </Badge>
          )}
          {!objeto.continuidad && objeto.continuidadDeAnio && (
            <Badge
              variant="outline"
              className="text-[10px] border-emerald-500/40 bg-emerald-500/10 text-emerald-500 whitespace-nowrap"
              title={`Objeto de continuidad proveniente de ${objeto.continuidadDeAnio}: las estadísticas de ese año quedaron en el original`}
            >
              <Repeat className="mr-1 h-3 w-3" />
              Continuidad de {objeto.continuidadDeAnio}
            </Badge>
          )}

          {/* Botones de acción: data-action-buttons permite al onClick
              del header detectar que el clic fue aquí y no toggle. */}
          <div
            data-action-buttons
            className="flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {expandido && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={onAbrirDetalle}
                title="Ver detalle completo del objeto"
              >
                <FileText className="h-3.5 w-3.5" />
                Ver detalle
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onEditar}
              title="Editar objeto"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            {/* v1.42.0 — pasar el objeto de continuidad al siguiente
                ejercicio (solo en el original aún no pasado). */}
            {!objeto.continuidad && onMarcarContinuidad && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-primary hover:text-primary"
                onClick={onMarcarContinuidad}
                title="Marcar de continuidad y pasar al siguiente ejercicio (estadísticas en cero)"
              >
                <Repeat className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              onClick={onEliminar}
              title="Eliminar objeto"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          {/* Indicador de expandir/colapsar */}
          <motion.div
            animate={{ rotate: expandido ? 180 : 0 }}
            transition={{ duration: 0.2 }}
            className="flex-shrink-0"
          >
            <ChevronDown className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
          </motion.div>
        </div>
      </div>

      {/* === SECCIÓN FINANCIERA (colapsable) ===
          Se muestra solo cuando `expandido` es true.
          AnimatePresence + motion.div para animación suave de altura.
      */}
      <AnimatePresence initial={false}>
        {expandido && (
          <motion.div
            key="financiero"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div
              className="p-4 pt-0 space-y-4 border-t border-border"
              onClick={(e) => e.stopPropagation()}
            >
              {/* --- Bloque 1: Contrato Inicial --- */}
              <div className="pt-4">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
                  Contrato
                </p>
                <div className="rounded-lg border border-border bg-card/40 px-3 py-2.5">
                  <div className="flex items-center gap-2 mb-1">
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      Contrato Inicial
                    </p>
                  </div>
                  <p className="text-base font-display font-bold font-mono">
                    {formatCUP(objeto.valorContratoInicial)}
                  </p>
                </div>
              </div>

              {/* --- Bloque 2: Suplementos --- */}
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
                  Suplementos
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <SuplementoItem label="Suplemento 1" valor={objeto.suplemento1} />
                  <SuplementoItem label="Suplemento 2" valor={objeto.suplemento2} />
                  <SuplementoItem label="Suplemento 3" valor={objeto.suplemento3} />
                  <SuplementoItem label="Suplemento 4" valor={objeto.suplemento4} />
                </div>
              </div>

              {/* --- Separador visual antes del resumen --- */}
              <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />

              {/* --- Bloque 3: Resumen (Total Contratado + Total Certificado + Pendiente) --- */}
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
                  Resumen financiero
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-lg bg-accent/10 border border-accent/20 px-3 py-2.5">
                    <div className="flex items-center gap-2 mb-1">
                      <Calculator className="h-3.5 w-3.5 text-accent" />
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        Total Contratado
                      </p>
                    </div>
                    <p className="text-base font-display font-bold text-foreground">
                      {formatCUP(objeto.valorTotalContratado)}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Contrato inicial + suplementos
                    </p>
                  </div>

                  <div className="rounded-lg bg-muted/30 border border-border/60 px-3 py-2.5">
                    <div className="flex items-center gap-2 mb-1">
                      <Wallet className="h-3.5 w-3.5 text-primary" />
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        Total Certificado
                      </p>
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="text-base font-display font-bold text-foreground truncate">
                        {formatCUP(objeto.totalCertificado)}
                      </p>
                      {/* v1.24.0: % real sobre el valor contratado. */}
                      <PorcentajeCertificado
                        totalCertificado={objeto.totalCertificado}
                        valorContratado={objeto.valorTotalContratado}
                      />
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Certificaciones de obra
                    </p>
                  </div>

                  <div
                    className={`rounded-lg border px-3 py-2.5 ${
                      pendientePositivo
                        ? 'bg-blue-500/10 border-blue-500/30'
                        : pendienteNegativo
                        ? 'bg-destructive/10 border-destructive/30'
                        : 'bg-muted/40 border-border'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {pendientePositivo ? (
                        <TrendingUp className="h-3.5 w-3.5 text-blue-500" />
                      ) : pendienteNegativo ? (
                        <TrendingDown className="h-3.5 w-3.5 text-destructive" />
                      ) : (
                        <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        Pendiente por Facturar
                      </p>
                    </div>
                    <p
                      className={`text-base font-display font-bold ${
                        pendientePositivo
                          ? 'text-blue-500'
                          : pendienteNegativo
                          ? 'text-destructive'
                          : 'text-foreground'
                      }`}
                    >
                      {formatCUP(objeto.pendientePorFacturar)}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {pendientePositivo && 'Pendiente por facturar'}
                      {pendienteNegativo && 'Facturado en exceso'}
                      {objeto.pendientePorFacturar === null && 'Faltan datos para calcular'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === Footer con pendiente (sin flecha — la tarjeta es clickeable) */}
      {!expandido && (
        <div
          className="px-4 py-2 border-t border-border/50 bg-muted/10 flex items-center justify-between text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-muted-foreground">
            {objeto.pendientePorFacturar !== null ? (
              <>
                Pendiente:{' '}
                <span className={`font-mono font-semibold ${colorPendiente}`}>
                  {formatCUP(objeto.pendientePorFacturar)}
                </span>
              </>
            ) : (
              'Sin datos financieros completos'
            )}
          </span>
          <span className="text-[10px] text-muted-foreground/60">
            Click para expandir
          </span>
        </div>
      )}
    </motion.div>
  )
})

// ===================================================================
// Sub-subcomponente: item individual de suplemento (compacto)
// ===================================================================

function SuplementoItem({
  label,
  valor,
}: {
  label: string
  valor: number | null
}) {
  return (
    <div className="rounded-md bg-muted/30 border border-border/60 px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-0.5">
        {label}
      </p>
      <p className="text-sm font-semibold font-mono">
        {formatNumero(valor)}
      </p>
    </div>
  )
}

