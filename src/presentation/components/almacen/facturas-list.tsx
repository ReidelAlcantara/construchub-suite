// ===================================================================
// COMPONENTE: Lista de Facturas Comerciales
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  Receipt,
  Calendar,
  Building2,
  HardHat,
  Link2,
  ChevronRight,
  Paperclip,
} from 'lucide-react'
import {
  Card,
  CardContent,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  useFacturas,
  useEliminarFactura,
  useCrearFactura,
  type FacturaListaItem,
} from '@/presentation/viewmodels/almacen-ofertas.viewmodel'
import { FacturaFormDialog } from './factura-form-dialog'
import { DialogoAdjuntos } from '@/presentation/components/compartidos/dialogo-adjuntos'
import { GlowBadge, GradientText } from '@/presentation/components/ui-futurista'
import { toast } from 'sonner'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import type { EstadoDocumento } from '@/domain/types'

const ESTADO_CONFIG: Record<EstadoDocumento, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  BORRADOR: { label: 'Borrador', variant: 'default' },
  EMITIDO: { label: 'Emitido', variant: 'info' },
  APROBADO: { label: 'Aprobado', variant: 'success' },
  ANULADO: { label: 'Anulado', variant: 'danger' },
}

export function FacturasList() {
  const { data: facturas = [], isLoading } = useFacturas()
  const eliminarFactura = useEliminarFactura()
  const crearFactura = useCrearFactura()
  const { offline } = usePuedeEscribir()

  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [facturaEliminar, setFacturaEliminar] = useState<FacturaListaItem | null>(null)
  const [facturaAdjuntos, setFacturaAdjuntos] = useState<FacturaListaItem | null>(null)

  const facturasFiltradas = facturas.filter((f) => {
    const q = busqueda.toLowerCase()
    return (
      f.obra.nombre.toLowerCase().includes(q) ||
      f.objetoObra?.nombre.toLowerCase().includes(q) ||
      f.cliente?.nombre.toLowerCase().includes(q) ||
      f.observaciones?.toLowerCase().includes(q)
    )
  })

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('es-CU', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
            <Receipt className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Facturas <GradientText>Comerciales</GradientText>
            </h1>
            <p className="text-sm text-muted-foreground">
              {facturas.length === 0
                ? 'Cree su primera factura comercial'
                : `${facturas.length} factura(s) registrada(s)`}
            </p>
          </div>
        </div>
        <Button
          onClick={() => setModalCrear(true)}
          title={offline ? 'Se guardará cuando recuperes conexión' : undefined}
          className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-shadow"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nueva Factura{offline ? ' (offline)' : ''}
        </Button>
      </motion.div>

      {facturas.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por obra, cliente..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : facturasFiltradas.length === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <Receipt className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground mb-4">
              {busqueda
                ? `No se encontraron facturas con "${busqueda}"`
                : 'No hay facturas registradas. Cree la primera.'}
            </p>
            <Button onClick={() => setModalCrear(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Crear primera factura
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {facturasFiltradas.map((factura, idx) => {
              const estadoCfg = ESTADO_CONFIG[factura.estado]
              return (
                <motion.div
                  key={factura.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.3, delay: idx * 0.05 }}
                  whileHover={{ y: -2 }}
                  className="group relative rounded-2xl border border-border bg-card/40 backdrop-blur-sm hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all overflow-hidden"
                >
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary to-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                          <Receipt className="h-5 w-5 text-primary" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-display font-bold text-base text-foreground group-hover:text-primary transition-colors">
                              Factura Comercial
                            </span>
                            <GlowBadge variant={estadoCfg.variant}>
                              {estadoCfg.label}
                            </GlowBadge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDate(factura.fecha)}
                            {factura.oferta && (
                              <>
                                <span className="mx-1">·</span>
                                <Link2 className="h-3 w-3" />
                                Oferta del {formatDate(factura.oferta.fecha)}
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setFacturaAdjuntos(factura)}
                          title="Adjuntar / ver escáner"
                        >
                          <Paperclip className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => setFacturaEliminar(factura)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                      <DatoMini icon={<Building2 className="h-3 w-3" />} label="Obra" valor={factura.obra.nombre} />
                      <DatoMini icon={<HardHat className="h-3 w-3" />} label="Objeto" valor={factura.objetoObra?.nombre ?? '—'} />
                      <DatoMini icon={<Receipt className="h-3 w-3" />} label="Cliente" valor={factura.cliente?.nombre ?? '—'} />
                    </div>

                    {(factura.elaboradoPor || factura.aprobadoPor) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 border-t border-border/50 text-xs text-muted-foreground">
                        {factura.elaboradoPor && (
                          <span>Elaboró: <strong className="text-foreground">{factura.elaboradoPor.nombre}</strong></span>
                        )}
                        {factura.aprobadoPor && (
                          <span>Aprobó: <strong className="text-foreground">{factura.aprobadoPor.nombre}</strong></span>
                        )}
                      </div>
                    )}

                    <div className="mt-3 pt-3 border-t border-border/50 flex items-center justify-end text-xs">
                      <span className="flex items-center gap-1 text-primary font-medium group-hover:gap-2 transition-all">
                        Ver detalle
                        <ChevronRight className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Modal crear */}
      <FacturaFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crearFactura.isPending}
        facturaInicial={null}
        onGuardar={async (input) => {
          try {
            const factura = await crearFactura.mutateAsync(input) as { id?: string } | null
            toast.success('Factura creada correctamente')
            setModalCrear(false)
            return { id: factura?.id }
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al crear factura')
          }
        }}
      />

      {/* Diálogo de adjuntos (escáner PDF) */}
      <DialogoAdjuntos
        open={!!facturaAdjuntos}
        onOpenChange={(open) => !open && setFacturaAdjuntos(null)}
        refTipo="FACTURA_COMERCIAL"
        refId={facturaAdjuntos?.id ?? ''}
        titulo={`Factura del ${facturaAdjuntos ? formatDate(facturaAdjuntos.fecha) : ''}`}
      />

      {/* Confirmar eliminación */}
      <AlertDialog open={!!facturaEliminar} onOpenChange={(open) => !open && setFacturaEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar factura comercial?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente la factura comercial del{' '}
              {facturaEliminar ? formatDate(facturaEliminar.fecha) : ''}. La oferta
              asociada quedará disponible nuevamente para futuras facturas.
              Esta acción es irreversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!facturaEliminar) return
                try {
                  await eliminarFactura.mutateAsync(facturaEliminar.id)
                  toast.success('Factura eliminada')
                  setFacturaEliminar(null)
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : 'Error al eliminar')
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

function DatoMini({ icon, label, valor }: { icon: React.ReactNode; label: string; valor: string }) {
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
