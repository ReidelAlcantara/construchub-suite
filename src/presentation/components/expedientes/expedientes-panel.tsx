// ===================================================================
// COMPONENTE: Módulo Expedientes de Obra
// ===================================================================
// Cada objeto de obra tiene un expediente 1:1 que centraliza:
// - Contrato, solicitud de trabajo, certificaciones
// - Actas (inicio, inspección, entrega-recepción)
// - Planos, licencias, especificaciones técnicas
// - Libro de obra, cronograma, control de calidad
// - Presupuesto, liquidación
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FolderOpen, Plus, Search, ChevronRight, FileText, HardHat,
  Building2, Calendar, ShieldCheck, AlertCircle, Loader2,
  Trash2, FilePlus2, X, Save,
  type LucideIcon,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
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
  useExpedientes, useAgregarDocumento, useEliminarDocumento,
  useActualizarExpediente, type ExpedienteItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import { GradientText, GlowBadge } from '@/presentation/components/ui-futurista'
import { toast } from 'sonner'
import type { EstadoExpediente, TipoDocumentoExpediente } from '@/domain/types'
import { cn } from '@/lib/utils'

// Configuración de tipos de documento
const TIPOS_DOC: { id: TipoDocumentoExpediente; label: string; icon: LucideIcon; color: string }[] = [
  { id: 'CONTRATO', label: 'Contrato', icon: FileText, color: 'bg-violet-500/10 text-violet-400' },
  { id: 'SOLICITUD_TRABAJO', label: 'Solicitud de Trabajo', icon: FilePlus2, color: 'bg-blue-500/10 text-blue-400' },
  { id: 'CERTIFICACION', label: 'Certificación', icon: ShieldCheck, color: 'bg-cyan-500/10 text-cyan-400' },
  { id: 'ACTA_INICIO', label: 'Acta de Inicio', icon: FileText, color: 'bg-green-500/10 text-green-400' },
  { id: 'ACTA_INSPECCION', label: 'Acta de Inspección', icon: FileText, color: 'bg-yellow-500/10 text-yellow-400' },
  { id: 'ACTA_ENTREGA_RECEPCION', label: 'Acta de Entrega-Recepción', icon: FileText, color: 'bg-orange-500/10 text-orange-400' },
  { id: 'PLANO', label: 'Plano', icon: FileText, color: 'bg-pink-500/10 text-pink-400' },
  { id: 'LICENCIA', label: 'Licencia', icon: FileText, color: 'bg-red-500/10 text-red-400' },
  { id: 'ESPECIFICACION_TECNICA', label: 'Especificación Técnica', icon: FileText, color: 'bg-teal-500/10 text-teal-400' },
  { id: 'CRONOGRAMA', label: 'Cronograma', icon: Calendar, color: 'bg-indigo-500/10 text-indigo-400' },
  { id: 'CONTROL_CALIDAD', label: 'Control de Calidad', icon: ShieldCheck, color: 'bg-emerald-500/10 text-emerald-400' },
  { id: 'LIBRO_OBRA', label: 'Libro de Obra', icon: FileText, color: 'bg-slate-500/10 text-slate-400' },
  { id: 'PRESUPUESTO', label: 'Presupuesto', icon: FileText, color: 'bg-amber-500/10 text-amber-400' },
  { id: 'LIQUIDACION', label: 'Liquidación', icon: FileText, color: 'bg-rose-500/10 text-rose-400' },
  { id: 'OTRO', label: 'Otro', icon: FileText, color: 'bg-gray-500/10 text-gray-400' },
]

const ESTADO_CONFIG: Record<EstadoExpediente, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  ABIERTO: { label: 'Abierto', variant: 'success' },
  EN_REVISION: { label: 'En Revisión', variant: 'warning' },
  CERRADO: { label: 'Cerrado', variant: 'default' },
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function ExpedientesPanel() {
  const { data: expedientes = [], isLoading } = useExpedientes()
  const [busqueda, setBusqueda] = useState('')
  const [expedienteSel, setExpedienteSel] = useState<ExpedienteItem | null>(null)

  const filtrados = expedientes.filter((e) => {
    const q = busqueda.toLowerCase()
    return (
      e.objetoObra.nombre.toLowerCase().includes(q) ||
      e.objetoObra.constructorContratado.toLowerCase().includes(q) ||
      e.objetoObra.numeroContrato.toLowerCase().includes(q) ||
      e.objetoObra.obra.nombre.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Encabezado */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
          <FolderOpen className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Expedientes de <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Obra</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {expedientes.length} expediente(s) · Documentación completa de cada objeto de obra
          </p>
        </div>
      </motion.div>

      {/* Búsqueda */}
      {expedientes.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por obra, objeto, constructor, contrato..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {/* Lista o detalle */}
      {expedienteSel ? (
        <ExpedienteDetalle
          expediente={expedienteSel}
          onVolver={() => setExpedienteSel(null)}
        />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtrados.length === 0 ? (
        <Card className="border-dashed border-2 border-border glass">
          <CardContent className="p-12 text-center">
            <FolderOpen className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              {busqueda
                ? `No se encontraron expedientes con "${busqueda}"`
                : 'No hay expedientes. Se crean automáticamente al crear objetos de obra.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence>
            {filtrados.map((exp, idx) => (
              <ExpedienteCard
                key={exp.id}
                expediente={exp}
                idx={idx}
                onClick={() => setExpedienteSel(exp)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}

// ===================================================================
// Card de expediente
// ===================================================================

function ExpedienteCard({
  expediente,
  idx,
  onClick,
}: {
  expediente: ExpedienteItem
  idx: number
  onClick: () => void
}) {
  const estadoCfg = ESTADO_CONFIG[expediente.estado]
  const oo = expediente.objetoObra

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3, delay: idx * 0.05 }}
      whileHover={{ y: -3 }}
      onClick={onClick}
      className="group relative rounded-2xl glass border-glow p-5 cursor-pointer"
    >
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary to-accent opacity-0 group-hover:opacity-100 transition-opacity rounded-l-2xl" />

      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
            <FolderOpen className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display font-bold text-base text-foreground group-hover:text-primary transition-colors truncate">
              {oo.nombre}
            </h3>
            <p className="text-xs text-muted-foreground/70 truncate mt-0.5">
              {oo.obra.nombre} · {oo.obra.cadenaHotelera}
            </p>
          </div>
        </div>
        <GlowBadge variant={estadoCfg.variant}>{estadoCfg.label}</GlowBadge>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <DatoMini icon={<HardHat className="h-3 w-3" />} label="Constructor" valor={oo.constructorContratado} />
        <DatoMini icon={<FileText className="h-3 w-3" />} label="Contrato" valor={oo.numeroContrato} />
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-border/30">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[10px]">
            <FileText className="h-3 w-3 mr-1" />
            {expediente.totalDocumentos} doc(s)
          </Badge>
          <span className="text-[10px] text-muted-foreground/50">
            Abierto: {formatDate(expediente.createdAt)}
          </span>
        </div>
        <span className="flex items-center gap-1 text-xs text-primary font-medium group-hover:gap-2 transition-all">
          Abrir
          <ChevronRight className="h-3 w-3" />
        </span>
      </div>
    </motion.div>
  )
}

// ===================================================================
// Detalle del expediente
// ===================================================================

function ExpedienteDetalle({
  expediente,
  onVolver,
}: {
  expediente: ExpedienteItem
  onVolver: () => void
}) {
  const agregarDoc = useAgregarDocumento()
  const eliminarDoc = useEliminarDocumento()
  const actualizarExp = useActualizarExpediente()

  const [modalDoc, setModalDoc] = useState(false)
  const [docEliminar, setDocEliminar] = useState<string | null>(null)

  const oo = expediente.objetoObra
  const estadoCfg = ESTADO_CONFIG[expediente.estado]

  // Agrupar documentos por tipo
  const docsPorTipo = expediente.documentos.reduce((acc, doc) => {
    if (!acc[doc.tipo]) acc[doc.tipo] = []
    acc[doc.tipo].push(doc)
    return acc
  }, {} as Record<string, typeof expediente.documentos>)

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Breadcrumb + volver */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <button onClick={onVolver} className="hover:text-foreground transition-colors">
          Expedientes
        </button>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground font-medium">{oo.nombre}</span>
      </div>

      {/* Encabezado */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="glass rounded-2xl p-6 border-glow"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
              <FolderOpen className="h-7 w-7 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">{oo.nombre}</h1>
              <p className="text-sm text-muted-foreground mt-1">
                {oo.obra.nombre} · {oo.obra.cadenaHotelera}
              </p>
            </div>
          </div>
          <GlowBadge variant={estadoCfg.variant}>{estadoCfg.label}</GlowBadge>
        </div>

        {/* Datos del objeto */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <DatoMini icon={<HardHat className="h-3 w-3" />} label="Constructor" valor={oo.constructorContratado} />
          <DatoMini icon={<FileText className="h-3 w-3" />} label="No. Contrato" valor={oo.numeroContrato} />
          <DatoMini icon={<Calendar className="h-3 w-3" />} label="Apertura" valor={formatDate(expediente.createdAt)} />
          <DatoMini icon={<FileText className="h-3 w-3" />} label="Documentos" valor={`${expediente.totalDocumentos}`} />
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-2 mt-4 pt-4 border-t border-border/30">
          <Button onClick={() => setModalDoc(true)} className="btn-shimmer bg-gradient-to-r from-primary to-accent text-primary-foreground">
            <Plus className="mr-2 h-4 w-4" />
            Agregar documento
          </Button>
          {expediente.estado !== 'CERRADO' && (
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await actualizarExp.mutateAsync({
                    objetoObraId: expediente.objetoObraId,
                    estado: 'CERRADO',
                  })
                  toast.success('Expediente cerrado')
                  onVolver()
                } catch (e) {
                  toast.error('Error al cerrar expediente')
                }
              }}
            >
              Cerrar expediente
            </Button>
          )}
        </div>
      </motion.div>

      {/* Documentos agrupados por tipo */}
      {expediente.documentos.length === 0 ? (
        <Card className="border-dashed border-2 border-border glass">
          <CardContent className="p-8 text-center">
            <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground mb-2">
              No hay documentos en este expediente.
            </p>
            <p className="text-xs text-muted-foreground/60 mb-4">
              Agregue contrato, solicitud de trabajo, certificaciones, actas, planos, etc.
            </p>
            <Button onClick={() => setModalDoc(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Agregar primer documento
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {TIPOS_DOC.map((tipoCfg) => {
            const docs = docsPorTipo[tipoCfg.id]
            if (!docs || docs.length === 0) return null
            const Icon = tipoCfg.icon
            return (
              <motion.div
                key={tipoCfg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="glass rounded-2xl p-5"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center', tipoCfg.color)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-display font-semibold text-sm">{tipoCfg.label}</h3>
                  <Badge variant="outline" className="text-[10px]">{docs.length}</Badge>
                </div>
                <div className="space-y-2">
                  {docs.map((doc) => (
                    <div
                      key={doc.id}
                      className="group flex items-center justify-between p-2.5 rounded-lg bg-muted/20 hover:bg-muted/40 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <FileText className="h-4 w-4 text-muted-foreground/50 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{doc.titulo}</p>
                          <p className="text-[10px] text-muted-foreground/60">
                            {formatDate(doc.fecha)}
                            {doc.descripcion && ` · ${doc.descripcion}`}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive transition-opacity"
                        onClick={() => setDocEliminar(doc.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Modal agregar documento */}
      <DocumentoFormDialog
        open={modalDoc}
        onOpenChange={setModalDoc}
        cargando={agregarDoc.isPending}
        onGuardar={async (input) => {
          try {
            await agregarDoc.mutateAsync({ ...input, expedienteId: expediente.id })
            toast.success('Documento agregado')
            setModalDoc(false)
          } catch (e) {
            toast.error('Error al agregar documento')
          }
        }}
      />

      {/* Confirmar eliminación documento */}
      <AlertDialog open={!!docEliminar} onOpenChange={(open) => !open && setDocEliminar(null)}>
        <AlertDialogContent className="glass-strong">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar documento?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente el documento del expediente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!docEliminar) return
                try {
                  await eliminarDoc.mutateAsync({ expedienteId: expediente.id, docId: docEliminar })
                  toast.success('Documento eliminado')
                  setDocEliminar(null)
                } catch (e) {
                  toast.error('Error al eliminar')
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
// Formulario de documento
// ===================================================================

function DocumentoFormDialog({
  open,
  onOpenChange,
  cargando,
  onGuardar,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  cargando: boolean
  onGuardar: (input: {
    tipo: TipoDocumentoExpediente
    titulo: string
    descripcion?: string
    fecha?: string
  }) => Promise<void>
}) {
  const [tipo, setTipo] = useState<TipoDocumentoExpediente>('CONTRATO')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tipo || !titulo.trim()) return
    await onGuardar({
      tipo,
      titulo: titulo.trim(),
      descripcion: descripcion.trim() || undefined,
      fecha,
    })
    // Reset
    setTipo('CONTRATO')
    setTitulo('')
    setDescripcion('')
    setFecha(new Date().toISOString().slice(0, 10))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg glass-strong">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FilePlus2 className="h-5 w-5 text-primary" />
            Agregar documento al expediente
          </DialogTitle>
          <DialogDescription>
            Registre un documento en el expediente de obra.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs">Tipo de documento *</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoDocumentoExpediente)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIPOS_DOC.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Título *</Label>
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej. Contrato de construcción 2026" autoFocus required />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Fecha</Label>
            <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Descripción</Label>
            <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Información adicional..." rows={2} />
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
            <X className="mr-2 h-4 w-4" />Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={cargando || !titulo.trim()}>
            {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Guardar documento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ===================================================================
// DatoMini
// ===================================================================

function DatoMini({ icon, label, valor }: { icon: React.ReactNode; label: string; valor: string }) {
  return (
    <div className="rounded-lg bg-muted/20 border border-border/40 px-2.5 py-1.5">
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold mb-0.5">
        {icon}
        {label}
      </p>
      <p className="text-xs font-medium truncate">{valor}</p>
    </div>
  )
}
