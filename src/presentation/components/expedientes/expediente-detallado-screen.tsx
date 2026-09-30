// ===================================================================
// COMPONENTE: ExpedienteDetalladoScreen — Pantalla de expediente
// detallado de un objeto de obra.
// ===================================================================
// Muestra TODO el expediente del objeto en una sola pantalla, que se
// va construyendo progresivamente a medida que se van creando los
// elementos. Estructura en cronología:
//
//   PASOS EDITABLES (se completan aquí):
//     1. Solicitud de Servicio
//     2. Contrato de Ejecución de Obra
//     3. Documentos del Expediente (15 tipos, con archivo opcional)
//
//   RESUMEN DEL EJERCICIO (gestionados en sus módulos):
//     4. Cartas Límites por Especialidad (gestión embebida)
//     5. Áreas de Ejecución
//     6. Certificaciones
//     7. Registro Fotográfico
//     8. Almacén Vinculado (vales + facturas comerciales)
//
// Cada paso muestra su estado (Completo / En progreso / Pendiente)
// para reflejar visualmente cómo avanza el expediente.
// ===================================================================

'use client'

import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  FolderOpen, Loader2, ArrowLeft, Check, ChevronRight, Plus, Trash2,
  FileText, ClipboardList, ScrollText, HardHat, Camera, Warehouse,
  FileCheck2, ExternalLink, Settings2, Building2, Calendar, Eye,
  type LucideIcon,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  useExpedientePorObjeto,
  useExpedienteDetallado,
  useAgregarDocumento,
  useEliminarDocumento,
  useActualizarExpediente,
  type ExpedienteItem,
  type ExpedienteDetalladoData,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import { SolicitudServicioSeccion, ContratoEjecucionSeccion, formatCUP } from './expediente-secciones'
import { VisorAdjuntos, adivinarMimeType } from '@/presentation/components/compartidos/visor-adjunto'
import { CartasLimitesPanel } from '@/presentation/components/obras/cartas-limites-panel'
import { GradientText } from '@/presentation/components/ui-futurista'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import type { EstadoExpediente, TipoDocumentoExpediente } from '@/domain/types'
import { formatFechaUTC } from '@/lib/format'

// === Catálogo de tipos de documento del expediente ===
const TIPOS_DOCUMENTO: { value: TipoDocumentoExpediente; label: string; icon: LucideIcon }[] = [
  { value: 'CONTRATO', label: 'Contrato', icon: FileText },
  { value: 'SOLICITUD_TRABAJO', label: 'Solicitud de trabajo', icon: ClipboardList },
  { value: 'CERTIFICACION', label: 'Certificación', icon: FileCheck2 },
  { value: 'ACTA_INICIO', label: 'Acta de inicio', icon: FileCheck2 },
  { value: 'ACTA_INSPECCION', label: 'Acta de inspección', icon: FileCheck2 },
  { value: 'ACTA_ENTREGA_RECEPCION', label: 'Acta de entrega y recepción', icon: FileCheck2 },
  { value: 'PLANO', label: 'Plano', icon: HardHat },
  { value: 'LICENCIA', label: 'Licencia', icon: FileText },
  { value: 'ESPECIFICACION_TECNICA', label: 'Especificación técnica', icon: FileText },
  { value: 'CRONOGRAMA', label: 'Cronograma', icon: Calendar },
  { value: 'CONTROL_CALIDAD', label: 'Control de calidad', icon: FileCheck2 },
  { value: 'LIBRO_OBRA', label: 'Libro de obra', icon: FileText },
  { value: 'PRESUPUESTO', label: 'Presupuesto', icon: FileText },
  { value: 'LIQUIDACION', label: 'Liquidación', icon: FileText },
  { value: 'OTRO', label: 'Otro', icon: FileText },
]

function labelTipoDoc(tipo: string): string {
  return TIPOS_DOCUMENTO.find((t) => t.value === tipo)?.label ?? tipo
}

function iconTipoDoc(tipo: string): LucideIcon {
  return TIPOS_DOCUMENTO.find((t) => t.value === tipo)?.icon ?? FileText
}

// === Estados de progreso de una sección ===
type EstadoSeccion = 'completo' | 'parcial' | 'pendiente'

function BadgeEstado({ estado, detalle }: { estado: EstadoSeccion; detalle?: string }) {
  if (estado === 'completo') {
    return (
      <Badge className="text-[9px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
        <Check className="h-2.5 w-2.5 mr-0.5" />
        {detalle ?? 'Completo'}
      </Badge>
    )
  }
  if (estado === 'parcial') {
    return (
      <Badge className="text-[9px] bg-amber-500/10 text-amber-500 border-amber-500/20">
        {detalle ?? 'En progreso'}
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="text-[9px] text-muted-foreground">
      Pendiente
    </Badge>
  )
}

// ===================================================================
// COMPONENTE PRINCIPAL
// ===================================================================

interface ExpedienteDetalladoScreenProps {
  objetoId: string
  nombreObjeto: string
  nombreObra: string
  constructorContratado: string
  numeroContrato: string
  onVolver: () => void
}

export function ExpedienteDetalladoScreen({
  objetoId,
  nombreObjeto,
  nombreObra,
  constructorContratado,
  numeroContrato,
  onVolver,
}: ExpedienteDetalladoScreenProps) {
  // Expediente editable (get-or-create) y agregados detallados
  const { data: expediente, isLoading: cargandoExp } = useExpedientePorObjeto(objetoId)
  const { data: detallado, isLoading: cargandoDet } = useExpedienteDetallado(objetoId)

  const [dialogEstado, setDialogEstado] = useState(false)

  const documentos = expediente?.documentos ?? []
  const fin = detallado?.finanzas

  // === Estados de las secciones cronológicas ===
  const estadoSolicitud: EstadoSeccion = expediente?.solFechaSolicitud ? 'completo' : 'pendiente'
  const estadoContrato: EstadoSeccion = expediente?.conFechaFirma ? 'completo' : 'pendiente'
  const estadoDocumentos: EstadoSeccion =
    documentos.length === 0 ? 'pendiente' : 'parcial'

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-4 max-w-7xl mx-auto"
    >
      {/* === Header del expediente === */}
      <Card className="glass border-primary/30">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              size="sm"
              variant="ghost"
              onClick={onVolver}
              className="h-9 w-9 p-0 flex-shrink-0"
              aria-label="Volver a la selección de objetos"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <FolderOpen className="h-5.5 w-5.5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold truncate">
                Expediente: <GradientText>{nombreObjeto}</GradientText>
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {nombreObra} · {constructorContratado} · Contrato {numeroContrato}
              </p>
            </div>
            <button
              onClick={() => setDialogEstado(true)}
              className="flex-shrink-0"
              aria-label="Gestionar estado del expediente"
            >
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px] cursor-pointer hover:bg-muted/50 transition-colors',
                  expediente?.estado === 'ABIERTO' && 'bg-green-500/10 text-green-500 border-green-500/20',
                  expediente?.estado === 'EN_REVISION' && 'bg-amber-500/10 text-amber-500 border-amber-500/20',
                  expediente?.estado === 'CERRADO' && 'bg-red-500/10 text-red-500 border-red-500/20',
                )}
              >
                <Settings2 className="h-2.5 w-2.5 mr-1" />
                {expediente?.estado ?? 'ABIERTO'}
              </Badge>
            </button>
          </div>

          {/* Metadatos del expediente */}
          {expediente && (
            <div className="flex items-center gap-4 text-[10px] text-muted-foreground flex-wrap pl-12">
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Apertura: {new Date(expediente.fechaApertura).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })}
              </span>
              {detallado && (
                <span className="flex items-center gap-1">
                  <Building2 className="h-3 w-3" />
                  Ejercicio {detallado.objeto.ejercicioAnio}
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {(cargandoExp || cargandoDet) && !expediente ? (
        <Card className="glass">
          <CardContent className="py-10 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
            <p className="text-sm text-muted-foreground mt-2">Cargando expediente detallado...</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* === KPIs financieros (del ejercicio activo) === */}
          {fin && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KPIFinanciero
                titulo="Total contratado"
                valor={formatCUP(fin.valorTotalContratado)}
                detalle={fin.suplementos > 0 ? `Incluye ${formatCUP(fin.suplementos)} en suplementos` : undefined}
              />
              <KPIFinanciero
                titulo="Total certificado"
                valor={formatCUP(fin.totalCertificado)}
                detalle={`${fin.cantidadCertificaciones} certificación(es)`}
              />
              <KPIFinanciero
                titulo="Pendiente por facturar"
                valor={formatCUP(fin.pendientePorFacturar)}
                detalle={fin.pendientePorFacturar < 0 ? 'Objeto sobregirado' : 'Dentro de presupuesto'}
                alerta={fin.pendientePorFacturar < 0}
              />
              <KPIFinanciero
                titulo="Pagado / Pendiente de pago"
                valor={formatCUP(fin.totalPagado)}
                detalle={`${formatCUP(fin.totalPendientePago)} por cobrar`}
              />
            </div>
          )}

          {/* === Cronología del expediente === */}
          <div className="relative space-y-4">
            {/* Línea vertical de la cronología (desktop) */}
            <div className="absolute left-[27px] top-6 bottom-6 w-px bg-gradient-to-b from-primary/40 via-border to-transparent hidden sm:block" />

            {/* PASO 1: Solicitud de Servicio */}
            <SeccionTimeline
              numero={1}
              icon={ClipboardList}
              color="text-blue-500 bg-blue-500/10 border-blue-500/30"
              label="Solicitud de Servicio"
              descripcion="El inversionista solicita al constructor la ejecución de la obra."
              estado={estadoSolicitud}
            >
              {expediente ? (
                <SolicitudServicioSeccion expediente={expediente} />
              ) : (
                <CargandoSeccion />
              )}
            </SeccionTimeline>

            {/* PASO 2: Contrato de Ejecución */}
            <SeccionTimeline
              numero={2}
              icon={FileText}
              color="text-violet-500 bg-violet-500/10 border-violet-500/30"
              label="Contrato de Ejecución de Obra"
              descripcion="Contrato presentado por el constructor tras aceptar la solicitud."
              estado={estadoContrato}
            >
              {expediente ? (
                <ContratoEjecucionSeccion
                  expediente={expediente}
                  constructorContratado={constructorContratado}
                  numeroContrato={numeroContrato}
                />
              ) : (
                <CargandoSeccion />
              )}
            </SeccionTimeline>

            {/* PASO 3: Documentos del Expediente */}
            <SeccionTimeline
              numero={3}
              icon={FileCheck2}
              color="text-emerald-500 bg-emerald-500/10 border-emerald-500/30"
              label="Documentos del Expediente"
              descripcion="Actas, planos, licencias, cronogramas y demás documentos del objeto."
              estado={estadoDocumentos}
              detalle={documentos.length > 0 ? `${documentos.length} documento(s)` : undefined}
            >
              <DocumentosSeccion expediente={expediente} />
            </SeccionTimeline>

            {/* PASO 4: Cartas Límites */}
            <SeccionTimeline
              numero={4}
              icon={ScrollText}
              color="text-amber-500 bg-amber-500/10 border-amber-500/30"
              label="Cartas Límites por Especialidad"
              descripcion="Documentos técnico-normativos (NC 1134:2012) con el valor límite por especialidad."
              estado={detallado && detallado.cartasLimites.length > 0 ? 'parcial' : 'pendiente'}
              detalle={
                detallado && detallado.cartasLimites.length > 0
                  ? `${detallado.cartasLimites.length} carta(s)`
                  : undefined
              }
            >
              <CartasLimitesSeccion
                objetoId={objetoId}
                nombreObjeto={nombreObjeto}
                nombreObra={nombreObra}
                detallado={detallado}
              />
            </SeccionTimeline>

            {/* PASO 5: Áreas de Ejecución */}
            <SeccionTimeline
              numero={5}
              icon={HardHat}
              color="text-cyan-500 bg-cyan-500/10 border-cyan-500/30"
              label="Áreas de Ejecución"
              descripcion="Estructura de áreas y cantidades ejecutadas por tipo de trabajo."
              estado={detallado && detallado.areasEjecucion.cantidadAreas > 0 ? 'parcial' : 'pendiente'}
              detalle={
                detallado && detallado.areasEjecucion.cantidadAreas > 0
                  ? `${detallado.areasEjecucion.cantidadAreas} área(s)`
                  : undefined
              }
            >
              <AreasSeccion detallado={detallado} />
            </SeccionTimeline>

            {/* PASO 6: Certificaciones */}
            <SeccionTimeline
              numero={6}
              icon={FileText}
              color="text-indigo-500 bg-indigo-500/10 border-indigo-500/30"
              label="Certificaciones"
              descripcion="Certificaciones de obra registradas para este objeto."
              estado={detallado && detallado.certificaciones.length > 0 ? 'parcial' : 'pendiente'}
              detalle={
                detallado && detallado.certificaciones.length > 0
                  ? `${detallado.certificaciones.length} certificación(es)`
                  : undefined
              }
            >
              <CertificacionesSeccion detallado={detallado} />
            </SeccionTimeline>

            {/* PASO 7: Registro Fotográfico */}
            <SeccionTimeline
              numero={7}
              icon={Camera}
              color="text-pink-500 bg-pink-500/10 border-pink-500/30"
              label="Registro Fotográfico"
              descripcion="Fotos del avance de la obra asociadas al objeto."
              estado={detallado && detallado.fotos.length > 0 ? 'parcial' : 'pendiente'}
              detalle={
                detallado && detallado.fotos.length > 0
                  ? `${detallado.fotos.length} foto(s)`
                  : undefined
              }
            >
              <FotosSeccion detallado={detallado} />
            </SeccionTimeline>

            {/* PASO 8: Almacén Vinculado */}
            <SeccionTimeline
              numero={8}
              icon={Warehouse}
              color="text-orange-500 bg-orange-500/10 border-orange-500/30"
              label="Almacén Vinculado"
              descripcion="Vales de salida y facturas comerciales asociados al objeto."
              estado={
                detallado && (detallado.vales.length > 0 || detallado.facturasComerciales.length > 0)
                  ? 'parcial'
                  : 'pendiente'
              }
              detalle={
                detallado && (detallado.vales.length > 0 || detallado.facturasComerciales.length > 0)
                  ? `${detallado.vales.length} vale(s) · ${detallado.facturasComerciales.length} factura(s)`
                  : undefined
              }
            >
              <AlmacenSeccion detallado={detallado} />
            </SeccionTimeline>
          </div>
        </>
      )}

      {/* === Diálogo: gestionar estado del expediente === */}
      {expediente && (
        <DialogEstadoExpediente
          expediente={expediente}
          open={dialogEstado}
          onOpenChange={setDialogEstado}
        />
      )}
    </motion.div>
  )
}

// ===================================================================
// Subcomponentes de apoyo
// ===================================================================

function CargandoSeccion() {
  return (
    <div className="py-4 text-center">
      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground mx-auto" />
    </div>
  )
}

function KPIFinanciero({
  titulo,
  valor,
  detalle,
  alerta,
}: {
  titulo: string
  valor: string
  detalle?: string
  alerta?: boolean
}) {
  return (
    <Card className={cn('glass border-border/50', alerta && 'border-red-500/40 bg-red-500/5')}>
      <CardContent className="p-4">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
          {titulo}
        </p>
        <p className={cn('text-sm sm:text-base font-mono font-bold mt-1', alerta && 'text-red-500')}>
          {valor}
        </p>
        {detalle && (
          <p className={cn('text-[10px] text-muted-foreground mt-0.5', alerta && 'text-red-500/80')}>
            {detalle}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

// === Envoltorio visual de cada paso de la cronología ===
function SeccionTimeline({
  numero,
  icon: Icon,
  color,
  label,
  descripcion,
  estado,
  detalle,
  children,
}: {
  numero: number
  icon: LucideIcon
  color: string
  label: string
  descripcion: string
  estado: EstadoSeccion
  detalle?: string
  children: ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="relative sm:pl-16"
    >
      {/* Nodo numerado sobre la línea */}
      <div
        className={cn(
          'hidden sm:flex absolute left-0 top-4 h-14 w-14 rounded-2xl border items-center justify-center z-10 font-display text-lg font-bold bg-background',
          color,
        )}
        aria-hidden
      >
        {numero}
      </div>

      <Card className="glass border-border/50 overflow-hidden">
        <div className="flex items-start gap-3 p-4 pb-3">
          <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0 sm:hidden', color)}>
            <Icon className="h-4.5 w-4.5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono text-muted-foreground">
                Paso {numero}
              </span>
              <BadgeEstado estado={estado} detalle={detalle} />
            </div>
            <p className="font-medium text-sm mt-0.5">{label}</p>
            <p className="text-[10px] text-muted-foreground/70">
              {descripcion}
            </p>
          </div>
        </div>
        <div className="px-4 pb-4 border-t border-border/30 pt-4 bg-muted/5">
          {children}
        </div>
      </Card>
    </motion.div>
  )
}

// ===================================================================
// Sección PASO 3: Documentos del Expediente
// ===================================================================

function DocumentosSeccion({ expediente }: { expediente: ExpedienteItem | null | undefined }) {
  const { offline } = usePuedeEscribir()
  const agregar = useAgregarDocumento()
  const eliminar = useEliminarDocumento()
  const [dialogOpen, setDialogOpen] = useState(false)
  // Visor in-app: índice del documento visible (null = cerrado)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)

  const [tipo, setTipo] = useState<TipoDocumentoExpediente>('ACTA_INICIO')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [archivo, setArchivo] = useState<File | null>(null)

  const documentos = (expediente?.documentos ?? [])
    .slice()
    .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())

  // Documentos con archivo adjunto, para el visor in-app (con
  // navegación ←/→ entre todos los archivos del expediente).
  const docsConArchivo = documentos.filter((d) => d.url)

  const limpiarFormulario = () => {
    setTipo('ACTA_INICIO')
    setTitulo('')
    setDescripcion('')
    setFecha(new Date().toISOString().split('T')[0])
    setArchivo(null)
  }

  const handleAgregar = async () => {
    if (!expediente || !titulo.trim()) {
      toast.error('El título del documento es obligatorio')
      return
    }
    try {
      await agregar.mutateAsync({
        expedienteId: expediente.id,
        tipo,
        titulo: titulo.trim(),
        descripcion: descripcion || undefined,
        fecha,
        archivo,
      })
      toast.success('Documento agregado al expediente')
      setDialogOpen(false)
      limpiarFormulario()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al agregar documento')
    }
  }

  const handleEliminar = async (docId: string, docTitulo: string) => {
    if (!expediente) return
    try {
      await eliminar.mutateAsync({ expedienteId: expediente.id, docId })
      toast.success(`Documento "${docTitulo}" eliminado`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {documentos.length === 0
            ? 'Aún no hay documentos. Agregue actas, planos, licencias, etc.'
            : `${documentos.length} documento(s) archivado(s) en el expediente.`}
        </p>
        {!offline && expediente && (
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            Añadir documento
          </Button>
        )}
      </div>

      {documentos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
          <FileCheck2 className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
          <p className="text-xs text-muted-foreground">
            Los documentos aparecerán aquí a medida que se vayan creando.
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {documentos.map((doc) => {
            const Icon = iconTipoDoc(doc.tipo)
            return (
              <div
                key={doc.id}
                className="flex items-start gap-3 rounded-lg border border-border/50 bg-card/60 p-3"
              >
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium truncate">{doc.titulo}</p>
                    <Badge variant="outline" className="text-[9px] shrink-0">
                      {labelTipoDoc(doc.tipo)}
                    </Badge>
                  </div>
                  {doc.descripcion && (
                    <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                      {doc.descripcion}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {formatFechaUTC(doc.fecha)}
                    </span>
                    {doc.url && (
                      <>
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-primary hover:underline flex items-center gap-1"
                        >
                          {doc.nombreArchivo ?? 'Ver archivo'}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        <button
                          type="button"
                          className="text-[10px] text-primary hover:text-primary/70 flex items-center gap-0.5"
                          onClick={() => setVisorIdx(docsConArchivo.findIndex((d) => d.id === doc.id))}
                          title="Ver en la aplicación"
                        >
                          <Eye className="h-3 w-3" />
                          Ver
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {!offline && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-red-500 flex-shrink-0"
                    onClick={() => handleEliminar(doc.id, doc.titulo)}
                    disabled={eliminar.isPending}
                    aria-label={`Eliminar documento ${doc.titulo}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Visor in-app de los archivos del expediente (PDF/imagen) */}
      <VisorAdjuntos
        adjuntos={docsConArchivo.map((d) => ({
          id: d.id,
          url: d.url!,
          nombre: d.nombreArchivo ?? d.titulo,
          mimeType: adivinarMimeType(d.nombreArchivo ?? d.url!),
          createdAt: d.fecha,
        }))}
        indice={visorIdx}
        onIndiceChange={setVisorIdx}
      />

      {/* Diálogo: añadir documento */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Añadir documento al expediente</DialogTitle>
            <DialogDescription>
              Registra un documento del objeto (acta, plano, licencia, etc.) con archivo opcional.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="doc-tipo">Tipo de documento</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoDocumentoExpediente)}>
                <SelectTrigger id="doc-tipo" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_DOCUMENTO.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-titulo">Título *</Label>
              <Input
                id="doc-titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej: Acta de inicio de obra"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-descripcion">Descripción</Label>
              <Textarea
                id="doc-descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Detalles del documento (opcional)"
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-fecha">Fecha del documento</Label>
              <Input
                id="doc-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-archivo">Archivo (PDF o imagen, opcional)</Label>
              <Input
                id="doc-archivo"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              />
              {archivo && (
                <p className="text-[10px] text-muted-foreground">
                  {archivo.name} ({(archivo.size / 1024).toFixed(0)} KB) — se subirá a la nube al guardar.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAgregar} disabled={agregar.isPending || !titulo.trim()}>
              {agregar.isPending ? (
                <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Guardando...</>
              ) : (
                <><Plus className="h-3.5 w-3.5 mr-1.5" /> Añadir documento</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ===================================================================
// Sección PASO 4: Cartas Límites (resumen + gestión embebida)
// ===================================================================

function CartasLimitesSeccion({
  objetoId,
  nombreObjeto,
  nombreObra,
  detallado,
}: {
  objetoId: string
  nombreObjeto: string
  nombreObra: string
  detallado: ExpedienteDetalladoData | undefined
}) {
  const [gestionando, setGestionando] = useState(false)
  const cartas = detallado?.cartasLimites ?? []

  if (!detallado) return <CargandoSeccion />

  if (cartas.length === 0 && !gestionando) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
          <ScrollText className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
          <p className="text-xs text-muted-foreground">
            Sin cartas límites registradas. Créelas para controlar el gasto por especialidad.
          </p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => setGestionando(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            Crear cartas límites
          </Button>
        </div>
      </div>
    )
  }

  if (!gestionando) {
    return (
      <div className="space-y-3">
        {/* Resumen por especialidad */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {cartas.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-card/60 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">{c.titulo}</p>
                <p className="text-[10px] text-muted-foreground">
                  {c.especialidad} · {c.cantidadItems} partida(s) · {c.moneda}
                </p>
              </div>
              <p className="text-xs font-mono font-bold flex-shrink-0">
                {new Intl.NumberFormat('es-CU', { maximumFractionDigits: 2 }).format(c.valorTotal)}
              </p>
            </div>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={() => setGestionando(true)}>
          <ChevronRight className="h-3.5 w-3.5 mr-1" />
          Gestionar cartas límites
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <CartasLimitesPanel
        objetoObraId={objetoId}
        nombreObjeto={nombreObjeto}
        nombreObra={nombreObra}
      />
      <Button size="sm" variant="ghost" onClick={() => setGestionando(false)}>
        Ocultar gestión
      </Button>
    </div>
  )
}

// ===================================================================
// Sección PASO 5: Áreas de Ejecución (resumen)
// ===================================================================

function AreasSeccion({ detallado }: { detallado: ExpedienteDetalladoData | undefined }) {
  if (!detallado) return <CargandoSeccion />
  const { cantidadAreas, valorTotal, tiposTrabajo } = detallado.areasEjecucion

  if (cantidadAreas === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
        <HardHat className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">
          Sin áreas de ejecución. Se crean desde el detalle del objeto de obra.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="rounded-lg border border-border/50 bg-card/60 px-3 py-2">
          <p className="text-[10px] uppercase text-muted-foreground font-semibold">Áreas raíz</p>
          <p className="text-sm font-mono font-bold">{cantidadAreas}</p>
        </div>
        <div className="rounded-lg border border-border/50 bg-card/60 px-3 py-2">
          <p className="text-[10px] uppercase text-muted-foreground font-semibold">Valor ejecutado</p>
          <p className="text-sm font-mono font-bold">{formatCUP(valorTotal)}</p>
        </div>
        <div className="rounded-lg border border-border/50 bg-card/60 px-3 py-2 col-span-2 sm:col-span-1">
          <p className="text-[10px] uppercase text-muted-foreground font-semibold">Tipos de trabajo</p>
          <p className="text-sm font-mono font-bold">{tiposTrabajo.length}</p>
        </div>
      </div>
      {tiposTrabajo.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tiposTrabajo.map((t) => (
            <Badge key={t} variant="outline" className="text-[10px]">
              {t}
            </Badge>
          ))}
        </div>
      )}
      <p className="text-[10px] text-muted-foreground">
        Gestione el árbol de áreas y cantidades desde el detalle del objeto de obra (módulo Obras).
      </p>
    </div>
  )
}

// ===================================================================
// Sección PASO 6: Certificaciones (resumen)
// ===================================================================

function CertificacionesSeccion({ detallado }: { detallado: ExpedienteDetalladoData | undefined }) {
  if (!detallado) return <CargandoSeccion />
  const certificaciones = detallado.certificaciones

  if (certificaciones.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
        <FileText className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">
          Sin certificaciones registradas. Se crean desde el módulo Presupuestos → Certificaciones.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
      {certificaciones.map((c) => (
        <div
          key={c.id}
          className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/60 px-3 py-2"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs font-medium">{c.mes}</p>
              {c.numeroFactura && (
                <span className="text-[10px] text-muted-foreground">Factura {c.numeroFactura}</span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {formatFechaUTC(c.fecha)}
              {c.constructorNombre ? ` · ${c.constructorNombre}` : ''}
            </p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-xs font-mono font-bold">{formatCUP(c.totalFactura)}</p>
            <Badge
              variant="outline"
              className={cn(
                'text-[9px]',
                c.pagada
                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-500 border-amber-500/20',
              )}
            >
              {c.pagada ? 'Pagada' : 'Pendiente'}
            </Badge>
          </div>
        </div>
      ))}
      <p className="text-[10px] text-muted-foreground">
        Gestione certificaciones y pagos desde el módulo Presupuestos → Certificaciones.
      </p>
    </div>
  )
}

// ===================================================================
// Sección PASO 7: Registro Fotográfico (resumen)
// ===================================================================

function FotosSeccion({ detallado }: { detallado: ExpedienteDetalladoData | undefined }) {
  if (!detallado) return <CargandoSeccion />
  const fotos = detallado.fotos

  if (fotos.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
        <Camera className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">
          Sin fotos registradas. Suba fotos desde el módulo Fotos de Obras.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {fotos.map((f) => (
          <a
            key={f.id}
            href={f.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative aspect-square rounded-lg overflow-hidden border border-border/50"
            title={f.descripcion ?? f.nombre}
          >
            <img
              src={f.url}
              alt={f.descripcion ?? f.nombre}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
              loading="lazy"
            />
            <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[8px] px-1 py-0.5 truncate">
              {f.periodo}
            </span>
          </a>
        ))}
      </div>
      <p className="text-[10px] text-muted-foreground">
        Mostrando las últimas {fotos.length} foto(s). Suba más desde el módulo Fotos de Obras.
      </p>
    </div>
  )
}

// ===================================================================
// Sección PASO 8: Almacén Vinculado (vales + facturas comerciales)
// ===================================================================

function AlmacenSeccion({ detallado }: { detallado: ExpedienteDetalladoData | undefined }) {
  if (!detallado) return <CargandoSeccion />
  const { vales, facturasComerciales } = detallado

  if (vales.length === 0 && facturasComerciales.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
        <Warehouse className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">
          Sin vales ni facturas comerciales asociados. Se crean desde el módulo Almacén.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {vales.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
            Vales de salida ({vales.length})
          </p>
          {vales.map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/60 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium">
                  {formatFechaUTC(v.fecha)}
                  {v.clienteNombre ? ` · ${v.clienteNombre}` : ''}
                </p>
                {v.observaciones && (
                  <p className="text-[10px] text-muted-foreground truncate">{v.observaciones}</p>
                )}
              </div>
              <Badge variant="outline" className="text-[9px] flex-shrink-0">
                {v.estado}
              </Badge>
            </div>
          ))}
        </div>
      )}
      {facturasComerciales.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
            Facturas comerciales ({facturasComerciales.length})
          </p>
          {facturasComerciales.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/60 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium">
                  {formatFechaUTC(f.fecha)}
                  {f.clienteNombre ? ` · ${f.clienteNombre}` : ''}
                </p>
                {f.observaciones && (
                  <p className="text-[10px] text-muted-foreground truncate">{f.observaciones}</p>
                )}
              </div>
              <Badge variant="outline" className="text-[9px] flex-shrink-0">
                {f.estado}
              </Badge>
            </div>
          ))}
        </div>
      )}
      <p className="text-[10px] text-muted-foreground">
        Gestione la cadena vale → oferta → factura desde el módulo Almacén.
      </p>
    </div>
  )
}

// ===================================================================
// Diálogo: gestionar estado del expediente
// ===================================================================

const ESTADOS_EXPEDIENTE: { value: EstadoExpediente; label: string; descripcion: string }[] = [
  { value: 'ABIERTO', label: 'Abierto', descripcion: 'En ejecución, admite nuevos documentos' },
  { value: 'EN_REVISION', label: 'En revisión', descripcion: 'En proceso de verificación documental' },
  { value: 'CERRADO', label: 'Cerrado', descripcion: 'Expediente finalizado y archivado' },
]

function DialogEstadoExpediente({
  expediente,
  open,
  onOpenChange,
}: {
  expediente: ExpedienteItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const actualizar = useActualizarExpediente()
  const [estado, setEstado] = useState<EstadoExpediente>(
    (expediente.estado as EstadoExpediente) ?? 'ABIERTO',
  )
  const [observaciones, setObservaciones] = useState(expediente.observaciones ?? '')

  const handleGuardar = async () => {
    try {
      await actualizar.mutateAsync({
        objetoObraId: expediente.objetoObraId,
        estado,
        observaciones: observaciones || undefined,
      })
      toast.success(`Estado del expediente actualizado a "${estado}"`)
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al actualizar estado')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Estado del expediente</DialogTitle>
          <DialogDescription>
            Defina el estado documental del expediente y añada observaciones si lo requiere.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="exp-estado">Estado</Label>
            <Select value={estado} onValueChange={(v) => setEstado(v as EstadoExpediente)}>
              <SelectTrigger id="exp-estado" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ESTADOS_EXPEDIENTE.map((e) => (
                  <SelectItem key={e.value} value={e.value}>
                    <div className="flex flex-col">
                      <span>{e.label}</span>
                      <span className="text-[10px] text-muted-foreground">{e.descripcion}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="exp-observaciones">Observaciones</Label>
            <Textarea
              id="exp-observaciones"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Observaciones generales del expediente (opcional)"
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleGuardar} disabled={actualizar.isPending}>
            {actualizar.isPending ? (
              <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Guardando...</>
            ) : (
              'Guardar estado'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
