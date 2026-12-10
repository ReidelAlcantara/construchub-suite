// ===================================================================
// COMPONENTE: Detalle de Objeto de Obra (vista completa)
// ===================================================================
// Vista de pantalla completa que muestra toda la información de un
// objeto de obra: datos básicos, cronograma de ejecución (v1.19.0),
// valores financieros, resumen con cálculos y certificaciones.
//
// Se accede al hacer clic en un ObjetoCard desde el detalle de obra.
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Pencil,
  Trash2,
  HardHat,
  FileText,
  CalendarRange,
  User,
  TrendingUp,
  TrendingDown,
  Wallet,
  Download,
  Calculator,
  Building2,
  Hotel,
  BedDouble,
  Layers,
  Plus,
  Minus,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import { useCertificaciones } from '@/presentation/viewmodels/presupuestos.viewmodel'
import { useQueryClient } from '@tanstack/react-query'
import {
  useObjetosObra,
  useActualizarObjeto,
  useActualizarCronogramaObjeto,
  useEliminarObjeto,
} from '@/presentation/viewmodels/objetos.viewmodel'
import { ObjetoFormDialog } from './objeto-form-dialog'
import { CertificacionesSeccion } from './certificaciones-seccion'
import { AreasEstructuraPanel } from './areas-estructura-panel'
import { CronogramaObjetoSeccion } from './cronograma-seccion'
import { PanelCronogramaActividades } from './cronograma-actividades/panel-cronograma-actividades'
import { InformeEjecucionPanel } from './informe-ejecucion-panel'
import { ExpedienteEstadoCard } from './expediente-estado-card'
import { PorcentajeCertificado } from '@/presentation/components/compartidos/porcentaje-certificado'
import { exportarObjetoPDF } from './export-pdf'
import { toast } from 'sonner'

interface ObjetoDetalleProps {
  obraId: string
  objetoId: string
  onVolver: () => void
  /** Avisar al padre que el objeto fue eliminado (para navegar atrás). */
  onEliminado?: () => void
  /** Ver informe completo del objeto. */
  onVerInforme?: () => void
}

/**
 * Formatea un número como moneda CUP con separadores de miles.
 */
function formatCUP(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor) + ' CUP'
}

/**
 * Formatea sin el sufijo CUP.
 */
function formatNumero(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor)
}

export function ObjetoDetalle({
  obraId,
  objetoId,
  onVolver,
  onEliminado,
  onVerInforme,
}: ObjetoDetalleProps) {
  const { sesion } = useAuthViewModel()
  const { data: obras = [] } = useObras()
  const { data: objetos = [] } = useObjetosObra(obraId)
  const { data: certificacionesTodas = [] } = useCertificaciones()
  const actualizarObjeto = useActualizarObjeto(obraId)
  const eliminarObjeto = useEliminarObjeto(obraId)
  // v1.29.0: el cronograma de ACTIVIDADES puede ENSANCHAR el plazo
  // del objeto (sus fechas de ejecución) — misma vía que usa la
  // sección del cronograma de ejecución (PATCH /api/objetos/:id/cronograma).
  const actualizarCronogramaObjeto = useActualizarCronogramaObjeto(obraId)
  const queryClient = useQueryClient()

  // Estado local para modales de editar y eliminar.
  const [modalEditar, setModalEditar] = useState(false)
  const [modalEliminar, setModalEliminar] = useState(false)
  const [mostrarDialogoSobregiro, setMostrarDialogoSobregiro] = useState(false)

  if (!sesion) return null

  // Buscar la obra y el objeto.
  const obra = obras.find((o) => o.id === obraId)
  const objeto = objetos.find((o) => o.id === objetoId)

  if (!obra || !objeto) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Objeto de obra no encontrado.</p>
        <Button variant="outline" onClick={onVolver} className="mt-4">
          Volver
        </Button>
      </div>
    )
  }

  // Determinar color del pendiente por facturar.
  const pendientePositivo =
    objeto.pendientePorFacturar !== null && objeto.pendientePorFacturar >= 0
  const pendienteNegativo =
    objeto.pendientePorFacturar !== null && objeto.pendientePorFacturar < 0

  // Certificaciones de ESTE objeto (para el PDF del reporte).
  const certificacionesObjeto = certificacionesTodas.filter(
    (c) => c.objetoObraId === objeto.id,
  )

  // Calcular total de suplementos.
  const totalSuplementos =
    (objeto.suplemento1 ?? 0) +
    (objeto.suplemento2 ?? 0) +
    (objeto.suplemento3 ?? 0) +
    (objeto.suplemento4 ?? 0)

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* === Breadcrumb con volver === */}
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <button
          onClick={onVolver}
          className="hover:text-foreground transition-colors"
        >
          {obra.nombre}
        </button>
        <span className="text-border">/</span>
        <span className="text-foreground font-medium">Objeto</span>
      </motion.div>

      {/* === Encabezado principal === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
      >
        <div className="flex items-start gap-4 min-w-0 flex-1">
          <div className="h-16 w-16 rounded-2xl bg-accent/10 flex items-center justify-center flex-shrink-0">
            <HardHat className="h-8 w-8 text-accent" />
          </div>
          <div className="min-w-0">
            {/* === TÍTULO DEL OBJETO ===
                Tipografía diferenciada: font-display, mucho más grande,
                color de foreground con contraste alto. */}
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground mb-2 break-words">
              {objeto.nombre}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-xs">
                <CalendarRange className="h-3 w-3 mr-1" />
                Ejercicio {objeto.ejercicioAnio}
              </Badge>
              <Badge variant="secondary" className="text-xs">
                <Building2 className="h-3 w-3 mr-1" />
                {obra.cadenaHotelera}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Button
            variant="outline"
            onClick={() => {
              try {
                exportarObjetoPDF({
                  objeto: {
                    id: objeto.id,
                    nombre: objeto.nombre,
                    constructorContratado: objeto.constructorContratado,
                    numeroContrato: objeto.numeroContrato,
                    constructorNit: objeto.constructorNit,
                    entidadInversionistaNombre: objeto.entidadInversionistaNombre,
                    entidadInversionistaNit: objeto.entidadInversionistaNit,
                    valorContratoInicial: objeto.valorContratoInicial,
                    suplemento1: objeto.suplemento1,
                    suplemento2: objeto.suplemento2,
                    suplemento3: objeto.suplemento3,
                    suplemento4: objeto.suplemento4,
                    valorTotalContratado: objeto.valorTotalContratado,
                    totalCertificado: objeto.totalCertificado,
                    pendientePorFacturar: objeto.pendientePorFacturar,
                    totalPagado: certificacionesObjeto.reduce((s, c) => s + (c.pagada ? c.totalFactura : 0), 0),
                    totalPendientePago: certificacionesObjeto.reduce((s, c) => s + (c.pagada ? 0 : c.totalFactura), 0),
                    fechaInicio: objeto.fechaInicio,
                    fechaFin: objeto.fechaFin,
                    fechaFinReal: objeto.fechaFinReal,
                    terminada: objeto.terminada,
                    createdAt: objeto.createdAt,
                  },
                  obra: {
                    nombre: obra.nombre,
                    instalacionHotelera: obra.instalacionHotelera,
                    cadenaHotelera: obra.cadenaHotelera,
                    habitacionesTotales: obra.habitacionesTotales,
                  },
                  ejercicioAnio: sesion.ejercicioAnio,
                  nombreResponsable: objeto.nombreResponsable,
                  certificaciones: certificacionesObjeto.map((c) => ({
                    fecha: c.fecha,
                    mes: c.mes,
                    numeroFactura: c.numeroFactura,
                    valorCertificado: c.valorCertificado,
                    descuentoMateriales: c.descuentoMateriales,
                    totalFactura: c.totalFactura,
                    estado: c.estado,
                    pagada: c.pagada,
                  })),
                })
                toast.success('PDF generado correctamente')
              } catch (error) {
                toast.error('Error al generar PDF')
              }
            }}
            className="h-10 btn-shimmer bg-gradient-to-r from-primary to-accent text-primary-foreground"
          >
            <Download className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
          {onVerInforme && (
            <Button
              variant="outline"
              onClick={onVerInforme}
              className="h-10"
              title="Ver informe completo del objeto"
            >
              <FileText className="mr-2 h-4 w-4" />
              Ver Informe
            </Button>
          )}
          <Button variant="outline" onClick={() => setModalEditar(true)} className="h-10">
            <Pencil className="mr-2 h-4 w-4" />
            Editar
          </Button>
          <Button
            variant="outline"
            onClick={() => setModalEliminar(true)}
            className="h-10 text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Eliminar
          </Button>
        </div>
      </motion.div>

      {/* === Card: Obra a la que pertenece === */}
      {/* === NOMBRE DE LA OBRA: tipografía diferenciada === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
      >
        <Card className="bg-card/50 border-primary/20">
          <CardContent className="p-5">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-3">
              Obra a la que pertenece
            </p>
            <div className="flex items-start gap-3">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Hotel className="h-6 w-6 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                {/* === NOMBRE DE LA OBRA ===
                    Diferenciada: font-display, más grande, color primary. */}
                <h2 className="font-display text-2xl font-bold text-primary tracking-tight mb-2 break-words">
                  {obra.nombre}
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" />
                    {obra.instalacionHotelera}
                  </span>
                  <span className="text-border">·</span>
                  <span>{obra.cadenaHotelera}</span>
                  <span className="text-border">·</span>
                  <span className="flex items-center gap-1.5">
                    <BedDouble className="h-3.5 w-3.5" />
                    {obra.habitacionesTotales} hab.
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === Card: Datos del objeto === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Datos del objeto
            </CardTitle>
            <CardDescription>Información básica del contrato</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <DatoItem
                icon={HardHat}
                label="Constructor contratado"
                valor={objeto.constructorContratado}
              />
              <DatoItem
                icon={FileText}
                label="Número de contrato"
                valor={objeto.numeroContrato}
                mono
              />
              <DatoItem
                icon={User}
                label="Registrado por"
                valor={objeto.nombreResponsable}
              />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === Cronograma de ejecución del objeto (v1.19.0) ===
          Plazo (inicio/terminación), marcador de terminado y estado
          calculado: cumplió / atraso / atrasado / en término. La obra
          consolida automáticamente estas fechas con las de sus demás
          objetos. */}
      <CronogramaObjetoSeccion objeto={objeto} />

      {/* === Expediente de Obra (v1.35.0) ===
          Resumen de conformación del expediente digital del objeto
          (5 fases del proceso inversionista cubano). La gestión
          documental completa vive en el módulo Expedientes. */}
      <ExpedienteEstadoCard objetoId={objeto.id} />

      {/* === Cronograma de actividades constructivas (v1.28.0) ===
          Desglose del plazo en actividades: Gantt, físico-financiero
          (con las certificaciones del objeto), curva S y red CPM;
          importación Excel/imagen e informe de atrasos por
          días/semanas/meses. El plazo del objeto (cronograma de
          ejecución v1.19.0) viaja con el panel: TODAS las fechas de
          las actividades quedan dentro de él (v1.28.2)… y cuando un
          cronograma más largo lo necesita, el plazo se ENSANCHA
          desde aquí (v1.29.0), con el nuevo rango viajando de
          vuelta a esta vista. */}
      <PanelCronogramaActividades
        objetoId={objeto.id}
        certificaciones={certificacionesObjeto.map((c) => ({
          fecha: c.fecha,
          valor: c.valorCertificado,
        }))}
        plazoObjeto={{ inicio: objeto.fechaInicio, fin: objeto.fechaFin }}
        infoObjeto={{
          nombre: objeto.nombre,
          numeroContrato: objeto.numeroContrato,
          constructorContratado: objeto.constructorContratado,
          obraNombre: obra.nombre,
        }}
        onActualizarPlazo={async (inicio, fin) => {
          await actualizarCronogramaObjeto.mutateAsync({
            id: objeto.id,
            fechaInicio: inicio,
            fechaFin: fin,
          })
        }}
        onPlazoCambiado={() => {
          // El servidor ensanchó el plazo dentro de una operación del
          // cronograma de actividades: refrescar objeto/obra/dashboard.
          void queryClient.invalidateQueries({ queryKey: ['objetos', obraId], refetchType: 'active' })
          void queryClient.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
          void queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'active' })
        }}
      />

      {/* === Card: Valores y Suplementos === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              Valores y Suplementos
            </CardTitle>
            <CardDescription>
              Todos los valores están expresados en CUP (moneda nacional)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* --- Contrato Inicial --- */}
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-3">
                Contrato
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ValorBaseCard
                  icon={FileText}
                  label="Contrato Inicial"
                  valor={objeto.valorContratoInicial}
                />
                <ValorBaseCard
                  icon={Calculator}
                  label="Total Suplementos"
                  valor={totalSuplementos || null}
                />
              </div>
            </div>

            {/* --- Suplementos --- */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Suplementos
                </p>
                <span className="text-xs text-muted-foreground">
                  Total suplementos:{' '}
                  <span className="font-mono font-semibold text-foreground">
                    {formatCUP(totalSuplementos || null)}
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <SuplementoCard label="Suplemento 1" valor={objeto.suplemento1} />
                <SuplementoCard label="Suplemento 2" valor={objeto.suplemento2} />
                <SuplementoCard label="Suplemento 3" valor={objeto.suplemento3} />
                <SuplementoCard label="Suplemento 4" valor={objeto.suplemento4} />
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === Card: Resumen financiero === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calculator className="h-5 w-5 text-primary" />
              Resumen financiero
            </CardTitle>
            <CardDescription>
              Cálculos automáticos a partir de los valores registrados
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Fórmula visual */}
            <div className="mb-5 rounded-lg bg-muted/30 border border-border/60 p-4">
              <p className="text-xs text-muted-foreground mb-2 font-medium">
                Fórmula aplicada:
              </p>
              <div className="text-sm font-mono space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-muted-foreground">Total Contratado =</span>
                  <span className="text-foreground">Contrato Inicial</span>
                  <Plus className="h-3 w-3 text-muted-foreground" />
                  <span className="text-foreground">Suplementos (1+2+3+4)</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-muted-foreground">Pendiente =</span>
                  <span className="text-foreground">Total Contratado</span>
                  <Minus className="h-3 w-3 text-muted-foreground" />
                  <span className="text-foreground">Total Certificado</span>
                </div>
              </div>
            </div>

            {/* Resultados */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Total contratado */}
              <div className="rounded-xl bg-accent/10 border border-accent/30 p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Calculator className="h-4 w-4 text-accent" />
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-semibold">
                    Total Contratado
                  </p>
                </div>
                <p className="text-xl font-display font-bold text-foreground">
                  {formatCUP(objeto.valorTotalContratado)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Contrato ({formatNumero(objeto.valorContratoInicial)})
                  {' + '}
                  suplementos ({formatNumero(totalSuplementos || null)})
                </p>
              </div>

              {/* Total certificado */}
              <div className="rounded-xl bg-muted/30 border border-border p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Wallet className="h-4 w-4 text-primary" />
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-semibold">
                    Total Certificado
                  </p>
                </div>
                <div className="flex items-center flex-wrap gap-2">
                  <p className="text-xl font-display font-bold text-foreground">
                    {formatCUP(objeto.totalCertificado)}
                  </p>
                  {/* v1.24.0: pequeño diálogo con el % real sobre el
                      valor contratado (hover o foco/tap en la píldora). */}
                  <PorcentajeCertificado
                    totalCertificado={objeto.totalCertificado}
                    valorContratado={objeto.valorTotalContratado}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Certificaciones de obra registradas
                </p>
              </div>

              {/* Pendiente por facturar */}
              <div
                className={`rounded-xl border p-5 ${
                  pendientePositivo
                    ? 'bg-blue-500/10 border-blue-500/40'
                    : pendienteNegativo
                    ? 'bg-destructive/10 border-destructive/40'
                    : 'bg-muted/30 border-border'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  {pendientePositivo ? (
                    <TrendingUp className="h-4 w-4 text-blue-500" />
                  ) : pendienteNegativo ? (
                    <TrendingDown className="h-4 w-4 text-destructive" />
                  ) : (
                    <Wallet className="h-4 w-4 text-muted-foreground" />
                  )}
                  <p className="text-xs uppercase tracking-wide text-muted-foreground font-semibold">
                    Pendiente por Facturar
                  </p>
                </div>
                <p
                  className={`text-xl font-display font-bold cursor-pointer ${
                    pendientePositivo
                      ? 'text-blue-500'
                      : pendienteNegativo
                      ? 'text-destructive hover:underline'
                      : 'text-foreground'
                  }`}
                  onClick={() => pendienteNegativo && setMostrarDialogoSobregiro(true)}
                  title={pendienteNegativo ? 'Ver detalles del sobregiro' : undefined}
                >
                  {formatCUP(objeto.pendientePorFacturar)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {pendientePositivo && 'Pendiente por facturar (positivo)'}
                  {pendienteNegativo && (
                    <span className="text-destructive font-medium cursor-pointer hover:underline" onClick={() => setMostrarDialogoSobregiro(true)}>
                      Presupuesto sobregirado (ver detalles)
                    </span>
                  )}
                  {objeto.pendientePorFacturar === null &&
                    'Faltan datos para calcular'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === Diálogo: Presupuesto sobregirado === */}
      <AlertDialog open={mostrarDialogoSobregiro} onOpenChange={setMostrarDialogoSobregiro}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <TrendingDown className="h-5 w-5" />
              Presupuesto sobregirado
            </AlertDialogTitle>
            <AlertDialogDescription>
              El objeto de obra <strong>{objeto.nombre}</strong> tiene un sobregiro de{' '}
              <strong className="text-destructive">
                {formatCUP(Math.abs(objeto.pendientePorFacturar ?? 0))}
              </strong>{' '}
              sobre el valor total contratado.
              <br /><br />
              Esto significa que las certificaciones registradas superan el presupuesto
              total contratado (contrato inicial + suplementos). Revise las certificaciones
              asociadas a este objeto o considere la creación de un suplemento adicional.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>Entendido</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* === SECCIÓN DE CERTIFICACIONES === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.25 }}
      >
        <CertificacionesSeccion
          objetoObraId={objeto.id}
          obraId={obra.id}
          numeroContrato={objeto.numeroContrato}
          constructorContratado={objeto.constructorContratado}
        />
      </motion.div>

      {/* === SECCIÓN: ESTRUCTURA DE ÁREAS DE EJECUCIÓN === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.35 }}
      >
        <AreasEstructuraPanel objetoObraId={objeto.id} />
      </motion.div>

      {/* === SECCIÓN: INFORME DE EJECUCIÓN DE INVERSIONES (v1.23.0) ===
          Registro periódico del estado de la inversión del objeto:
          fecha, inversionista, operador (cadena hotelera), objeto,
          ejecutor, cronograma (plan 100% / real %), estado de la
          inversión, suministros y afectaciones. El último informe
          se incorpora a la Ficha de Objetos (módulo Informes). */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.4 }}
      >
        <InformeEjecucionPanel
          objeto={{
            id: objeto.id,
            nombre: objeto.nombre,
            constructorContratado: objeto.constructorContratado,
            entidadInversionistaNombre: objeto.entidadInversionistaNombre,
            fechaInicio: objeto.fechaInicio,
            fechaFin: objeto.fechaFin,
            terminada: objeto.terminada,
            fechaFinReal: objeto.fechaFinReal,
          }}
          cadenaHotelera={obra.cadenaHotelera}
        />
      </motion.div>

      {/* Botón volver al final */}
      <div className="pt-2">
        <Button variant="ghost" onClick={onVolver} className="text-muted-foreground">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver a la obra
        </Button>
      </div>

      {/* === Modal: Editar objeto === */}
      <ObjetoFormDialog
        open={modalEditar}
        onOpenChange={setModalEditar}
        cargando={actualizarObjeto.isPending}
        objetoInicial={{
          id: objeto.id,
          nombre: objeto.nombre,
          constructorContratado: objeto.constructorContratado,
          numeroContrato: objeto.numeroContrato,
          valorContratoInicial: objeto.valorContratoInicial,
          suplemento1: objeto.suplemento1,
          suplemento2: objeto.suplemento2,
          suplemento3: objeto.suplemento3,
          suplemento4: objeto.suplemento4,
        }}
        contexto={{
          nombreObra: obra.nombre,
          ejercicioAnio: sesion.ejercicioAnio,
        }}
        onGuardar={async (input) => {
          try {
            await actualizarObjeto.mutateAsync({ id: objeto.id, ...input })
            toast.success('Objeto actualizado correctamente')
            setModalEditar(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al actualizar objeto',
            )
          }
        }}
      />

      {/* === Diálogo: Confirmar eliminación === */}
      <AlertDialog open={modalEliminar} onOpenChange={setModalEliminar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar objeto de obra?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente el objeto{' '}
              <strong>{objeto.nombre}</strong> del ejercicio{' '}
              {sesion.ejercicioAnio}. Esta acción no se puede deshacer y no
              afecta a objetos de otros ejercicios.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                try {
                  await eliminarObjeto.mutateAsync(objeto.id)
                  toast.success('Objeto eliminado')
                  setModalEliminar(false)
                  onEliminado?.()
                  onVolver()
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
// Subcomponentes
// ===================================================================

function DatoItem({
  icon: Icon,
  label,
  valor,
  mono,
}: {
  icon: typeof FileText
  label: string
  valor: string
  mono?: boolean
}) {
  return (
    <div className="rounded-lg border border-border bg-card/40 p-3">
      <div className="flex items-center gap-2 mb-1.5">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
      </div>
      <p className={`text-sm font-medium ${mono ? 'font-mono' : ''}`}>
        {valor}
      </p>
    </div>
  )
}

function ValorBaseCard({
  icon: Icon,
  label,
  valor,
}: {
  icon: typeof FileText
  label: string
  valor: number | null
}) {
  return (
    <div className="rounded-lg border border-border bg-card/40 px-4 py-3">
      <div className="flex items-center gap-2 mb-1.5">
        <Icon className="h-4 w-4 text-primary" />
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
      </div>
      <p className="text-lg font-display font-bold font-mono">
        {formatCUP(valor)}
      </p>
    </div>
  )
}

function SuplementoCard({
  label,
  valor,
}: {
  label: string
  valor: number | null
}) {
  const tieneValor = valor !== null && valor !== undefined
  return (
    <div
      className={`rounded-lg border px-3 py-2.5 ${
        tieneValor
          ? 'border-border bg-card/40'
          : 'border-dashed border-border/50 bg-muted/20'
      }`}
    >
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
        {label}
      </p>
      <p className={`text-sm font-semibold font-mono ${tieneValor ? '' : 'text-muted-foreground/50'}`}>
        {formatNumero(valor)}
      </p>
    </div>
  )
}
