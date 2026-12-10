// ===================================================================
// COMPONENTE: Lista de Ofertas Comerciales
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
  useOfertas,
  useEliminarOferta,
  type OfertaListaItem,
} from '@/presentation/viewmodels/almacen-ofertas.viewmodel'
import { OfertaFormDialog } from './oferta-form-dialog'
import { DialogoAdjuntos } from '@/presentation/components/compartidos/dialogo-adjuntos'
import { GlowBadge, GradientText } from '@/presentation/components/ui-futurista'
import { toast } from 'sonner'
import type { EstadoDocumento } from '@/domain/types'
import { formatFechaUTC } from '@/lib/format'

const ESTADO_CONFIG: Record<EstadoDocumento, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  BORRADOR: { label: 'Borrador', variant: 'default' },
  EMITIDO: { label: 'Emitido', variant: 'info' },
  APROBADO: { label: 'Aprobado', variant: 'success' },
  ANULADO: { label: 'Anulado', variant: 'danger' },
}

export function OfertasList() {
  const { data: ofertas = [], isLoading } = useOfertas()
  const eliminarOferta = useEliminarOferta()

  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [ofertaEditar, setOfertaEditar] = useState<OfertaListaItem | null>(null)
  const [ofertaEliminar, setOfertaEliminar] = useState<OfertaListaItem | null>(null)
  const [ofertaAdjuntos, setOfertaAdjuntos] = useState<OfertaListaItem | null>(null)

  const ofertasFiltradas = ofertas.filter((o) => {
    const q = busqueda.toLowerCase()
    return (
      o.obra.nombre.toLowerCase().includes(q) ||
      o.objetoObra?.nombre.toLowerCase().includes(q) ||
      o.cliente?.nombre.toLowerCase().includes(q) ||
      o.observaciones?.toLowerCase().includes(q)
    )
  })

  const formatDate = (iso: string) => formatFechaUTC(iso)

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
              Ofertas <GradientText>Comerciales</GradientText>
            </h1>
            <p className="text-sm text-muted-foreground">
              {ofertas.length === 0
                ? 'Cree su primera oferta comercial'
                : `${ofertas.length} oferta(s) registrada(s)`}
            </p>
          </div>
        </div>
        <Button
          onClick={() => setModalCrear(true)}
          className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-shadow"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nueva Oferta
        </Button>
      </motion.div>

      {ofertas.length > 0 && (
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
      ) : ofertasFiltradas.length === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <Receipt className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground mb-4">
              {busqueda
                ? `No se encontraron ofertas con "${busqueda}"`
                : 'No hay ofertas registradas. Cree la primera.'}
            </p>
            <Button onClick={() => setModalCrear(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Crear primera oferta
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {ofertasFiltradas.map((oferta, idx) => {
              const estadoCfg = ESTADO_CONFIG[oferta.estado]
              return (
                <motion.div
                  key={oferta.id}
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
                              Oferta Comercial
                            </span>
                            <GlowBadge variant={estadoCfg.variant}>
                              {estadoCfg.label}
                            </GlowBadge>
                            {oferta.asociadoAFactura && (
                              <GlowBadge variant="info">
                                <Link2 className="h-3 w-3" />
                                Con factura
                              </GlowBadge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDate(oferta.fecha)}
                            {oferta.vale && (
                              <>
                                <span className="mx-1">·</span>
                                <Link2 className="h-3 w-3" />
                                Vale del {formatDate(oferta.vale.fecha)}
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
                          title="Adjuntar / ver escáner"
                          onClick={() => setOfertaAdjuntos(oferta)}
                        >
                          <Paperclip className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setOfertaEditar(oferta)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() => setOfertaEliminar(oferta)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                      <DatoMini icon={<Building2 className="h-3 w-3" />} label="Obra" valor={oferta.obra.nombre} />
                      <DatoMini icon={<HardHat className="h-3 w-3" />} label="Objeto" valor={oferta.objetoObra?.nombre ?? '—'} />
                      <DatoMini icon={<Receipt className="h-3 w-3" />} label="Cliente" valor={oferta.cliente?.nombre ?? '—'} />
                    </div>

                    {(oferta.elaboradoPor || oferta.aprobadoPor) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 border-t border-border/50 text-xs text-muted-foreground">
                        {oferta.elaboradoPor && (
                          <span>Elaboró: <strong className="text-foreground">{oferta.elaboradoPor.nombre}</strong></span>
                        )}
                        {oferta.aprobadoPor && (
                          <span>Aprobó: <strong className="text-foreground">{oferta.aprobadoPor.nombre}</strong></span>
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

      {/* Modal crear/editar */}
      <OfertaFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={false}
        ofertaInicial={null}
        onGuardar={async () => {
          toast.success('Oferta creada correctamente')
          setModalCrear(false)
        }}
      />

      {/* Diálogo de adjuntos (escáner PDF/imagen + visor in-app) */}
      <DialogoAdjuntos
        open={!!ofertaAdjuntos}
        onOpenChange={(open) => !open && setOfertaAdjuntos(null)}
        refTipo="OFERTA_COMERCIAL"
        refId={ofertaAdjuntos?.id ?? ''}
        titulo={`Oferta del ${ofertaAdjuntos ? formatDate(ofertaAdjuntos.fecha) : ''}`}
      />

      {/* Confirmar eliminación */}
      <AlertDialog open={!!ofertaEliminar} onOpenChange={(open) => !open && setOfertaEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar oferta comercial?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente la oferta comercial del{' '}
              {ofertaEliminar ? formatDate(ofertaEliminar.fecha) : ''}. El vale
              asociado quedará disponible nuevamente para futuras ofertas.
              Esta acción es irreversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!ofertaEliminar) return
                try {
                  await eliminarOferta.mutateAsync(ofertaEliminar.id)
                  toast.success('Oferta eliminada')
                  setOfertaEliminar(null)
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
