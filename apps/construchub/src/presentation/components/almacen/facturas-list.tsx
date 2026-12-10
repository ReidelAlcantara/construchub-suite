// ===================================================================
// COMPONENTE: Lista de Facturas Comerciales
// ===================================================================
// Sprint 2 · Capa 3: migrada a la DataTable unificada (orden por
// columna, paginación, densidad y vista tarjeta en móvil). Se retira
// el botón "editar" decorativo (no tenía funcionalidad asociada).
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Plus,
  Search,
  Trash2,
  Receipt,
  Link2,
  Paperclip,
} from 'lucide-react'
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
import { GradientText } from '@/presentation/components/ui-futurista'
import { EstadoBadge } from '@/presentation/components/compartidos/estado-badge'
import { DataTable, type ColumnaTabla } from '@/presentation/components/compartidos/data-table'
import { toast } from 'sonner'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { formatFechaUTC } from '@/lib/format'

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

  const formatDate = (iso: string) => formatFechaUTC(iso)

  // Columnas compartidas (Sprint 2 · Capa 3 — DataTable unificada)
  const columnasFacturas: ColumnaTabla<FacturaListaItem>[] = [
    {
      key: 'fecha',
      header: 'Fecha',
      valor: (f) => f.fecha,
      celda: (f) => <span className="num-tabular font-medium">{formatDate(f.fecha)}</span>,
      className: 'w-28',
    },
    { key: 'obra', header: 'Obra', valor: (f) => f.obra.nombre },
    { key: 'objeto', header: 'Objeto', valor: (f) => f.objetoObra?.nombre ?? '' },
    { key: 'cliente', header: 'Cliente', valor: (f) => f.cliente?.nombre ?? '' },
    {
      key: 'oferta',
      header: 'Oferta',
      valor: (f) => f.oferta?.fecha ?? '',
      celda: (f) =>
        f.oferta ? (
          <span className="flex items-center gap-1 text-muted-foreground num-tabular">
            <Link2 className="h-3 w-3 text-primary" />
            {formatDate(f.oferta.fecha)}
          </span>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        ),
      className: 'w-32',
    },
    {
      key: 'estado',
      header: 'Estado',
      valor: (f) => f.estado,
      celda: (f) => <EstadoBadge estado={f.estado} />,
      className: 'w-28',
    },
  ]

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

      {/* Tabla unificada (Sprint 2 · Capa 3) */}
      <DataTable
        columnas={columnasFacturas}
        filas={facturasFiltradas}
        keyDe={(f) => f.id}
        cargando={isLoading}
        acciones={(f) => (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Adjuntar / ver escáner"
              onClick={() => setFacturaAdjuntos(f)}
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              title="Eliminar factura"
              onClick={() => setFacturaEliminar(f)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </>
        )}
        ordenInicial={{ key: 'fecha', dir: 'desc' }}
        etiquetaFilas="facturas"
        vacio={{
          icono: Receipt,
          titulo: busqueda ? 'Sin resultados' : 'No hay facturas registradas',
          descripcion: busqueda
            ? `No se encontraron facturas con "${busqueda}". Ajuste o limpie la búsqueda.`
            : 'Cree la primera factura comercial del almacén.',
          accion: !busqueda ? (
            <Button onClick={() => setModalCrear(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Crear primera factura
            </Button>
          ) : undefined,
        }}
      />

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
