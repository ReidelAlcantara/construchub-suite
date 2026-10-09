// ===================================================================
// COMPONENTE: Módulo Control de Presupuestos
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Calculator, FileText, TrendingUp, Plus, Search, Pencil, Trash2, Loader2, Calendar, Building2, HardHat, Wallet, ChevronRight, CheckCircle2, Clock, TableProperties, Paperclip, History } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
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
  usePresupuestos,
  useCrearPresupuesto,
  useEliminarPresupuesto,
  useCertificaciones,
  useCrearCertificacion,
  useActualizarCertificacion,
  useEliminarCertificacion,
  type PresupuestoItem,
  type CertificacionItem,
} from '@/presentation/viewmodels/presupuestos.viewmodel'
import { GlowBadge, GradientText } from '@/presentation/components/ui-futurista'
import { PresupuestoFormDialog } from './presupuesto-form-dialog'
import { CertificacionFormDialog } from './certificacion-form-dialog'
import { toast } from 'sonner'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { DialogoAdjuntos } from '@/presentation/components/compartidos/dialogo-adjuntos'
import { ModeloPrecons3Panel } from '@/presentation/components/precons3/modelo-precons3-panel'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import { useObjetosObra } from '@/presentation/viewmodels/objetos.viewmodel'
import type { EstadoDocumento } from '@/domain/types'
import { cn } from '@/lib/utils'
import { formatFechaUTC as formatDate, formatTiempoRelativo, formatFechaHoraLocal } from '@/lib/format'

const ESTADO_CONFIG: Record<EstadoDocumento, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  BORRADOR: { label: 'Borrador', variant: 'default' },
  EMITIDO: { label: 'Emitido', variant: 'info' },
  APROBADO: { label: 'Aprobado', variant: 'success' },
  ANULADO: { label: 'Anulado', variant: 'danger' },
}

function formatCUP(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(valor) + ' CUP'
}


type Tab = 'presupuestos' | 'certificaciones' | 'precons3'

export function PresupuestosPanel() {
  const [tab, setTab] = useState<Tab>('presupuestos')

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
          <Calculator className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Control de <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Presupuestos</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Presupuestos y certificaciones de obras
          </p>
        </div>
      </motion.div>

      <div className="flex gap-2 p-1.5 rounded-2xl bg-card/40 border border-border backdrop-blur-sm w-fit">
        {([
          { id: 'presupuestos', label: 'Presupuestos', icon: FileText },
          { id: 'certificaciones', label: 'Certificaciones', icon: TrendingUp },
          { id: 'precons3', label: 'PRECONS 3', icon: TableProperties },
        ] as const).map((t) => {
          const Icon = t.icon
          const activo = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                activo
                  ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          )
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {tab === 'presupuestos' && <PresupuestosList />}
          {tab === 'certificaciones' && <CertificacionesList />}
          {tab === 'precons3' && <Precons3List />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// ===================================================================
// Subcomponente: Lista de Presupuestos
// ===================================================================

function PresupuestosList() {
  const { data: presupuestos = [], isLoading } = usePresupuestos()
  const crear = useCrearPresupuesto()
  const eliminar = useEliminarPresupuesto()
  const { offline } = usePuedeEscribir()
  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [eliminarTarget, setEliminarTarget] = useState<PresupuestoItem | null>(null)
  const [adjuntosTarget, setAdjuntosTarget] = useState<PresupuestoItem | null>(null)

  const filtrados = presupuestos.filter((p) => {
    const q = busqueda.toLowerCase()
    return (
      p.obra.nombre.toLowerCase().includes(q) ||
      p.objetoObra?.nombre.toLowerCase().includes(q) ||
      p.constructorItem?.nombre.toLowerCase().includes(q) ||
      p.numeroContrato?.toLowerCase().includes(q)
    )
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
            <FileText className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              Presupuestos de <GradientText>Obra</GradientText>
            </h2>
            <p className="text-sm text-muted-foreground">
              {presupuestos.length} presupuesto(s) registrado(s)
            </p>
          </div>
        </div>
        <Button
          onClick={() => setModalCrear(true)}
          title={offline ? 'Se guardará cuando recuperes conexión' : undefined}
          className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Presupuesto{offline ? ' (offline)' : ''}
        </Button>
      </motion.div>

      {presupuestos.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por obra, contrato, constructor..."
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
      ) : filtrados.length === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No hay presupuestos registrados.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtrados.map((p, idx) => {
            const estadoCfg = ESTADO_CONFIG[p.estado]
            const pendientePositivo = p.pendientePorFacturar !== null && p.pendientePorFacturar >= 0
            const pendienteNegativo = p.pendientePorFacturar !== null && p.pendientePorFacturar < 0
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                whileHover={{ y: -2 }}
                className="group relative rounded-2xl border border-border bg-card/40 backdrop-blur-sm hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all overflow-hidden"
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary to-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                        <FileText className="h-5 w-5 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-base text-foreground group-hover:text-primary transition-colors">
                            Presupuesto
                          </span>
                          <GlowBadge variant={estadoCfg.variant}>{estadoCfg.label}</GlowBadge>
                          {p.numeroContrato && (
                            <span className="text-xs text-muted-foreground font-mono">
                              {p.numeroContrato}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {p.obra.nombre} · {p.objetoObra?.nombre ?? '—'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        title="Adjuntar / ver escáner"
                        onClick={() => setAdjuntosTarget(p)}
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
                        onClick={() => setEliminarTarget(p)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Resumen financiero compacto */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                    <DatoFin icon={<Wallet className="h-3 w-3" />} label="Contratado" valor={formatCUP(p.valorTotalContratado)} />
                    <DatoFin icon={<TrendingUp className="h-3 w-3" />} label="Certificado" valor={formatCUP(p.totalCertificado)} />
                    <DatoFin
                      icon={<Calculator className="h-3 w-3" />}
                      label="Pendiente"
                      valor={formatCUP(p.pendientePorFacturar)}
                      colorClass={
                        pendientePositivo ? 'text-blue-500' :
                        pendienteNegativo ? 'text-destructive' : ''
                      }
                    />
                    <DatoFin icon={<HardHat className="h-3 w-3" />} label="Constructor" valor={p.constructorItem?.nombre ?? '—'} />
                  </div>

                  {(p.elaboradoPor || p.aprobadoPor) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 border-t border-border/50 text-xs text-muted-foreground">
                      {p.elaboradoPor && (
                        <span>Elaboró: <strong className="text-foreground">{p.elaboradoPor.nombre}</strong></span>
                      )}
                      {p.aprobadoPor && (
                        <span>Aprobó: <strong className="text-foreground">{p.aprobadoPor.nombre}</strong></span>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Diálogo de adjuntos (escáner PDF/imagen + visor in-app) */}
      <DialogoAdjuntos
        open={!!adjuntosTarget}
        onOpenChange={(open) => !open && setAdjuntosTarget(null)}
        refTipo="PRESUPUESTO_OBRA"
        refId={adjuntosTarget?.id ?? ''}
        titulo={`Presupuesto ${adjuntosTarget?.numeroContrato ?? ''}`.trim() || 'Presupuesto'}
      />

      <AlertDialog open={!!eliminarTarget} onOpenChange={(open) => !open && setEliminarTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar presupuesto?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente el presupuesto. Esta acción es irreversible.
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
                  toast.success('Presupuesto eliminado')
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

      {/* Modal crear presupuesto */}
      <PresupuestoFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crear.isPending}
        onGuardar={async (input) => {
          try {
            await crear.mutateAsync(input)
            toast.success('Presupuesto creado correctamente')
            setModalCrear(false)
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al crear presupuesto')
          }
        }}
      />
    </div>
  )
}

// ===================================================================
// Subcomponente: Lista de Certificaciones (organizada por meses)
// ===================================================================

const MESES_NOMBRES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const

type TabMes = 'TODAS' | number

function CertificacionesList() {
  const { data: certificaciones = [], isLoading } = useCertificaciones()
  const crear = useCrearCertificacion()
  const actualizar = useActualizarCertificacion()
  const eliminar = useEliminarCertificacion()
  const { offline } = usePuedeEscribir()
  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [certEditar, setCertEditar] = useState<CertificacionItem | null>(null)
  const [eliminarTarget, setEliminarTarget] = useState<CertificacionItem | null>(null)
  const [certAdjuntos, setCertAdjuntos] = useState<CertificacionItem | null>(null)

  // v1.40.0 — sello «Última edición»: estampa al usuario que ABRE la
  // certificación (diálogo de edición o visor de adjuntos/escáner),
  // fire-and-forget, jamás bloquea la apertura.
  const abrirCertificacion = (c: CertificacionItem, modo: 'editar' | 'adjuntos') => {
    fetch(`/api/certificaciones/${c.id}/apertura`, { method: 'POST' }).catch(() => {})
    if (modo === 'editar') setCertEditar(c)
    else setCertAdjuntos(c)
  }
  const [tabMes, setTabMes] = useState<TabMes>('TODAS')

  // Filtrar por mes (basado en la fecha de la certificación)
  const certPorMes = (mesIdx: number) =>
    certificaciones.filter((c) => new Date(c.fecha).getMonth() === mesIdx)

  // Aplicar búsqueda
  const aplicarBusqueda = (lista: CertificacionItem[]) =>
    lista.filter((c) => {
      const q = busqueda.toLowerCase()
      return (
        c.obra.nombre.toLowerCase().includes(q) ||
        c.objetoObra?.nombre.toLowerCase().includes(q) ||
        c.mes.toLowerCase().includes(q) ||
        c.numeroFactura?.toLowerCase().includes(q) ||
        c.numeroContrato?.toLowerCase().includes(q)
      )
    })

  // Lista filtrada según tab activo
  const filtrados =
    tabMes === 'TODAS'
      ? aplicarBusqueda(certificaciones)
      : aplicarBusqueda(certPorMes(tabMes))

  // === Cálculos de estadísticas para el header ===
  const stats = (() => {
    const lista = tabMes === 'TODAS' ? certificaciones : certPorMes(tabMes)
    const total = lista.reduce((s, c) => s + c.totalFactura, 0)
    const totalCert = lista.reduce((s, c) => s + c.valorCertificado, 0)
    const totalDesc = lista.reduce((s, c) => s + c.descuentoMateriales, 0)
    const pagadas = lista.filter((c) => c.pagada)
    const totalPagado = pagadas.reduce((s, c) => s + c.totalFactura, 0)
    const totalPendiente = total - totalPagado
    const cantidadPagadas = pagadas.length
    const cantidadPendientes = lista.length - cantidadPagadas
    return {
      cantidad: lista.length,
      total,
      totalCert,
      totalDesc,
      totalPagado,
      totalPendiente,
      cantidadPagadas,
      cantidadPendientes,
    }
  })()

  // Contar certificaciones por mes (para mostrar badges en las tabs)
  const countPorMes = (mesIdx: number) => certPorMes(mesIdx).length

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
            <TrendingUp className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              Certificaciones de <GradientText>Obra</GradientText>
            </h2>
            <p className="text-sm text-muted-foreground">
              {certificaciones.length} certificación(es) registrada(s)
            </p>
          </div>
        </div>
        <Button
          onClick={() => setModalCrear(true)}
          title={offline ? 'Se guardará cuando recuperes conexión' : undefined}
          className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nueva Certificación{offline ? ' (offline)' : ''}
        </Button>
      </motion.div>

      {/* === HEADER CON ESTADÍSTICAS GLOBALES === */}
      {!isLoading && stats.cantidad > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
        >
          <StatBox
            label="Certificaciones"
            value={String(stats.cantidad)}
            icon={<TrendingUp className="h-3.5 w-3.5" />}
            color="primary"
          />
          <StatBox
            label="Valor Certificado"
            value={formatCUP(stats.totalCert)}
            icon={<Wallet className="h-3.5 w-3.5" />}
            color="blue"
          />
          <StatBox
            label="Desc. Materiales"
            value={formatCUP(stats.totalDesc)}
            icon={<Calculator className="h-3.5 w-3.5" />}
            color="amber"
          />
          <StatBox
            label="Total Facturas"
            value={formatCUP(stats.total)}
            icon={<TrendingUp className="h-3.5 w-3.5" />}
            color="accent"
            highlight
          />
          <StatBox
            label="Pagado"
            value={formatCUP(stats.totalPagado)}
            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
            color="green"
            sub={`${stats.cantidadPagadas} pagada(s)`}
          />
          <StatBox
            label="Pendiente Pago"
            value={formatCUP(stats.totalPendiente)}
            icon={<Clock className="h-3.5 w-3.5" />}
            color="yellow"
            sub={`${stats.cantidadPendientes} pendiente(s)`}
          />
        </motion.div>
      )}

      {/* === PESTAÑAS POR MES === */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-card/40 border border-border backdrop-blur-sm">
        <button
          onClick={() => setTabMes('TODAS')}
          className={cn(
            'flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
            tabMes === 'TODAS'
              ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
          )}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          General
          <span className={cn(
            'inline-flex items-center justify-center min-w-5 px-1.5 h-4 rounded-full text-[10px] font-bold',
            tabMes === 'TODAS' ? 'bg-white/20' : 'bg-muted',
          )}>
            {certificaciones.length}
          </span>
        </button>
        {MESES_NOMBRES.map((mes, idx) => {
          const count = countPorMes(idx)
          const activo = tabMes === idx
          return (
            <button
              key={mes}
              onClick={() => setTabMes(idx)}
              disabled={count === 0}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
                activo
                  ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20'
                  : count === 0
                    ? 'text-muted-foreground/40 cursor-not-allowed'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
              )}
            >
              {mes.substring(0, 3)}
              {count > 0 && (
                <span className={cn(
                  'inline-flex items-center justify-center min-w-5 px-1.5 h-4 rounded-full text-[10px] font-bold',
                  activo ? 'bg-white/20' : 'bg-muted',
                )}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {certificaciones.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por mes, factura, obra..."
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
      ) : filtrados.length === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <TrendingUp className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              {tabMes === 'TODAS'
                ? 'No hay certificaciones registradas.'
                : `No hay certificaciones en ${MESES_NOMBRES[tabMes as number]}.`}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtrados.map((c, idx) => {
            const estadoCfg = ESTADO_CONFIG[c.estado]
            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                whileHover={{ y: -2 }}
                className="group relative rounded-2xl border border-border bg-card/40 backdrop-blur-sm hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all overflow-hidden"
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary to-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                        <TrendingUp className="h-5 w-5 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-base text-foreground group-hover:text-primary transition-colors">
                            {c.mes}
                          </span>
                          <GlowBadge variant={estadoCfg.variant}>{estadoCfg.label}</GlowBadge>
                          {c.pagada && (
                            <GlowBadge variant="success">
                              <CheckCircle2 className="h-3 w-3" />
                              Pagada
                            </GlowBadge>
                          )}
                          {c.numeroFactura && (
                            <span className="text-xs text-muted-foreground font-mono">
                              Fact. {c.numeroFactura}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(c.fecha)}
                          <span className="mx-1">·</span>
                          <Building2 className="h-3 w-3" />
                          {c.obra.nombre}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        title="Adjuntar / ver escáner"
                        onClick={() => abrirCertificacion(c, 'adjuntos')}
                      >
                        <Paperclip className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => abrirCertificacion(c, 'editar')}
                        title="Editar certificación"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setEliminarTarget(c)}
                        title="Eliminar certificación"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                    <DatoFin icon={<HardHat className="h-3 w-3" />} label="Objeto" valor={c.objetoObra?.nombre ?? '—'} />
                    <DatoFin icon={<Wallet className="h-3 w-3" />} label="Certificado" valor={formatCUP(c.valorCertificado)} />
                    <DatoFin icon={<Calculator className="h-3 w-3" />} label="Desc. Mat." valor={formatCUP(c.descuentoMateriales)} />
                    <DatoFin
                      icon={<TrendingUp className="h-3 w-3" />}
                      label="Total Factura"
                      valor={formatCUP(c.totalFactura)}
                      colorClass="text-blue-500"
                    />
                  </div>

                  {c.constructorItem && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 border-t border-border/50 text-xs text-muted-foreground">
                      <span>Constructor: <strong className="text-foreground">{c.constructorItem.nombre}</strong></span>
                      {c.numeroContrato && (
                        <span>Contrato: <strong className="text-foreground font-mono">{c.numeroContrato}</strong></span>
                      )}
                    </div>
                  )}
                  {(() => {
                    // v1.40.0 — sello «Última edición» de la certificación:
                    // nombre + tiempo relativo; filas legadas sin sello caen
                    // al fallback (quien la registró + última actualización).
                    const nombre = c.nombreUltimaEdicion ?? c.nombreResponsable
                    const fecha = c.ultimaEdicionEn ?? c.updatedAt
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
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* Diálogo de adjuntos (escáner PDF/imagen + visor in-app) */}
      <DialogoAdjuntos
        open={!!certAdjuntos}
        onOpenChange={(open) => !open && setCertAdjuntos(null)}
        refTipo="CERTIFICACION_OBRA"
        refId={certAdjuntos?.id ?? ''}
        titulo={`Certificación ${certAdjuntos?.mes ?? ''}`.trim() || 'Certificación'}
      />

      <AlertDialog open={!!eliminarTarget} onOpenChange={(open) => !open && setEliminarTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              ¿Eliminar certificación?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente la certificación de{' '}
              <strong>{eliminarTarget?.mes}</strong>
              {eliminarTarget?.numeroFactura && (
                <> (Factura <strong className="font-mono">{eliminarTarget.numeroFactura}</strong>)</>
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
                if (!eliminarTarget) return
                try {
                  await eliminar.mutateAsync(eliminarTarget.id)
                  toast.success('Certificación eliminada')
                  setEliminarTarget(null)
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

      {/* Modal crear certificación */}
      <CertificacionFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crear.isPending}
        onGuardar={async (input) => {
          try {
            await crear.mutateAsync(input)
            toast.success('Certificación creada correctamente')
            setModalCrear(false)
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al crear certificación')
          }
        }}
      />

      {/* Modal editar certificación */}
      {certEditar && (
        <CertificacionFormDialog
          open
          onOpenChange={(open) => !open && setCertEditar(null)}
          cargando={actualizar.isPending}
          certificacionInicial={{
            id: certEditar.id,
            fecha: certEditar.fecha,
            mes: certEditar.mes,
            obraId: certEditar.obraId,
            objetoObraId: certEditar.objetoObraId,
            constructorId: certEditar.constructorId,
            numeroContrato: certEditar.numeroContrato,
            numeroFactura: certEditar.numeroFactura,
            valorCertificado: certEditar.valorCertificado,
            descuentoMateriales: certEditar.descuentoMateriales,
            elaboradoPorId: certEditar.elaboradoPorId,
            aprobadoPorId: certEditar.aprobadoPorId,
            observaciones: certEditar.observaciones,
          }}
          onGuardar={async (input) => {
            try {
              await actualizar.mutateAsync({
                id: certEditar.id,
                fecha: input.fecha,
                mes: input.mes,
                obraId: input.obraId,
                objetoObraId: input.objetoObraId,
                constructorId: input.constructorId,
                numeroContrato: input.numeroContrato,
                numeroFactura: input.numeroFactura,
                valorCertificado: input.valorCertificado,
                descuentoMateriales: input.descuentoMateriales,
                elaboradoPorId: input.elaboradoPorId,
                aprobadoPorId: input.aprobadoPorId,
                observaciones: input.observaciones,
                estado: input.estado,
              })
              toast.success('Certificación actualizada')
              setCertEditar(null)
            } catch (error) {
              toast.error(error instanceof Error ? error.message : 'Error al actualizar')
            }
          }}
        />
      )}
    </div>
  )
}

function DatoFin({
  icon,
  label,
  valor,
  colorClass,
}: {
  icon: React.ReactNode
  label: string
  valor: string
  colorClass?: string
}) {
  return (
    <div className="rounded-lg bg-muted/30 border border-border/40 px-2.5 py-1.5">
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-0.5">
        {icon}
        {label}
      </p>
      <p className={cn('text-xs font-mono font-semibold truncate', colorClass)}>{valor}</p>
    </div>
  )
}

// ===================================================================
// StatBox: tarjeta de estadística para el header de certificaciones
// ===================================================================

function StatBox({
  label,
  value,
  icon,
  color,
  highlight,
  sub,
}: {
  label: string
  value: string
  icon: React.ReactNode
  color: 'primary' | 'accent' | 'blue' | 'amber' | 'green' | 'yellow'
  highlight?: boolean
  sub?: string
}) {
  const colorMap: Record<string, string> = {
    primary: 'text-primary',
    accent: 'text-accent',
    blue: 'text-blue-500',
    amber: 'text-amber-500',
    green: 'text-green-500',
    yellow: 'text-yellow-500',
  }
  const bgMap: Record<string, string> = {
    primary: 'bg-primary/5 border-primary/20',
    accent: 'bg-accent/5 border-accent/20',
    blue: 'bg-blue-500/5 border-blue-500/20',
    amber: 'bg-amber-500/5 border-amber-500/20',
    green: 'bg-green-500/5 border-green-500/20',
    yellow: 'bg-yellow-500/5 border-yellow-500/20',
  }
  return (
    <div
      className={cn(
        'rounded-xl border px-3 py-2.5 backdrop-blur-sm transition-all',
        bgMap[color],
        highlight && 'ring-1 ring-primary/30 shadow-md shadow-primary/10',
      )}
    >
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className={cn('text-sm font-display font-bold font-mono truncate', colorMap[color])}>
        {value}
      </p>
      {sub && <p className="text-[10px] text-muted-foreground/70 mt-0.5">{sub}</p>}
    </div>
  )
}

// ===================================================================
// Subcomponente: Lista PRECONS 3 (selector de obra + objeto)
// ===================================================================

function Precons3List() {
  const { data: obras = [], isLoading: cargandoObras } = useObras()
  const [obraId, setObraId] = useState<string>('')
  const { data: objetos = [], isLoading: cargandoObjetos } = useObjetosObra(obraId || null)
  const [objetoId, setObjetoId] = useState<string>('')

  const objetoSeleccionado = objetos.find((o) => o.id === objetoId)

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
            <TableProperties className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              Modelo <GradientText>PRECONS 3</GradientText>
            </h2>
            <p className="text-sm text-muted-foreground">
              Resolución 153/2025 · Cálculo de precio de construcción y montaje
            </p>
          </div>
        </div>
      </motion.div>

      {/* Selector de obra + objeto */}
      <Card className="glass border-border/50">
        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">1. Seleccione la obra</label>
              {cargandoObras ? (
                <div className="flex items-center gap-2 py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Cargando obras...</span>
                </div>
              ) : (
                <Select value={obraId} onValueChange={(v) => { setObraId(v); setObjetoId('') }}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccionar obra..." />
                  </SelectTrigger>
                  <SelectContent>
                    {obras.map((o) => (
                      <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">2. Seleccione el objeto de obra</label>
              {cargandoObjetos ? (
                <div className="flex items-center gap-2 py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Cargando objetos...</span>
                </div>
              ) : objetos.length === 0 ? (
                <div className="text-center py-2 text-sm text-muted-foreground">
                  Esta obra no tiene objetos en el ejercicio activo.
                </div>
              ) : (
                <Select value={objetoId} onValueChange={setObjetoId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccionar objeto..." />
                  </SelectTrigger>
                  <SelectContent>
                    {objetos.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        <div className="flex flex-col min-w-0 max-w-full">
                          <span className="truncate">{o.nombre}</span>
                          <span className="text-[10px] text-muted-foreground truncate">
                            {o.numeroContrato} · {o.constructorContratado}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Panel PRECONS 3 */}
      {objetoId && objetoSeleccionado && (
        <ModeloPrecons3Panel
          objetoObraId={objetoId}
          valorContratado={objetoSeleccionado.valorContratoInicial ?? null}
          suplementos={{
            suplemento1: objetoSeleccionado.suplemento1,
            suplemento2: objetoSeleccionado.suplemento2,
            suplemento3: objetoSeleccionado.suplemento3,
            suplemento4: objetoSeleccionado.suplemento4,
          }}
        />
      )}

      {!objetoId && (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <TableProperties className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Seleccione una obra y un objeto de obra para ver o crear su modelo PRECONS 3.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
