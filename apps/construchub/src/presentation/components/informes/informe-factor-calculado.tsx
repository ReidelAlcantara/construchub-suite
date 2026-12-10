// ===================================================================
// COMPONENTE: InformeFactorCalculado — valores del factor (solo Dueño)
// ===================================================================
// Muestra los valores calculados del factor por:
//   - Sección PENDIENTES de pago (con KPIs + tabla detallada por constructor)
//   - Sección PAGADAS (con KPIs + tabla detallada por constructor)
//   - Resumen general combinado
//
// Cada sección tiene su propia agrupación por constructor con subtotales
// y tabla de detalle por certificación.
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Loader2, AlertTriangle, Calculator, TrendingUp,
  HardHat, Wallet, ChevronDown, ChevronRight, Globe, Download,
  Clock, CheckCircle2, AlertCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  useInformeFactorCalculado,
  type ConstructorFactorGroup,
  type FactorSeccionData,
  type InformeFactorCalculadoData,
} from '@/presentation/viewmodels/informes.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { exportarInformeFactorCalculadoPDF } from './export-factor-pdf'
import { GradientText, GlowBadge } from '@/presentation/components/ui-futurista'
import { LogoMarcaChip } from '@/presentation/components/compartidos/logo-marca-chip'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatFechaUTC as formatDate } from '@/lib/format'

interface InformeFactorCalculadoProps {
  onVolver: () => void
}

function formatCUP(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}


export function InformeFactorCalculado({ onVolver }: InformeFactorCalculadoProps) {
  const { sesion } = useAuthViewModel()
  const { data: informe, isLoading, error } = useInformeFactorCalculado(sesion?.rol)
  const [constructorExpandidoPend, setConstructorExpandidoPend] = useState<string | null>(null)
  const [constructorExpandidoPag, setConstructorExpandidoPag] = useState<string | null>(null)
  const [exportando, setExportando] = useState(false)

  const handleExportarPDF = async () => {
    if (!informe) return
    setExportando(true)
    try {
      await exportarInformeFactorCalculadoPDF(informe)
      toast.success('PDF generado correctamente')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al generar PDF')
    } finally {
      setExportando(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Generando informe de factor...</p>
      </div>
    )
  }

  if (error || !informe) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-destructive/40" />
        <p className="text-sm text-muted-foreground mb-4">
          {error instanceof Error ? error.message : 'No se pudo cargar el informe'}
        </p>
        <Button variant="outline" onClick={onVolver}>Volver</Button>
      </div>
    )
  }

  const { factorGlobal, totales, resumenFactores, pendientes, pagadas } = informe

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* === HEADER === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <Button variant="ghost" size="icon" onClick={onVolver} className="h-10 w-10">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <LogoMarcaChip className="h-11 w-11" />
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            Factor <GradientText>Calculado</GradientText>
            <Badge className="bg-destructive/10 text-destructive border border-destructive/20 text-[10px]">
              Solo Dueño
            </Badge>
          </h1>
          <p className="text-xs text-muted-foreground">
            Ejercicio {informe.ejercicio.anio} · {totales.cantidadCertificaciones} certificación(es) totales con factor · {pendientes.totales.cantidad} pendientes · {pagadas.totales.cantidad} pagadas
          </p>
        </div>
        <Button
          onClick={handleExportarPDF}
          disabled={exportando}
          className="ml-auto h-10 bg-gradient-to-r from-primary to-accent text-primary-foreground"
        >
          {exportando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Exportar PDF
        </Button>
      </motion.div>

      {/* === KPIs GENERALES === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KPICard
            label="Total Facturado"
            value={formatCUP(totales.totalGeneralFacturado)}
            icon={<Wallet className="h-4 w-4" />}
            color="primary"
          />
          <KPICard
            label="Total Calculado"
            value={formatCUP(totales.totalGeneralCalculado)}
            icon={<Calculator className="h-4 w-4" />}
            color="accent"
            highlight
          />
          <KPICard
            label="Certificaciones"
            value={String(totales.cantidadCertificaciones)}
            icon={<TrendingUp className="h-4 w-4" />}
            color="blue"
          />
          <KPICard
            label="Constructores"
            value={String(totales.cantidadConstructores)}
            icon={<HardHat className="h-4 w-4" />}
            color="green"
          />
        </div>
      </motion.div>

      {/* === Resumen de factores === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Globe className="h-4 w-4 text-primary" />
              <h3 className="font-display font-semibold">Factores aplicados</h3>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="rounded-lg bg-primary/5 border border-primary/20 px-4 py-2">
                <p className="text-[10px] text-muted-foreground uppercase font-semibold">Factor Global</p>
                <p className="font-display text-lg font-bold text-primary font-mono">
                  {factorGlobal !== null ? `${factorGlobal}%` : 'No configurado'}
                </p>
              </div>
              {resumenFactores.constructoresPersonalizados.map((c, idx) => (
                <div key={idx} className="rounded-lg bg-violet-500/5 border border-violet-500/20 px-4 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase font-semibold truncate max-w-[150px]">{c.nombre}</p>
                  <p className="font-display text-lg font-bold text-violet-500 font-mono">{c.factor}%</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === SECCIÓN 1: PENDIENTES DE PAGO === */}
      <SeccionFactor
        titulo="Pendientes de Pago"
        descripcion="Certificaciones con factor cuyo pago aún no se ha efectuado"
        icon={<Clock className="h-5 w-5 text-amber-500" />}
        colorHeader="amber"
        data={pendientes}
        constructorExpandido={constructorExpandidoPend}
        onToggleConstructor={(nombre) =>
          setConstructorExpandidoPend(
            constructorExpandidoPend === nombre ? null : nombre,
          )
        }
      />

      {/* === SECCIÓN 2: PAGADAS === */}
      <SeccionFactor
        titulo="Pagadas"
        descripcion="Certificaciones con factor cuyo pago ya se efectuó"
        icon={<CheckCircle2 className="h-5 w-5 text-emerald-500" />}
        colorHeader="emerald"
        data={pagadas}
        constructorExpandido={constructorExpandidoPag}
        onToggleConstructor={(nombre) =>
          setConstructorExpandidoPag(
            constructorExpandidoPag === nombre ? null : nombre,
          )
        }
      />

      {/* === Total general destacado === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.25 }}>
        <Card className="glass border-primary/30 border-glow">
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                  <Calculator className="h-6 w-6 text-primary-foreground" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                    Suma total de valores calculados
                  </p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-gradient font-mono">
                    {formatCUP(totales.totalGeneralCalculado)}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 text-right">
                <div>
                  <p className="text-[10px] text-muted-foreground flex items-center justify-end gap-1">
                    <Clock className="h-3 w-3 text-amber-500" />
                    Pendiente
                  </p>
                  <p className="text-base font-mono font-bold text-amber-500">
                    {formatCUP(totales.totalPendienteCalculado)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground flex items-center justify-end gap-1">
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    Pagado
                  </p>
                  <p className="text-base font-mono font-bold text-emerald-500">
                    {formatCUP(totales.totalPagadoCalculado)}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-border/30 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                Sobre {formatCUP(totales.totalGeneralFacturado)} facturado
              </span>
              <span className="font-mono text-muted-foreground">
                {totales.totalGeneralFacturado > 0
                  ? `${((totales.totalGeneralCalculado / totales.totalGeneralFacturado) * 100).toFixed(2)}%`
                  : '0%'}
              </span>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

// ===================================================================
// Subcomponente: Sección Factor (pendientes o pagadas)
// ===================================================================

interface SeccionFactorProps {
  titulo: string
  descripcion: string
  icon: React.ReactNode
  colorHeader: 'amber' | 'emerald'
  data: FactorSeccionData
  constructorExpandido: string | null
  onToggleConstructor: (nombre: string) => void
}

function SeccionFactor({
  titulo,
  descripcion,
  icon,
  colorHeader,
  data,
  constructorExpandido,
  onToggleConstructor,
}: SeccionFactorProps) {
  const colorClasses = {
    amber: {
      header: 'border-amber-500/30 bg-amber-500/5',
      iconBg: 'bg-amber-500/10',
      kpiBorder: 'border-amber-500/20',
      kpiText: 'text-amber-500',
      kpiBg: 'bg-amber-500/5',
    },
    emerald: {
      header: 'border-emerald-500/30 bg-emerald-500/5',
      iconBg: 'bg-emerald-500/10',
      kpiBorder: 'border-emerald-500/20',
      kpiText: 'text-emerald-500',
      kpiBg: 'bg-emerald-500/5',
    },
  }[colorHeader]

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.2 }}
    >
      <Card className={cn('glass', colorClasses.header)}>
        <CardContent className="p-5 space-y-4">
          {/* === Header de la sección === */}
          <div className="flex items-center gap-3">
            <div className={cn('h-10 w-10 rounded-xl flex items-center justify-center', colorClasses.iconBg)}>
              {icon}
            </div>
            <div className="flex-1">
              <h3 className="font-display font-semibold text-lg flex items-center gap-2">
                {titulo}
                <Badge variant="outline" className={cn('text-[10px]', colorClasses.kpiBorder, colorClasses.kpiText, colorClasses.kpiBg)}>
                  {data.totales.cantidad} cert.
                </Badge>
              </h3>
              <p className="text-xs text-muted-foreground">{descripcion}</p>
            </div>
          </div>

          {/* === KPIs de la sección === */}
          {data.totales.cantidad > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className={cn('rounded-lg border px-3 py-2', colorClasses.kpiBorder, colorClasses.kpiBg)}>
                  <p className="text-[10px] uppercase text-muted-foreground font-semibold">Facturado</p>
                  <p className={cn('text-sm font-display font-bold font-mono', colorClasses.kpiText)}>
                    {formatCUP(data.totales.totalFacturado)}
                  </p>
                </div>
                <div className={cn('rounded-lg border px-3 py-2', colorClasses.kpiBorder, colorClasses.kpiBg)}>
                  <p className="text-[10px] uppercase text-muted-foreground font-semibold">Calculado</p>
                  <p className={cn('text-sm font-display font-bold font-mono', colorClasses.kpiText)}>
                    {formatCUP(data.totales.totalCalculado)}
                  </p>
                </div>
                <div className={cn('rounded-lg border px-3 py-2', colorClasses.kpiBorder, colorClasses.kpiBg)}>
                  <p className="text-[10px] uppercase text-muted-foreground font-semibold">Certificaciones</p>
                  <p className={cn('text-sm font-display font-bold font-mono', colorClasses.kpiText)}>
                    {data.totales.cantidad}
                  </p>
                </div>
                <div className={cn('rounded-lg border px-3 py-2', colorClasses.kpiBorder, colorClasses.kpiBg)}>
                  <p className="text-[10px] uppercase text-muted-foreground font-semibold">Constructores</p>
                  <p className={cn('text-sm font-display font-bold font-mono', colorClasses.kpiText)}>
                    {data.totales.cantidadConstructores}
                  </p>
                </div>
              </div>

              {/* === Porcentaje de la sección sobre el total === */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  % sobre el total general
                </span>
                <span className={cn('font-mono font-bold', colorClasses.kpiText)}>
                  {data.totales.totalCalculado > 0
                    ? `${((data.totales.totalCalculado / (data.totales.totalCalculado)) * 100).toFixed(2)}%`
                    : '0%'}
                </span>
              </div>

              {/* === Lista por constructor === */}
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Detalle por constructor
                </p>
                {data.porConstructor.map((grupo, idx) => (
                  <ConstructorGroup
                    key={idx}
                    grupo={grupo}
                    expandido={constructorExpandido === grupo.constructorNombre}
                    onToggle={() => onToggleConstructor(grupo.constructorNombre)}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-sm text-muted-foreground">
              <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-40" />
              No hay certificaciones {titulo.toLowerCase()} con factor aplicado en este ejercicio.
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ===================================================================
// Subcomponente: Grupo por constructor (expandible)
// ===================================================================

function ConstructorGroup({
  grupo,
  expandido,
  onToggle,
}: {
  grupo: ConstructorFactorGroup
  expandido: boolean
  onToggle: () => void
}) {
  return (
    <div className="rounded-xl border border-border/50 overflow-hidden">
      {/* Header del grupo */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-3 hover:bg-muted/20 transition-colors text-left"
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {expandido ? <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" /> : <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />}
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{grupo.constructorNombre}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <Badge variant="outline" className="text-[10px]">
                {grupo.cantidadCertificaciones} cert.
              </Badge>
              {grupo.factor !== null && (
                <span className="text-[10px] text-muted-foreground font-mono">
                  Factor: {grupo.factor}%
                </span>
              )}
              {grupo.factorOrigen === 'constructor' && (
                <GlowBadge variant="info">
                  Personalizado
                </GlowBadge>
              )}
              {grupo.factorOrigen === 'global' && (
                <GlowBadge variant="default">
                  Global
                </GlowBadge>
              )}
              {grupo.factorOrigen === 'mixto' && (
                <GlowBadge variant="warning">
                  Mixto
                </GlowBadge>
              )}
            </div>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-[10px] text-muted-foreground">Calculado</p>
          <p className="font-display text-sm font-bold text-primary font-mono">
            {formatCUP(grupo.totalCalculado)}
          </p>
        </div>
      </button>

      {/* Detalle de certificaciones (expandido) */}
      {expandido && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="border-t border-border/30"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left bg-muted/20 text-muted-foreground">
                  <th className="p-2 font-medium">Mes</th>
                  <th className="p-2 font-medium">Fecha</th>
                  <th className="p-2 font-medium">Obra / Objeto</th>
                  <th className="p-2 font-medium">Factura</th>
                  <th className="p-2 font-medium text-right">Valor cert.</th>
                  <th className="p-2 font-medium text-right">Desc. mat.</th>
                  <th className="p-2 font-medium text-right">Total fact.</th>
                  <th className="p-2 font-medium text-right">Factor</th>
                  <th className="p-2 font-medium text-right">Calculado</th>
                </tr>
              </thead>
              <tbody>
                {grupo.certificaciones.map((cert) => (
                  <tr key={cert.id} className="border-b border-border/20 hover:bg-muted/10">
                    <td className="p-2 font-medium">{cert.mes}</td>
                    <td className="p-2 text-muted-foreground">{formatDate(cert.fecha)}</td>
                    <td className="p-2">
                      <p className="truncate max-w-[180px]" title={cert.obraNombre}>{cert.obraNombre}</p>
                      <p className="text-[10px] text-muted-foreground truncate max-w-[180px]" title={cert.objetoNombre}>
                        {cert.objetoNombre}
                      </p>
                    </td>
                    <td className="p-2 font-mono text-muted-foreground">{cert.numeroFactura ?? '—'}</td>
                    <td className="p-2 text-right font-mono">{formatCUP(cert.valorCertificado)}</td>
                    <td className="p-2 text-right font-mono text-muted-foreground">{formatCUP(cert.descuentoMateriales)}</td>
                    <td className="p-2 text-right font-mono">{formatCUP(cert.totalFactura)}</td>
                    <td className="p-2 text-right">
                      <span className={cn(
                        'font-mono font-medium',
                        cert.factorOrigen === 'constructor' ? 'text-violet-500' : 'text-muted-foreground'
                      )}>
                        {cert.factor}%
                      </span>
                    </td>
                    <td className="p-2 text-right font-mono font-bold text-primary">
                      {formatCUP(cert.valorCalculado)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border/50 font-semibold bg-primary/5">
                  <td colSpan={6} className="p-2 text-right">Subtotal {grupo.constructorNombre}</td>
                  <td className="p-2 text-right font-mono">{formatCUP(grupo.totalFacturado)}</td>
                  <td className="p-2"></td>
                  <td className="p-2 text-right font-mono text-primary">{formatCUP(grupo.totalCalculado)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  )
}

// ===================================================================
// Subcomponentes
// ===================================================================

function KPICard({
  label, value, icon, color, highlight,
}: {
  label: string
  value: string
  icon: React.ReactNode
  color: 'primary' | 'accent' | 'blue' | 'green'
  highlight?: boolean
}) {
  const colorMap = {
    primary: 'text-primary bg-primary/5 border-primary/20',
    accent: 'text-accent bg-accent/5 border-accent/20',
    blue: 'text-blue-500 bg-blue-500/5 border-blue-500/20',
    green: 'text-green-500 bg-green-500/5 border-green-500/20',
  }
  return (
    <div className={cn(
      'rounded-xl border px-4 py-3 backdrop-blur-sm',
      colorMap[color],
      highlight && 'ring-1 ring-primary/30 shadow-md shadow-primary/10'
    )}>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className={cn('text-base sm:text-lg font-display font-bold font-mono truncate', colorMap[color].split(' ')[0])}>
        {value}
      </p>
    </div>
  )
}
