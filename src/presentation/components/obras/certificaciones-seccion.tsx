// ===================================================================
// COMPONENTE: Sección de Certificaciones dentro del Objeto de Obra
// ===================================================================
// Lista las certificaciones asociadas al objeto de obra y permite
// crear nuevas. Cada certificación descuenta del pendiente por
// facturar del objeto.
//
// Campos (según indicaciones iniciales):
//   - Fecha, Mes, Constructor, No. Contrato, No. Factura
//   - Valor certificado, Descuento de materiales
//   - Total Factura = Valor Certificado - Descuento Materiales
//   - Elaborado por, Aprobado por, Observaciones
// ===================================================================

'use client'

import { useState, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Trash2, Loader2, TrendingUp, Calendar, FileText,
  Wallet, Calculator, ChevronRight, HardHat, Pencil,
  CheckCircle2, Clock, DollarSign, Search, Download,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  SubirEscanerFacturaPendiente,
  type SubirEscanerPendienteRef,
} from '@/presentation/components/compartidos/subir-escaner-pendiente'
import { SubirEscanerFactura } from '@/presentation/components/compartidos/subir-escaner-factura'
import {
  useCertificaciones,
  useCrearCertificacion,
  useEliminarCertificacion,
  useTogglePagadaCertificacion,
  useActualizarCertificacion,
  type CertificacionItem,
} from '@/presentation/viewmodels/presupuestos.viewmodel'
import { useConfiguracionPorTipo } from '@/presentation/viewmodels/configuracion.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { GradientText, GlowBadge } from '@/presentation/components/ui-futurista'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// === Helpers de formato con separadores de miles ===
function formatWithThousands(numStr: string): string {
  if (!numStr || numStr === '.') return ''
  const parts = numStr.split('.')
  let intPart = parts[0].replace(/^0+(?=\d)/, '')
  const decPart = parts.length > 1 ? '.' + parts[1] : ''
  intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return intPart + decPart
}

function parseFormatted(str: string): number | undefined {
  if (!str || str.trim() === '') return undefined
  const limpio = str.replace(/[,\s]/g, '')
  const num = parseFloat(limpio)
  return Number.isNaN(num) ? undefined : num
}

function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })
}

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

// ===================================================================
// Componente principal
// ===================================================================

interface CertificacionesSeccionProps {
  objetoObraId: string
  obraId: string
  numeroContrato: string
  constructorContratado: string
}

export function CertificacionesSeccion({
  objetoObraId, obraId, numeroContrato, constructorContratado,
}: CertificacionesSeccionProps) {
  const { sesion } = useAuthViewModel()
  const { offline } = usePuedeEscribir()
  const { data: certificaciones = [], isLoading } = useCertificaciones()
  const crear = useCrearCertificacion()
  const eliminar = useEliminarCertificacion()
  const togglePagada = useTogglePagadaCertificacion()
  const actualizar = useActualizarCertificacion()

  const esAdmin = sesion?.rol === 'DUEÑO' || sesion?.rol === 'ADMINISTRADOR'
  // El factor y los valores calculados solo los ve el Dueño
  const esDueno = sesion?.rol === 'DUEÑO'

  // Filtrar solo las certificaciones de este objeto de obra
  const certsDelObjeto = certificaciones.filter((c) => c.objetoObraId === objetoObraId)

  // Búsqueda local por factura, mes, constructor u observaciones
  const [busqueda, setBusqueda] = useState('')
  const certsFiltradas = busqueda.trim()
    ? certsDelObjeto.filter((c) => {
        const q = busqueda.toLowerCase()
        return (
          c.numeroFactura?.toLowerCase().includes(q) ||
          c.mes?.toLowerCase().includes(q) ||
          c.constructorItem?.nombre?.toLowerCase().includes(q) ||
          c.numeroContrato?.toLowerCase().includes(q) ||
          c.observaciones?.toLowerCase().includes(q)
        )
      })
    : certsDelObjeto

  const [modalCrear, setModalCrear] = useState(false)
  const [certEliminar, setCertEliminar] = useState<CertificacionItem | null>(null)
  const [certEditar, setCertEditar] = useState<CertificacionItem | null>(null)
  const [certPagada, setCertPagada] = useState<CertificacionItem | null>(null)

  // Función para alternar pagada/pendiente (muestra diálogo de confirmación)
  const handleTogglePagada = (cert: CertificacionItem) => {
    setCertPagada(cert)
  }

  const confirmarTogglePagada = async () => {
    if (!certPagada) return
    try {
      await togglePagada.mutateAsync({
        id: certPagada.id,
        pagada: !certPagada.pagada,
      })
      toast.success(certPagada.pagada ? 'Marcada como pendiente' : 'Marcada como pagada')
      setCertPagada(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al cambiar estado')
    }
  }

  // Cargar factor global de configuración
  const { data: factorGlobalItems = [] } = useConfiguracionPorTipo('FACTOR_CERTIFICACION')
  const factorGlobal = factorGlobalItems.length > 0 ? parseFloat(factorGlobalItems[0].nombre) : null

  // Cargar constructores para verificar si tienen factor personalizado
  const { data: constructoresConfig = [] } = useConfiguracionPorTipo('CONSTRUCTOR')
  // Buscar el constructor del objeto por nombre (comparación insensible a mayúsculas/espacios)
  // para obtener su factor personalizado
  const constructorConfig = constructoresConfig.find((c) => {
    const a = c.nombre.trim().toLowerCase()
    const b = constructorContratado.trim().toLowerCase()
    return a === b || a.includes(b) || b.includes(a)
  })
  const factorConstructor = constructorConfig?.factor ?? null
  // El factor efectivo es: si el constructor tiene factor propio → usar ese
  // Si no → usar el factor global (default para todos)
  const factorEfectivo = factorConstructor !== null ? factorConstructor : factorGlobal

  // Totales
  const totalCertificado = certsDelObjeto.reduce((s, c) => s + c.totalFactura, 0)
  const totalValorCert = certsDelObjeto.reduce((s, c) => s + c.valorCertificado, 0)
  const totalDescuento = certsDelObjeto.reduce((s, c) => s + c.descuentoMateriales, 0)

  return (
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center">
            <TrendingUp className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold">
              Certificaciones <GradientText>de Obra</GradientText>
            </h3>
            <p className="text-xs text-muted-foreground/70">
              {certsDelObjeto.length} certificación(es) · Total: {formatCUP(totalCertificado)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {certsDelObjeto.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                import('@/lib/export-excel').then(({ exportarExcelSimple }) => {
                  exportarExcelSimple(
                    'certificaciones',
                    'Certificaciones',
                    certsDelObjeto.map((c) => ({
                      fecha: c.fecha,
                      mes: c.mes,
                      constructor: c.constructorItem?.nombre ?? '',
                      numeroContrato: c.numeroContrato ?? '',
                      numeroFactura: c.numeroFactura ?? '',
                      valorCertificado: c.valorCertificado,
                      descuentoMateriales: c.descuentoMateriales,
                      totalFactura: c.totalFactura,
                      factor: c.factor ?? 0,
                      pagada: c.pagada ? 'Sí' : 'No',
                      fechaPago: c.fechaPago ?? '',
                      mesPago: c.mesPago ?? '',
                      observaciones: c.observaciones ?? '',
                    })),
                    [
                      { header: 'Fecha', key: 'fecha', format: 'date', width: 12 },
                      { header: 'Mes', key: 'mes', width: 16 },
                      { header: 'Constructor', key: 'constructor', width: 25 },
                      { header: 'Contrato', key: 'numeroContrato', width: 14 },
                      { header: 'Factura', key: 'numeroFactura', width: 14 },
                      { header: 'Valor Cert.', key: 'valorCertificado', format: 'currency', width: 16 },
                      { header: 'Descuento', key: 'descuentoMateriales', format: 'currency', width: 14 },
                      { header: 'Total Factura', key: 'totalFactura', format: 'currency', width: 16 },
                      { header: 'Factor %', key: 'factor', format: 'number', width: 10 },
                      { header: 'Pagada', key: 'pagada', width: 10 },
                      { header: 'Fecha Pago', key: 'fechaPago', format: 'date', width: 14 },
                      { header: 'Mes Pago', key: 'mesPago', width: 16 },
                      { header: 'Observaciones', key: 'observaciones', width: 30 },
                    ],
                  )
                  toast.success('Excel exportado')
                })
              }}
              title="Exportar certificaciones a Excel"
            >
              <Download className="mr-2 h-4 w-4" />
              Excel
            </Button>
          )}
          <Button
            onClick={() => setModalCrear(true)}
            title={offline ? 'Se guardará cuando recuperes conexión' : undefined}
            className="btn-shimmer bg-gradient-to-r from-primary to-accent text-primary-foreground"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nueva certificación{offline ? ' (offline)' : ''}
          </Button>
        </div>
      </div>

      {/* Stats rápidas */}
      {certsDelObjeto.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <StatMini icon={<Wallet className="h-3.5 w-3.5" />} label="Valor cert." value={formatCUP(totalValorCert)} />
          <StatMini icon={<Calculator className="h-3.5 w-3.5" />} label="Desc. mat." value={formatCUP(totalDescuento)} />
          <StatMini icon={<TrendingUp className="h-3.5 w-3.5" />} label="Total fact." value={formatCUP(totalCertificado)} highlight />
        </div>
      )}

      {/* Búsqueda */}
      {certsDelObjeto.length > 3 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por factura, mes, constructor, contrato u observaciones..."
            className="pl-9"
          />
        </div>
      )}

      {/* Lista de certificaciones */}
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : certsDelObjeto.length === 0 ? (
        <Card className="border-dashed border-2 border-border glass">
          <CardContent className="p-8 text-center">
            <TrendingUp className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground mb-1">
              No hay certificaciones registradas para este objeto.
            </p>
            <p className="text-xs text-muted-foreground/60 mb-4">
              Las certificaciones descuentan del pendiente por facturar del objeto de obra.
            </p>
            <Button onClick={() => setModalCrear(true)} size="sm">
              <Plus className="mr-2 h-4 w-4" />
              Crear primera certificación
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {certsFiltradas.map((cert, idx) => (
              <CertCard
                key={cert.id}
                cert={cert}
                idx={idx}
                onEliminar={() => setCertEliminar(cert)}
                onEditar={() => setCertEditar(cert)}
                onTogglePagada={() => handleTogglePagada(cert)}
                esAdmin={esAdmin}
                esDueno={esDueno}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Modal crear */}
      <CertFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crear.isPending}
        obraId={obraId}
        objetoObraId={objetoObraId}
        numeroContratoDefault={numeroContrato}
        constructorDefault={constructorContratado}
        esAdmin={esAdmin}
        factorGlobal={esDueno ? factorEfectivo : null}
        factorConstructor={esDueno ? factorConstructor : null}
        onGuardar={async (input) => {
          try {
            const cert = await crear.mutateAsync(input)
            toast.success('Certificación creada correctamente')
            setModalCrear(false)
            return { id: (cert as { id?: string })?.id }
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al crear certificación')
          }
        }}
      />

      {/* Modal editar */}
      {certEditar && (
        <CertFormDialog
          open
          onOpenChange={(open) => !open && setCertEditar(null)}
          cargando={crear.isPending}
          obraId={obraId}
          objetoObraId={objetoObraId}
          numeroContratoDefault={numeroContrato}
          constructorDefault={constructorContratado}
          esAdmin={esAdmin}
          factorGlobal={esDueno ? factorEfectivo : null}
          factorConstructor={esDueno ? factorConstructor : null}
          certInicial={certEditar}
          onGuardar={async (input) => {
            try {
              await actualizar.mutateAsync({
                id: certEditar.id,
                fecha: input.fecha,
                mes: input.mes,
                numeroFactura: input.numeroFactura,
                valorCertificado: input.valorCertificado,
                descuentoMateriales: input.descuentoMateriales,
                factor: input.factor,
                elaboradoPorId: input.elaboradoPorId,
                aprobadoPorId: input.aprobadoPorId,
                observaciones: input.observaciones,
              })
              toast.success('Certificación actualizada')
              setCertEditar(null)
            } catch (error) {
              toast.error(error instanceof Error ? error.message : 'Error al actualizar')
            }
          }}
        />
      )}

      {/* Confirmar eliminación */}
      <AlertDialog open={!!certEliminar} onOpenChange={(open) => !open && setCertEliminar(null)}>
        <AlertDialogContent className="glass-strong">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              ¿Eliminar certificación?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente la certificación de{' '}
              <strong>{certEliminar?.mes}</strong>
              {certEliminar?.numeroFactura && (
                <> (Factura <strong className="font-mono">{certEliminar.numeroFactura}</strong>)</>
              )}.
              <br /><br />
              <span className="text-destructive font-medium">
                ⚠ Esta acción es irreversible.
              </span>{' '}
              Una vez eliminada, no se podrá recuperar el registro.
              El pendiente por facturar del objeto de obra se recalculará automáticamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!certEliminar) return
                try {
                  await eliminar.mutateAsync(certEliminar.id)
                  toast.success('Certificación eliminada')
                  setCertEliminar(null)
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : 'Error')
                }
              }}
            >
              Sí, eliminar permanentemente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmar toggle pagada/pendiente */}
      <AlertDialog open={!!certPagada} onOpenChange={(open) => !open && setCertPagada(null)}>
        <AlertDialogContent className="glass-strong">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {certPagada?.pagada ? '¿Marcar como pendiente?' : '¿Marcar como pagada?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {certPagada?.pagada ? (
                <>
                  La certificación de <strong>{certPagada?.mes}</strong> volverá a estar
                  pendiente de pago. Se eliminará la fecha de pago registrada
                  {certPagada?.mesPago && <> ({certPagada.mesPago})</>}.
                </>
              ) : (
                <>
                  Se marcará como <strong>pagada</strong> la certificación de{' '}
                  <strong>{certPagada?.mes}</strong> por{' '}
                  <strong className="text-primary">
                    {formatCUP(certPagada?.totalFactura ?? 0)}
                  </strong>
                  .<br /><br />
                  Se registrará como pagada en{' '}
                  <strong className="text-green-600">
                    {new Date().toLocaleDateString('es-CU', { month: 'long', year: 'numeric' })}
                  </strong>
                  .
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className={cn(
                'text-primary-foreground',
                certPagada?.pagada
                  ? 'bg-yellow-500 hover:bg-yellow-600'
                  : 'bg-green-500 hover:bg-green-600',
              )}
              disabled={togglePagada.isPending}
              onClick={confirmarTogglePagada}
            >
              {togglePagada.isPending
                ? 'Procesando...'
                : certPagada?.pagada
                  ? 'Marcar pendiente'
                  : 'Marcar pagada'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ===================================================================
// Card de certificación
// ===================================================================

function CertCard({
  cert, idx, onEliminar, onEditar, onTogglePagada, esAdmin, esDueno,
}: {
  cert: CertificacionItem
  idx: number
  onEliminar: () => void
  onEditar: () => void
  onTogglePagada: () => void
  esAdmin: boolean
  esDueno: boolean
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3, delay: idx * 0.05 }}
      whileHover={{ y: -2 }}
      className="group glass rounded-2xl border-glow p-4"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center flex-shrink-0">
            <TrendingUp className="h-4 w-4 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display font-semibold text-sm">{cert.mes}</span>
              {cert.pagada ? (
                <GlowBadge variant="success">
                  <CheckCircle2 className="h-3 w-3" />
                  Pagada{cert.mesPago && ` · ${cert.mesPago}`}
                </GlowBadge>
              ) : (
                <GlowBadge variant="warning">
                  <Clock className="h-3 w-3" />
                  Pendiente
                </GlowBadge>
              )}
              {cert.numeroFactura && (
                <span className="text-[10px] text-muted-foreground/60 font-mono">Fact. {cert.numeroFactura}</span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground/60 mt-0.5 flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {formatDate(cert.fecha)}
            </p>
          </div>
        </div>
        {/* Botones de acción (esquina superior derecha) */}
        <div className="flex items-center gap-0.5 flex-shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            onClick={onEditar}
            title="Editar certificación"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 hover:bg-muted/60 transition-colors"
            onClick={onTogglePagada}
            title={cert.pagada ? 'Marcar como pendiente' : 'Marcar como pagada'}
          >
            {cert.pagada
              ? <Clock className="h-3.5 w-3.5 text-yellow-500" />
              : <DollarSign className="h-3.5 w-3.5 text-green-500" />
            }
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10 transition-colors"
            onClick={onEliminar}
            title="Eliminar certificación"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Valores */}
      <div className="grid grid-cols-3 gap-2">
        <DatoFin label="Valor cert." valor={formatCUP(cert.valorCertificado)} />
        <DatoFin label="Desc. mat." valor={formatCUP(cert.descuentoMateriales)} />
        <DatoFin label="Total fact." valor={formatCUP(cert.totalFactura)} highlight />
      </div>

      {/* Valor calculado por factor — solo visible para Dueño */}
      {esDueno && cert.valorCalculado !== null && cert.factor !== null && (
        <div className="mt-2 flex items-center justify-between rounded-lg bg-primary/5 border border-primary/20 px-3 py-1.5">
          <span className="text-[10px] text-muted-foreground/70">
            Factor: <span className="font-mono font-bold text-primary">{cert.factor}%</span>
          </span>
          <span className="text-xs font-mono font-bold text-primary">
            {formatCUP(cert.valorCalculado)}
          </span>
        </div>
      )}

      {(cert.constructorItem?.nombre || cert.elaboradoPor?.nombre || cert.aprobadoPor?.nombre) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-2 pt-2 border-t border-border/30 text-[10px] text-muted-foreground/60">
          {cert.constructorItem?.nombre && <span>Constructor: <strong className="text-foreground/80">{cert.constructorItem.nombre}</strong></span>}
          {cert.elaboradoPor?.nombre && <span>Elaboró: <strong className="text-foreground/80">{cert.elaboradoPor.nombre}</strong></span>}
          {cert.aprobadoPor?.nombre && <span>Aprobó: <strong className="text-foreground/80">{cert.aprobadoPor.nombre}</strong></span>}
        </div>
      )}
    </motion.div>
  )
}

// ===================================================================
// Formulario de certificación (con separadores de miles)
// ===================================================================

function CertFormDialog({
  open, onOpenChange, cargando, obraId, objetoObraId,
  numeroContratoDefault, constructorDefault, esAdmin, factorGlobal, factorConstructor, certInicial, onGuardar,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  cargando: boolean
  obraId: string
  objetoObraId: string
  numeroContratoDefault: string
  constructorDefault: string
  esAdmin: boolean
  factorGlobal: number | null
  factorConstructor: number | null
  certInicial?: CertificacionItem | null
  onGuardar: (input: {
    fecha: string
    mes: string
    obraId: string
    objetoObraId: string
    constructorId?: string
    numeroContrato?: string
    numeroFactura?: string
    valorCertificado: number
    descuentoMateriales?: number
    factor?: number | null
    elaboradoPorId?: string
    aprobadoPorId?: string
    observaciones?: string
  }) => Promise<{ id?: string } | void>
}) {
  const escanerRef = useRef<SubirEscanerPendienteRef>(null)
  const [fecha, setFecha] = useState(
    certInicial ? new Date(certInicial.fecha).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
  )
  const [numeroFactura, setNumeroFactura] = useState(certInicial?.numeroFactura ?? '')
  const [valorCertificado, setValorCertificado] = useState(
    certInicial ? formatWithThousands(String(certInicial.valorCertificado)) : '',
  )
  const [descuentoMateriales, setDescuentoMateriales] = useState(
    certInicial ? formatWithThousands(String(certInicial.descuentoMateriales)) : '0',
  )
  // El factor solo se muestra a DUEÑO. Si factorGlobal es null (porque el
  // usuario no es DUEÑO), no mostramos nada.
  const factorNum = certInicial?.factor ?? factorGlobal
  const factor = factorNum !== null ? String(factorNum) : ''
  const [elaboradoPorId, setElaboradoPorId] = useState('')
  const [aprobadoPorId, setAprobadoPorId] = useState('')
  const [observaciones, setObservaciones] = useState('')

  // El mes se deriva automáticamente de la fecha seleccionada
  const mes = useMemo(() => {
    const d = new Date(fecha + 'T00:00:00')
    return `${MESES[d.getMonth()]} ${d.getFullYear()}`
  }, [fecha])

  const { data: elaboradoPor = [] } = useConfiguracionPorTipo('ELABORADO_POR')
  const { data: aprobadoPor = [] } = useConfiguracionPorTipo('APROBADO_POR')

  const totalFactura = (parseFormatted(valorCertificado) ?? 0) - (parseFormatted(descuentoMateriales) ?? 0)
  const valorCalculado = factorNum !== null && !Number.isNaN(factorNum)
    ? totalFactura * (factorNum / 100)
    : null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const valCert = parseFormatted(valorCertificado)
    if (!fecha || valCert === undefined) return
    const result = await onGuardar({
      fecha,
      mes,
      obraId,
      objetoObraId,
      // Constructor y contrato se toman del objeto de obra (no manuales)
      numeroContrato: numeroContratoDefault || undefined,
      numeroFactura: numeroFactura.trim() || undefined,
      valorCertificado: valCert,
      descuentoMateriales: parseFormatted(descuentoMateriales) ?? 0,
      // El factor solo lo gestiona el DUEÑO. Si no es dueño, no se guarda factor.
      factor: factorNum !== null && !Number.isNaN(factorNum) ? factorNum : null,
      elaboradoPorId: elaboradoPorId || undefined,
      aprobadoPorId: aprobadoPorId || undefined,
      observaciones: observaciones.trim() || undefined,
    })
    // Si se creó una certificación nueva (con id), commitear adjuntos pendientes
    const certId = (result as { id?: string })?.id
    if (certId && escanerRef.current) {
      try {
        await escanerRef.current.commit(certId)
      } catch {
        // No fallar el guardado si los adjuntos fallan
      }
    }
    // Reset
    setValorCertificado('')
    setDescuentoMateriales('0')
    setNumeroFactura('')
    setObservaciones('')
  }

  const handleNum = (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/[^\d.,]/g, '')
    val = formatWithThousands(val)
    setter(val)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg glass-strong">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            {certInicial ? 'Editar Certificación' : 'Nueva Certificación de Obra'}
          </DialogTitle>
          <DialogDescription>
            La certificación descuenta del pendiente por facturar del objeto de obra.
            <br />
            <span className="text-[10px]">Total Factura = Valor Certificado - Descuento de Materiales</span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Fecha (el mes se deriva automáticamente) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Fecha de la factura *</Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="pl-9" required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Mes certificado (auto)</Label>
              <div className="rounded-lg bg-primary/5 border border-primary/20 px-3 py-2">
                <p className="text-sm font-medium text-primary">{mes}</p>
              </div>
            </div>
          </div>

          {/* Datos del objeto (solo lectura - asociados a la obra) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Constructor (de la obra)</Label>
              <div className="rounded-lg bg-muted/20 border border-border/40 px-3 py-2">
                <p className="text-sm font-medium truncate">{constructorDefault || '—'}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">No. contrato (de la obra)</Label>
              <div className="rounded-lg bg-muted/20 border border-border/40 px-3 py-2">
                <p className="text-sm font-mono font-medium truncate">{numeroContratoDefault || '—'}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">No. factura</Label>
              <Input value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} placeholder="F-001" />
            </div>
          </div>

          {/* Valores con separadores de miles */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <span className="h-px flex-1 bg-border" />
              Valores (CUP)
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Valor certificado *</Label>
                <Input
                  type="text"
                  value={valorCertificado}
                  onChange={handleNum(setValorCertificado)}
                  placeholder="0.00"
                  inputMode="decimal"
                  required
                />
                {valorCertificado && (
                  <p className="text-[10px] text-primary font-mono">
                    {formatCUP(parseFormatted(valorCertificado))}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Descuento materiales</Label>
                <Input
                  type="text"
                  value={descuentoMateriales}
                  onChange={handleNum(setDescuentoMateriales)}
                  placeholder="0.00"
                  inputMode="decimal"
                />
                {descuentoMateriales && descuentoMateriales !== '0' && (
                  <p className="text-[10px] text-muted-foreground font-mono">
                    {formatCUP(parseFormatted(descuentoMateriales))}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Total factura</Label>
                <div className="rounded-lg bg-primary/5 border border-primary/20 px-3 py-2">
                  <p className="font-display text-lg font-bold text-primary font-mono">
                    {formatCUP(totalFactura)}
                  </p>
                  <p className="text-[10px] text-muted-foreground/60">Calc. automático</p>
                </div>
              </div>
            </div>
          </div>

          {/* Factor global (solo lectura, viene de Configuración) */}
          {factorNum !== null && (
            <div className="space-y-3 rounded-xl bg-primary/5 border border-primary/15 p-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-primary font-semibold">
                <Calculator className="h-3.5 w-3.5" />
                Factor global de certificación
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] text-muted-foreground/60 uppercase">Factor</p>
                  <p className="font-display text-lg font-bold text-primary font-mono">
                    {factorNum}%
                  </p>
                  <p className="text-[10px] text-muted-foreground/60">
                    {factorConstructor !== null
                      ? 'Factor personalizado del constructor'
                      : 'Configurado globalmente'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground/60 uppercase">Valor calculado</p>
                  <p className="font-display text-lg font-bold text-primary font-mono">
                    {valorCalculado !== null ? formatCUP(valorCalculado) : '—'}
                  </p>
                  <p className="text-[10px] text-muted-foreground/60">
                    = {formatCUP(totalFactura)} × {factorNum}%
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Personas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Elaborado por</Label>
              <Select value={elaboradoPorId} onValueChange={setElaboradoPorId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {elaboradoPor.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Aprobado por</Label>
              <Select value={aprobadoPorId} onValueChange={setAprobadoPorId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {aprobadoPor.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Observaciones */}
          <div className="space-y-1.5">
            <Label className="text-xs">Observaciones</Label>
            <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Información adicional..." rows={2} />
          </div>

          {/* Escáner de la certificación (PDF o imagen) */}
          {certInicial ? (
            <SubirEscanerFactura
              refTipo="CERTIFICACION_OBRA"
              refId={certInicial.id}
              compacto
            />
          ) : (
            <SubirEscanerFacturaPendiente
              ref={escanerRef}
              refTipo="CERTIFICACION_OBRA"
              carpeta="construchub/certificaciones"
              compacto
            />
          )}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={cargando || !fecha || !valorCertificado}
            className="btn-shimmer bg-gradient-to-r from-primary to-accent text-primary-foreground"
          >
            {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            {certInicial ? 'Guardar cambios' : 'Crear certificación'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ===================================================================
// Subcomponentes
// ===================================================================

function StatMini({ icon, label, value, highlight }: { icon: React.ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <div className={cn('rounded-lg glass border border-border/50 px-3 py-2', highlight && 'border-primary/30')}>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-0.5">
        {icon}
        {label}
      </p>
      <p className={cn('text-sm font-mono font-semibold', highlight && 'text-primary')}>{value}</p>
    </div>
  )
}

function DatoFin({ label, valor, highlight }: { label: string; valor: string; highlight?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/20 border border-border/40 px-2 py-1.5">
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-0.5">{label}</p>
      <p className={cn('text-[11px] font-mono font-semibold', highlight && 'text-primary')}>{valor}</p>
    </div>
  )
}
