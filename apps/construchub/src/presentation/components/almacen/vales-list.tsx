// ===================================================================
// COMPONENTE: Lista de Vales de Salida (con diseño futurista)
// ===================================================================
// Sprint 2 · Capa 3: migrada a la DataTable unificada (orden por
// columna, paginación, densidad y vista tarjeta en móvil).
// Además: se añadió el diálogo de confirmación de eliminación que
// faltaba (el estado valeEliminar existía pero no se renderizaba).
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  FileText,
  Calendar,
  Package,
  Link2,
  Download,
  Paperclip,
  History,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfirmarEliminacion } from '@/presentation/components/compartidos/confirmar'
import {
  useVales,
  useCrearVale,
  useEliminarVale,
  type ValeListaItem,
} from '@/presentation/viewmodels/almacen-vales.viewmodel'
import { ValeFormDialog } from './vale-form-dialog'
import { DialogoAdjuntos } from '@/presentation/components/compartidos/dialogo-adjuntos'
import { GlowBadge, GradientText } from '@/presentation/components/ui-futurista'
import { EstadoBadge } from '@/presentation/components/compartidos/estado-badge'
import { DataTable, type ColumnaTabla } from '@/presentation/components/compartidos/data-table'
import { toast } from 'sonner'
import { formatFechaUTC, formatTiempoRelativo, formatFechaHoraLocal } from '@/lib/format'

interface ValesListProps {
  onSeleccionarVale: (id: string) => void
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

  // Columnas compartidas (Sprint 2 · Capa 3 — DataTable unificada)
  const columnasVales: ColumnaTabla<ValeListaItem>[] = [
    {
      key: 'fecha',
      header: 'Fecha',
      valor: (v) => v.fecha,
      celda: (v) => (
        <span className="num-tabular font-medium">{formatFechaUTC(v.fecha)}</span>
      ),
      className: 'w-28',
    },
    { key: 'obra', header: 'Obra', valor: (v) => v.obra.nombre },
    { key: 'objeto', header: 'Objeto', valor: (v) => v.objetoObra?.nombre ?? '' },
    { key: 'cliente', header: 'Cliente', valor: (v) => v.cliente?.nombre ?? '' },
    {
      key: 'materiales',
      header: 'Materiales',
      valor: (v) => v.totalMateriales,
      align: 'right',
      celda: (v) => <span className="num-tabular">{v.totalMateriales}</span>,
      className: 'w-24',
    },
    {
      key: 'oferta',
      header: 'Oferta',
      valor: (v) => (v.asociadoAOferta ? 'Sí' : ''),
      celda: (v) =>
        v.asociadoAOferta ? (
          <GlowBadge variant="info">
            <Link2 className="h-3 w-3" />
            Con oferta
          </GlowBadge>
        ) : (
          <span className="text-muted-foreground/50">—</span>
        ),
      className: 'w-28',
    },
    {
      key: 'estado',
      header: 'Estado',
      valor: (v) => v.estado,
      celda: (v) => <EstadoBadge estado={v.estado} />,
      className: 'w-28',
    },
    {
      // v1.41.0 — sello «Última edición»: nombre + tiempo relativo;
      // filas legadas sin sello caen al fallback (quien lo registró +
      // última actualización).
      key: 'ultimaEdicion',
      header: 'Últ. edición',
      valor: (v) => v.nombreUltimaEdicion ?? v.nombreResponsable,
      celda: (v) => {
        const nombre = v.nombreUltimaEdicion ?? v.nombreResponsable
        const fecha = v.ultimaEdicionEn ?? v.updatedAt
        return (
          <span
            className="inline-flex items-center gap-1 text-xs"
            title={`Última edición: ${nombre} · ${formatFechaHoraLocal(fecha)}`}
          >
            <History className="h-3 w-3 shrink-0 text-primary/70" />
            <span className="max-w-[6.5rem] truncate font-medium">{nombre}</span>
            <span className="shrink-0 text-muted-foreground">· {formatTiempoRelativo(fecha)}</span>
          </span>
        )
      },
      className: 'w-48',
    },
  ]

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

      {/* Tabla unificada (Sprint 2 · Capa 3) */}
      <DataTable
        columnas={columnasVales}
        filas={valesFiltrados}
        keyDe={(v) => v.id}
        cargando={isLoading}
        onFilaClick={(v) => onSeleccionarVale(v.id)}
        acciones={(v) => (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Adjuntar / ver escáner"
              onClick={() => abrirVale(v, 'adjuntos')}
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Editar vale"
              onClick={() => abrirVale(v, 'editar')}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              title="Eliminar vale"
              onClick={() => setValeEliminar(v)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </>
        )}
        ordenInicial={{ key: 'fecha', dir: 'desc' }}
        etiquetaFilas="vales"
        vacio={{
          icono: FileText,
          titulo: busqueda ? 'Sin resultados' : 'No hay vales registrados',
          descripcion: busqueda
            ? `No se encontraron vales con "${busqueda}". Ajuste o limpie la búsqueda.`
            : 'Cree el primer vale de salida del almacén.',
          accion: !busqueda ? (
            <Button onClick={() => setModalCrear(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Crear primer vale
            </Button>
          ) : undefined,
        }}
      />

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

      {/* Confirmar eliminación (añadido en Sprint 2: existía el estado
          valeEliminar pero nunca se renderizaba el diálogo) */}
      <ConfirmarEliminacion
        abierto={!!valeEliminar}
        onAbrir={(abierto) => !abierto && setValeEliminar(null)}
        titulo="¿Eliminar vale?"
        cargando={eliminarVale.isPending}
        onConfirmar={() => {
          if (!valeEliminar) return
          void eliminarVale
            .mutateAsync(valeEliminar.id)
            .then(() => {
              toast.success('Vale eliminado')
              setValeEliminar(null)
            })
            .catch((error: unknown) => {
              toast.error(
                error instanceof Error ? error.message : 'Error al eliminar vale',
              )
            })
        }}
        descripcion={
          <>
            Se eliminará permanentemente el vale del{' '}
            {valeEliminar ? formatFechaUTC(valeEliminar.fecha) : ''} de la obra{' '}
            <strong>{valeEliminar?.obra.nombre}</strong>. Si está asociado a una
            oferta, los materiales volverán a estar disponibles.
          </>
        }
      />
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
        <p className="font-display text-xl font-bold leading-none num-tabular">{value}</p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">{label}</p>
      </div>
    </motion.div>
  )
}
