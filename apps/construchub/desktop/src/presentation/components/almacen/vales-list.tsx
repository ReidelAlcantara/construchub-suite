// ===================================================================
// COMPONENTE: Lista de Vales de Salida (con diseño futurista)
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Paperclip,
  Loader2,
  FileText,
  Calendar,
  Building2,
  HardHat,
  Package,
  Link2,
  ChevronRight,
  Download,
  History,
} from 'lucide-react'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import {
  useVales,
  useCrearVale,
  useEliminarVale,
  type ValeListaItem,
} from '@/presentation/viewmodels/almacen-vales.viewmodel'
import { ValeFormDialog } from './vale-form-dialog'
import { DialogoAdjuntos } from '@/presentation/components/compartidos/dialogo-adjuntos'
import { GlowBadge, GradientText } from '@/presentation/components/ui-futurista'
import { toast } from 'sonner'
import type { EstadoDocumento } from '@/domain/types'
import { formatFechaUTC, formatTiempoRelativo, formatFechaHoraLocal } from '@/lib/format'

interface ValesListProps {
  onSeleccionarVale: (id: string) => void
}

const ESTADO_CONFIG: Record<EstadoDocumento, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  BORRADOR: { label: 'Borrador', variant: 'default' },
  EMITIDO: { label: 'Emitido', variant: 'info' },
  APROBADO: { label: 'Aprobado', variant: 'success' },
  ANULADO: { label: 'Anulado', variant: 'danger' },
}

export function ValesList({ onSeleccionarVale }: ValesListProps) {
  const { data: vales = [], isLoading } = useVales()
  const crearVale = useCrearVale()
  const eliminarVale = useEliminarVale()

  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [valeEditar, setValeEditar] = useState<ValeListaItem | null>(null)
  const [valeEliminar, setValeEliminar] = useState<ValeListaItem | null>(null)
  const [valeAdjuntos, setValeAdjuntos] = useState<ValeListaItem | null>(null)

  // v1.41.0 — sello «Última edición»: estampa al usuario que ABRE el
  // vale (diálogo de edición o visor de adjuntos/escáner),
  // fire-and-forget, jamás bloquea la apertura.
  const abrirVale = (v: ValeListaItem, modo: 'editar' | 'adjuntos') => {
    fetch(`/api/almacen/vales/${v.id}/apertura`, { method: 'POST' }).catch(() => {})
    if (modo === 'editar') setValeEditar(v)
    else setValeAdjuntos(v)
  }

  const valesFiltrados = vales.filter((v) => {
    const q = busqueda.toLowerCase()
    return (
      v.obra.nombre.toLowerCase().includes(q) ||
      v.objetoObra?.nombre.toLowerCase().includes(q) ||
      v.cliente?.nombre.toLowerCase().includes(q) ||
      v.entregadoA?.nombre.toLowerCase().includes(q) ||
      v.observaciones?.toLowerCase().includes(q)
    )
  })

  const formatDate = (iso: string) => formatFechaUTC(iso)

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Encabezado */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
            <FileText className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Vales de <GradientText>Salida</GradientText>
            </h1>
            <p className="text-sm text-muted-foreground">
              {vales.length === 0
                ? 'Cree su primer vale de salida'
                : `${vales.length} vale(s) registrado(s)`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {vales.length > 0 && (
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                import('@/lib/export-excel').then(({ exportarExcelSimple }) => {
                  exportarExcelSimple(
                    'vales-salida',
                    'Vales',
                    vales.map((v) => ({
                      fecha: v.fecha,
                      cliente: v.cliente?.nombre ?? '',
                      entregadoA: v.entregadoA?.nombre ?? '',
                      solicitadoPor: v.solicitadoPor?.nombre ?? '',
                      elaboradoPor: v.elaboradoPor?.nombre ?? '',
                      aprobadoPor: v.aprobadoPor?.nombre ?? '',
                      obra: v.obra?.nombre ?? '',
                      objetoObra: v.objetoObra?.nombre ?? '',
                      estado: v.estado,
                      asociadoAOferta: v.asociadoAOferta ? 'Sí' : 'No',
                      observaciones: v.observaciones ?? '',
                    })),
                    [
                      { header: 'Fecha', key: 'fecha', format: 'date', width: 12 },
                      { header: 'Cliente', key: 'cliente', width: 25 },
                      { header: 'Entregado a', key: 'entregadoA', width: 22 },
                      { header: 'Solicitado por', key: 'solicitadoPor', width: 22 },
                      { header: 'Elaborado por', key: 'elaboradoPor', width: 22 },
                      { header: 'Aprobado por', key: 'aprobadoPor', width: 22 },
                      { header: 'Obra', key: 'obra', width: 25 },
                      { header: 'Objeto', key: 'objetoObra', width: 25 },
                      { header: 'Estado', key: 'estado', width: 12 },
                      { header: 'Asoc. oferta', key: 'asociadoAOferta', width: 12 },
                      { header: 'Observaciones', key: 'observaciones', width: 30 },
                    ],
                  )
                  toast.success('Excel exportado')
                })
              }}
              title="Exportar vales a Excel"
            >
              <Download className="mr-2 h-4 w-4" />
              Excel
            </Button>
          )}
          <Button
            onClick={() => setModalCrear(true)}
            className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-shadow"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nuevo Vale
          </Button>
        </div>
      </motion.div>

      {/* Stats */}
      {vales.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatChip
            icon={<FileText className="h-4 w-4" />}
            label="Total"
            value={vales.length}
            variant="primary"
          />
          <StatChip
            icon={<Package className="h-4 w-4" />}
            label="Con materiales"
            value={vales.filter((v) => v.totalMateriales > 0).length}
            variant="accent"
          />
          <StatChip
            icon={<Link2 className="h-4 w-4" />}
            label="Con oferta"
            value={vales.filter((v) => v.asociadoAOferta).length}
            variant="blue"
          />
          <StatChip
            icon={<Calendar className="h-4 w-4" />}
            label="Aprobados"
            value={vales.filter((v) => v.estado === 'APROBADO').length}
            variant="green"
          />
        </div>
      )}

      {/* Búsqueda */}
      {vales.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por obra, cliente, observaciones..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {/* Lista */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : valesFiltrados.length === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground mb-4">
              {busqueda
                ? `No se encontraron vales con "${busqueda}"`
                : 'No hay vales registrados. Cree el primero.'}
            </p>
            <Button onClick={() => setModalCrear(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Crear primer vale
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {valesFiltrados.map((vale, idx) => (
              <ValeCard
                key={vale.id}
                vale={vale}
                idx={idx}
                formatDate={formatDate}
                onEditar={() => abrirVale(vale, 'editar')}
                onEliminar={() => setValeEliminar(vale)}
                onAdjuntos={() => abrirVale(vale, 'adjuntos')}
                onAbrirDetalle={() => onSeleccionarVale(vale.id)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Modal crear */}
      <ValeFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crearVale.isPending}
        onGuardar={async (input) => {
          try {
            await crearVale.mutateAsync(input)
            toast.success('Vale creado correctamente')
            setModalCrear(false)
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al crear vale')
          }
        }}
      />

      {/* Diálogo de adjuntos (escáner PDF/imagen + visor in-app) */}
      <DialogoAdjuntos
        open={!!valeAdjuntos}
        onOpenChange={(open) => !open && setValeAdjuntos(null)}
        refTipo="VALE_SALIDA"
        refId={valeAdjuntos?.id ?? ''}
        titulo={`Vale del ${valeAdjuntos ? formatFechaUTC(valeAdjuntos.fecha) : ''}`}
      />
    </div>
  )
}

// ===================================================================
// Subcomponente: Card de Vale
// ===================================================================

function ValeCard({
  vale,
  idx,
  formatDate,
  onEditar,
  onEliminar,
  onAdjuntos,
  onAbrirDetalle,
}: {
  vale: ValeListaItem
  idx: number
  formatDate: (iso: string) => string
  onEditar: () => void
  onEliminar: () => void
  onAdjuntos: () => void
  onAbrirDetalle: () => void
}) {
  const estadoCfg = ESTADO_CONFIG[vale.estado]

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3, delay: idx * 0.05 }}
      whileHover={{ y: -2 }}
      onClick={onAbrirDetalle}
      className="group relative rounded-2xl border border-border bg-card/40 backdrop-blur-sm hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all overflow-hidden cursor-pointer"
    >
      {/* Indicador lateral */}
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary to-accent opacity-0 group-hover:opacity-100 transition-opacity" />

      <div className="p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display font-bold text-base text-foreground group-hover:text-primary transition-colors">
                  Vale de Salida
                </span>
                <GlowBadge variant={estadoCfg.variant}>
                  {estadoCfg.label}
                </GlowBadge>
                {vale.asociadoAOferta && (
                  <GlowBadge variant="info">
                    <Link2 className="h-3 w-3" />
                    Con oferta
                  </GlowBadge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatDate(vale.fecha)}
              </p>
            </div>
          </div>

          {/* Acciones */}
          <div
            className="flex items-center gap-1 flex-shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Adjuntar / ver escáner"
              onClick={onAdjuntos}
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onEditar}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              onClick={onEliminar}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Datos principales en grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
          <DatoMini
            icon={<Building2 className="h-3 w-3" />}
            label="Obra"
            valor={vale.obra.nombre}
          />
          <DatoMini
            icon={<HardHat className="h-3 w-3" />}
            label="Objeto"
            valor={vale.objetoObra?.nombre ?? '—'}
          />
          <DatoMini
            icon={<Package className="h-3 w-3" />}
            label="Materiales"
            valor={`${vale.totalMateriales} item(s)`}
          />
          <DatoMini
            icon={<FileText className="h-3 w-3" />}
            label="Cliente"
            valor={vale.cliente?.nombre ?? '—'}
          />
        </div>

        {/* Footer */}
        {(vale.entregadoA || vale.solicitadoPor || vale.elaboradoPor || vale.aprobadoPor) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 border-t border-border/50 text-xs text-muted-foreground">
            {vale.entregadoA && (
              <span>Entregado a: <strong className="text-foreground">{vale.entregadoA.nombre}</strong></span>
            )}
            {vale.solicitadoPor && (
              <span>Solicitado: <strong className="text-foreground">{vale.solicitadoPor.nombre}</strong></span>
            )}
            {vale.elaboradoPor && (
              <span>Elaboró: <strong className="text-foreground">{vale.elaboradoPor.nombre}</strong></span>
            )}
            {vale.aprobadoPor && (
              <span>Aprobó: <strong className="text-foreground">{vale.aprobadoPor.nombre}</strong></span>
            )}
          </div>
        )}

        {/* v1.41.0 — sello «Última edición» del vale: nombre + tiempo
            relativo; filas legadas sin sello caen al fallback (quien
            lo registró + última actualización). */}
        {(() => {
          const nombre = vale.nombreUltimaEdicion ?? vale.nombreResponsable
          const fecha = vale.ultimaEdicionEn ?? vale.updatedAt
          return (
            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 border-t border-border/50 text-xs text-muted-foreground"
              title={`Última edición: ${nombre} · ${formatFechaHoraLocal(fecha)}`}
            >
              <span className="flex items-center gap-1">
                <History className="h-3 w-3 text-primary/70" />
                Última edición: <strong className="text-foreground">{nombre}</strong>
                <span>· {formatTiempoRelativo(fecha)}</span>
              </span>
            </div>
          )
        })()}

        {/* CTA ver detalle */}
        <div className="mt-3 pt-3 border-t border-border/50 flex items-center justify-end text-xs">
          <span className="flex items-center gap-1 text-primary font-medium group-hover:gap-2 transition-all">
            Ver detalle y materiales
            <ChevronRight className="h-3 w-3" />
          </span>
        </div>
      </div>
    </motion.div>
  )
}

function DatoMini({
  icon,
  label,
  valor,
}: {
  icon: React.ReactNode
  label: string
  valor: string
}) {
  return (
    <div className="rounded-lg bg-muted/30 border border-border/40 px-2.5 py-1.5">
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-0.5">
        {icon}
        {label}
      </p>
      <p className="text-xs font-medium truncate">{valor}</p>
    </div>
  )
}

function StatChip({
  icon,
  label,
  value,
  variant,
}: {
  icon: React.ReactNode
  label: string
  value: number
  variant: 'primary' | 'accent' | 'blue' | 'green'
}) {
  const colors = {
    primary: 'bg-primary/10 text-primary',
    accent: 'bg-accent/10 text-accent',
    blue: 'bg-blue-500/10 text-blue-500',
    green: 'bg-green-500/10 text-green-500',
  }[variant]

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-card/40 backdrop-blur-sm p-3 flex items-center gap-2"
    >
      <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${colors}`}>
        {icon}
      </div>
      <div>
        <p className="font-display text-xl font-bold leading-none">{value}</p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">{label}</p>
      </div>
    </motion.div>
  )
}
