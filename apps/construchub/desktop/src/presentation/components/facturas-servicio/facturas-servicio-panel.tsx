// ===================================================================
// COMPONENTE: Módulo Facturas de Servicios (7 categorías)
// ===================================================================

'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Receipt, Plus, Search, Trash2, Loader2, Pencil, Calendar, Wallet,
  Utensils, BedDouble, Car, Truck, Box, Hammer, Mountain,
  Paperclip,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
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
  useFacturasServicio,
  useCrearFacturaServicio,
  useEditarFacturaServicio,
  useEliminarFacturaServicio,
  type FacturaServicioItem,
} from '@/presentation/viewmodels/facturas-servicio.viewmodel'
import { GlowBadge, GradientText } from '@/presentation/components/ui-futurista'
import { FacturaServicioFormDialog } from './factura-servicio-form-dialog'
import { DialogoAdjuntos } from '@/presentation/components/compartidos/dialogo-adjuntos'
import { toast } from 'sonner'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import type { CategoriaFacturaServicio, EstadoDocumento } from '@/domain/types'
import { cn } from '@/lib/utils'
import { formatFechaUTC as formatDate } from '@/lib/format'

const CATEGORIAS: { id: CategoriaFacturaServicio; label: string; icon: typeof Receipt; color: string }[] = [
  { id: 'ALIMENTACION', label: 'Alimentación', icon: Utensils, color: 'bg-orange-500/10 text-orange-500' },
  { id: 'ALOJAMIENTO', label: 'Alojamiento', icon: BedDouble, color: 'bg-purple-500/10 text-purple-500' },
  { id: 'TAXICUBA', label: 'TaxiCuba', icon: Car, color: 'bg-blue-500/10 text-blue-500' },
  { id: 'TRANSCARGO', label: 'Transcargo', icon: Truck, color: 'bg-cyan-500/10 text-cyan-500' },
  { id: 'EPROB', label: 'EPROB', icon: Box, color: 'bg-green-500/10 text-green-500' },
  { id: 'MATERIALES_CONSTRUCCION', label: 'Materiales', icon: Hammer, color: 'bg-amber-500/10 text-amber-500' },
  { id: 'ESCAMBRAY', label: 'Escambray', icon: Mountain, color: 'bg-teal-500/10 text-teal-500' },
]

const ESTADO_CONFIG: Record<EstadoDocumento, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  BORRADOR: { label: 'Borrador', variant: 'default' },
  EMITIDO: { label: 'Emitido', variant: 'info' },
  APROBADO: { label: 'Aprobado', variant: 'success' },
  ANULADO: { label: 'Anulado', variant: 'danger' },
}

function formatCUP(valor: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor) + ' CUP'
}

const MESES_CORTOS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

/** Clave de mes (YYYY-MM) de una factura. */
function claveMes(fechaISO: string): string {
  return fechaISO.slice(0, 7)
}

/** Etiqueta legible del mes («Octubre 2026»). */
function etiquetaMes(clave: string): string {
  const [anio, mes] = clave.split('-')
  const idx = parseInt(mes, 10) - 1
  return `${MESES_CORTOS[idx] ?? mes} ${anio}`
}


export function FacturasServicioPanel() {
  const [categoriaActiva, setCategoriaActiva] = useState<CategoriaFacturaServicio | 'TODAS'>('TODAS')
  const { data: facturas = [], isLoading } = useFacturasServicio(
    categoriaActiva === 'TODAS' ? undefined : categoriaActiva,
  )
  const crear = useCrearFacturaServicio()
  const editar = useEditarFacturaServicio()
  const { offline } = usePuedeEscribir()
  const eliminar = useEliminarFacturaServicio()
  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [editarTarget, setEditarTarget] = useState<FacturaServicioItem | null>(null)
  const [eliminarTarget, setEliminarTarget] = useState<FacturaServicioItem | null>(null)
  const [facturaAdjuntos, setFacturaAdjuntos] = useState<FacturaServicioItem | null>(null)
  // v1.42.0 — organización por meses: filtro de mes («TODOS» = agrupadas).
  const [mesActivo, setMesActivo] = useState<string | 'TODOS'>('TODOS')

  // Meses presentes en los datos (desc), para el filtro.
  const mesesDisponibles = useMemo(() => {
    const claves = new Set(facturas.map((f) => claveMes(f.fecha)))
    return Array.from(claves).sort().reverse()
  }, [facturas])

  const filtradas = useMemo(
    () =>
      facturas
        .filter((f) => {
          const q = busqueda.toLowerCase()
          const coincideBusqueda =
            f.numeroFactura.toLowerCase().includes(q) ||
            f.servicio?.nombre.toLowerCase().includes(q) ||
            f.observaciones?.toLowerCase().includes(q)
          const coincideMes =
            mesActivo === 'TODOS' || claveMes(f.fecha) === mesActivo
          return coincideBusqueda && coincideMes
        })
        // Más recientes primero (la organización por meses asume
        // orden cronológico descendente).
        .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)),
    [facturas, busqueda, mesActivo],
  )

  // Agrupación por mes (para «TODOS» o para el mes activo).
  const grupos = useMemo(() => {
    const mapa = new Map<string, FacturaServicioItem[]>()
    for (const f of filtradas) {
      const clave = claveMes(f.fecha)
      if (!mapa.has(clave)) mapa.set(clave, [])
      mapa.get(clave)!.push(f)
    }
    return Array.from(mapa.entries())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([clave, items]) => ({
        clave,
        etiqueta: etiquetaMes(clave),
        items,
        total: items.reduce((sum, f) => sum + f.monto, 0),
      }))
  }, [filtradas])

  const totalMonto = filtradas.reduce((sum, f) => sum + f.monto, 0)

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
          <Receipt className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Facturas de <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Servicios</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            7 categorías de facturas de servicios
          </p>
        </div>
      </motion.div>

      {/* Filtro por categoría - tabs futuristas */}
      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-card/40 border border-border backdrop-blur-sm">
        <button
          onClick={() => setCategoriaActiva('TODAS')}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
            categoriaActiva === 'TODAS'
              ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
          )}
        >
          <Receipt className="h-4 w-4" />
          Todas
        </button>
        {CATEGORIAS.map((cat) => {
          const Icon = cat.icon
          const activo = categoriaActiva === cat.id
          return (
            <button
              key={cat.id}
              onClick={() => setCategoriaActiva(cat.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                activo
                  ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
              )}
            >
              <Icon className="h-4 w-4" />
              {cat.label}
            </button>
          )
        })}
      </div>

      {/* Stats y búsqueda */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
            <Receipt className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {categoriaActiva === 'TODAS'
                ? 'Todas las Facturas'
                : CATEGORIAS.find((c) => c.id === categoriaActiva)?.label}
            </h2>
            <p className="text-sm text-muted-foreground">
              {filtradas.length} factura(s) · Total: <strong className="text-foreground">{formatCUP(totalMonto)}</strong>
            </p>
          </div>
        </div>
        <Button
          onClick={() => setModalCrear(true)}
          title={offline ? 'Se guardará cuando recuperes conexión' : undefined}
          className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nueva Factura{offline ? ' (offline)' : ''}
        </Button>
      </div>

      {facturas.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por número, servicio..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {/* v1.42.0 — Filtro y organización por meses: «Todos» agrupa las
          facturas por mes con subtotales; un mes concreto filtra. */}
      {mesesDisponibles.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-card/40 border border-border backdrop-blur-sm max-w-3xl">
          <button
            onClick={() => setMesActivo('TODOS')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
              mesActivo === 'TODOS'
                ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
            )}
          >
            <Calendar className="h-3.5 w-3.5" />
            Todos los meses
          </button>
          {mesesDisponibles.map((clave) => {
            const activo = mesActivo === clave
            return (
              <button
                key={clave}
                onClick={() => setMesActivo(clave)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-medium transition-all font-mono',
                  activo
                    ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
                )}
                title={etiquetaMes(clave)}
              >
                {etiquetaMes(clave)}
              </button>
            )
          })}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtradas.length === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <Receipt className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No hay facturas registradas en esta categoría.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {grupos.map((grupo) => (
            <div key={grupo.clave} className="space-y-3">
              {/* Cabecera del mes: etiqueta + total del mes */}
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 border border-primary/25 flex items-center justify-center flex-shrink-0">
                  <Calendar className="h-4 w-4 text-primary" />
                </div>
                <h3 className="font-display text-base font-bold tracking-tight">
                  {grupo.etiqueta}
                </h3>
                <span className="h-px flex-1 bg-border/60" />
                <p className="text-xs text-muted-foreground flex-shrink-0">
                  {grupo.items.length} factura{grupo.items.length !== 1 ? 's' : ''} ·{' '}
                  <strong className="text-foreground">{formatCUP(grupo.total)}</strong>
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <AnimatePresence>
                  {grupo.items.map((f, idx) => {
                    const estadoCfg = ESTADO_CONFIG[f.estado]
                    const catCfg = CATEGORIAS.find((c) => c.id === f.categoria)
                    const Icon = catCfg?.icon ?? Receipt
                    return (
                      <motion.div
                        key={f.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2, delay: idx * 0.03 }}
                        whileHover={{ y: -3 }}
                        className="group relative rounded-2xl border border-border bg-card/40 backdrop-blur-sm hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all overflow-hidden"
                      >
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary to-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0', catCfg?.color)}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => setFacturaAdjuntos(f)}
                          title="Adjuntar / ver escáner"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => setEditarTarget(f)}
                          title="Editar factura"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => setEliminarTarget(f)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <p className="font-mono text-sm font-semibold truncate">
                        {f.numeroFactura}
                      </p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatDate(f.fecha)}
                      </p>
                    </div>

                    <div className="mt-3 pt-3 border-t border-border/50">
                      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-0.5">
                        <Wallet className="h-3 w-3" />
                        Monto
                      </p>
                      <p className="font-display text-lg font-bold text-primary">
                        {formatCUP(f.monto)}
                      </p>
                    </div>

                    {f.servicio && (
                      <p className="text-xs text-muted-foreground mt-2 truncate">
                        Servicio: <strong className="text-foreground">{f.servicio.nombre}</strong>
                      </p>
                    )}

                    <div className="mt-2">
                      <GlowBadge variant={estadoCfg.variant}>{estadoCfg.label}</GlowBadge>
                    </div>
                  </div>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!eliminarTarget} onOpenChange={(open) => !open && setEliminarTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar factura?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente la factura{' '}
              <strong>{eliminarTarget?.numeroFactura}</strong>. Esta acción es irreversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!eliminarTarget) return
                try {
                  await eliminar.mutateAsync(eliminarTarget.id)
                  toast.success('Factura eliminada')
                  setEliminarTarget(null)
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : 'Error')
                }
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal crear / editar factura de servicio */}
      <FacturaServicioFormDialog
        open={modalCrear || !!editarTarget}
        onOpenChange={(open) => {
          if (!open) {
            setModalCrear(false)
            setEditarTarget(null)
          }
        }}
        cargando={crear.isPending || editar.isPending}
        categoriaPredefinida={
          categoriaActiva !== 'TODAS' && !editarTarget ? categoriaActiva : null
        }
        facturaInicial={editarTarget}
        onGuardar={async (input) => {
          // Modo edición: PATCH sobre la factura existente
          if (editarTarget) {
            try {
              await editar.mutateAsync({ id: editarTarget.id, ...input })
              toast.success('Factura actualizada correctamente')
              setEditarTarget(null)
              return { id: editarTarget.id }
            } catch (error) {
              toast.error(error instanceof Error ? error.message : 'Error al actualizar factura')
            }
            return
          }
          // Modo creación
          try {
            const factura = await crear.mutateAsync(input) as { id?: string } | null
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
        refTipo="FACTURA_SERVICIO"
        refId={facturaAdjuntos?.id ?? ''}
        titulo={facturaAdjuntos ? `Factura ${facturaAdjuntos.numeroFactura}` : ''}
      />
    </div>
  )
}
