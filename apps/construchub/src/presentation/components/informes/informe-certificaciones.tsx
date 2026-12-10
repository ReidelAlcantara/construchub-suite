// ===================================================================
// COMPONENTE: InformeCertificaciones — tabla pivote mes × objeto
// ===================================================================
// Muestra:
//   - KPIs (total certificado, pagado, pendiente, cantidad)
//   - Heatmap de intensidad por mes
//   - Tabla pivote: filas = objetos, columnas = Ene-Dic + Total
//   - Filtros: por obra, por estado de pago
//   - Stacked BarChart: certificado vs pagado por mes
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Download, Loader2, AlertTriangle, TrendingUp, Wallet,
  CheckCircle2, Clock, Calendar,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useInformeCertificaciones } from '@/presentation/viewmodels/informes.viewmodel'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import { exportarInformeCertificacionesPDF } from './export-certificaciones-pdf'
import { GradientText } from '@/presentation/components/ui-futurista'
import { LogoMarcaChip } from '@/presentation/components/compartidos/logo-marca-chip'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface InformeCertificacionesProps {
  onVolver: () => void
}

function formatCUP(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n) + ' CUP'
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`
  return String(n)
}

export function InformeCertificaciones({ onVolver }: InformeCertificacionesProps) {
  const { data: obras = [] } = useObras()
  const [obraFiltro, setObraFiltro] = useState<string>('todas')
  const [pagoFiltro, setPagoFiltro] = useState<string>('todos')
  const [exportando, setExportando] = useState(false)

  const handleExportarPDF = () => {
    if (!informe) return
    setExportando(true)
    try {
      exportarInformeCertificacionesPDF(informe)
      toast.success('PDF generado correctamente')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al generar PDF')
    } finally {
      setExportando(false)
    }
  }

  const filtros = {
    obraId: obraFiltro !== 'todas' ? obraFiltro : undefined,
    pagada: pagoFiltro === 'pagadas' ? true : pagoFiltro === 'pendientes' ? false : undefined,
  }

  const { data: informe, isLoading, error } = useInformeCertificaciones(filtros)

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Generando tabla pivote...</p>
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

  const { meses, objetos, totalesPorMes, intensidadMeses, totales, distribucionPago } = informe

  // Datos para BarChart: certificado vs pagado por mes
  const barData = meses.map((mes, idx) => ({
    mes,
    certificado: totalesPorMes[idx],
    pagado: objetos.reduce((s, o) => {
      // Aproximación: pagado proporcional al total del mes
      const mesValue = o.meses[idx]
      const ratio = o.total > 0 ? o.totalPagado / o.total : 0
      return s + mesValue * ratio
    }, 0),
  }))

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
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Estado de <GradientText>Certificaciones</GradientText>
          </h1>
          <p className="text-xs text-muted-foreground">
            Ejercicio {informe.ejercicio.anio} · {totales.cantidadCertificaciones} certificación(es) en {totales.cantidadObjetos} objeto(s)
          </p>
        </div>
        <Button
          onClick={handleExportarPDF}
          disabled={exportando}
          className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
        >
          {exportando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Exportar PDF
        </Button>
      </motion.div>

      {/* === KPIs === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KPICard
            label="Total Certificado"
            value={formatCUP(totales.totalCertificado)}
            icon={<TrendingUp className="h-4 w-4" />}
            color="primary"
          />
          <KPICard
            label="Total Pagado"
            value={formatCUP(totales.totalPagado)}
            icon={<CheckCircle2 className="h-4 w-4" />}
            color="green"
            sub={`${distribucionPago.pagadas} pagada(s)`}
          />
          <KPICard
            label="Pendiente Pago"
            value={formatCUP(totales.totalPendiente)}
            icon={<Clock className="h-4 w-4" />}
            color="amber"
            sub={`${distribucionPago.pendientes} pendiente(s)`}
          />
          <KPICard
            label="Certificaciones"
            value={String(totales.cantidadCertificaciones)}
            icon={<Wallet className="h-4 w-4" />}
            color="blue"
          />
        </div>
      </motion.div>

      {/* === FILTROS === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-4 flex flex-col sm:flex-row gap-3">
            <div className="flex-1 min-w-0">
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Filtrar por obra</label>
              <Select value={obraFiltro} onValueChange={setObraFiltro}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todas las obras" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas las obras</SelectItem>
                  {obras.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      <div className="flex flex-col min-w-0 max-w-full">
                        <span className="truncate">{o.nombre}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-0">
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Filtrar por estado de pago</label>
              <Select value={pagoFiltro} onValueChange={setPagoFiltro}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los estados</SelectItem>
                  <SelectItem value="pagadas">Solo pagadas</SelectItem>
                  <SelectItem value="pendientes">Solo pendientes</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === HEATMAP === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.2 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-semibold">Mapa de calor mensual</h3>
                <p className="text-[11px] text-muted-foreground">Intensidad de certificaciones por mes</p>
              </div>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
              {meses.map((mes, idx) => {
                const intensidad = intensidadMeses[idx]
                const valor = totalesPorMes[idx]
                return (
                  <div
                    key={idx}
                    className="rounded-lg p-2 text-center transition-all hover:scale-105 cursor-default"
                    style={{
                      backgroundColor: intensidad > 0
                        ? `rgba(124, 58, 237, ${0.15 + intensidad * 0.85})`
                        : 'rgba(241, 245, 249, 0.3)',
                      color: intensidad > 0.5 ? 'white' : 'inherit',
                    }}
                    title={`${mes}: ${formatCUP(valor)}`}
                  >
                    <p className="text-[10px] font-medium uppercase">{mes}</p>
                    <p className="text-xs font-mono font-bold mt-0.5">
                      {valor > 0 ? formatCompact(valor) : '—'}
                    </p>
                  </div>
                )
              })}
            </div>
            <div className="flex items-center justify-end gap-2 mt-3 text-[10px] text-muted-foreground">
              <span>Menor</span>
              <div className="flex gap-0.5">
                {[0.2, 0.4, 0.6, 0.8, 1].map((i) => (
                  <div
                    key={i}
                    className="h-3 w-6 rounded"
                    style={{ backgroundColor: `rgba(124, 58, 237, ${i})` }}
                  />
                ))}
              </div>
              <span>Mayor</span>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === BARCHART: certificado vs pagado por mes === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.25 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-semibold">Certificado vs Pagado por mes</h3>
                <p className="text-[11px] text-muted-foreground">Comparativa mensual (CUP)</p>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 5%)" />
                <XAxis dataKey="mes" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => formatCompact(v)} />
                <Tooltip
                  contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px', color: 'white' }}
                  formatter={(v: number, name: string) => [formatCUP(v), name]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', color: 'var(--foreground)' }} />
                <Bar dataKey="certificado" name="Certificado" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pagado" name="Pagado" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* === TABLA PIVOTE === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.3 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h3 className="font-display font-semibold">Tabla pivote: Objeto × Mes</h3>
                <Badge variant="outline" className="text-xs">{objetos.length} objetos</Badge>
              </div>
            </div>

            {objetos.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground">
                No hay certificaciones que coincidan con los filtros aplicados.
              </div>
            ) : (
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left border-b border-border/50 text-muted-foreground">
                      <th className="pb-2 pr-2 font-medium sticky left-0 bg-card/40 backdrop-blur-sm z-10 min-w-[180px]">Objeto</th>
                      {meses.map((mes) => (
                        <th key={mes} className="pb-2 pr-2 font-medium text-center min-w-[60px]">{mes}</th>
                      ))}
                      <th className="pb-2 pr-2 font-medium text-right min-w-[100px]">Total</th>
                      <th className="pb-2 pr-2 font-medium text-right min-w-[80px]">Pagado</th>
                      <th className="pb-2 pr-2 font-medium text-right min-w-[80px]">Pendiente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {objetos.map((obj) => {
                      const maxMesValue = Math.max(...obj.meses, 1)
                      return (
                        <tr key={obj.objetoId} className="border-b border-border/20 hover:bg-muted/20">
                          <td className="py-2 pr-2 sticky left-0 bg-card/40 backdrop-blur-sm z-10">
                            <div className="font-medium truncate max-w-[180px]" title={obj.objetoNombre}>{obj.objetoNombre}</div>
                            <div className="text-[10px] text-muted-foreground truncate max-w-[180px]" title={obj.obraNombre}>{obj.obraNombre}</div>
                          </td>
                          {obj.meses.map((valor, idx) => {
                            const intensidad = valor / maxMesValue
                            return (
                              <td
                                key={idx}
                                className="py-2 pr-2 text-center font-mono"
                                style={{
                                  backgroundColor: valor > 0
                                    ? `rgba(124, 58, 237, ${0.05 + intensidad * 0.15})`
                                    : 'transparent',
                                }}
                              >
                                {valor > 0 ? (
                                  <span className="text-[10px]" title={formatCUP(valor)}>
                                    {formatCompact(valor)}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground/30">—</span>
                                )}
                              </td>
                            )
                          })}
                          <td className="py-2 pr-2 text-right font-mono font-bold text-primary">{formatCUP(obj.total)}</td>
                          <td className="py-2 pr-2 text-right font-mono text-green-600 dark:text-green-400">{formatCUP(obj.totalPagado)}</td>
                          <td className="py-2 pr-2 text-right font-mono text-amber-600 dark:text-amber-400">{formatCUP(obj.totalPendiente)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-border/50 font-semibold">
                      <td className="pt-2 pr-2 sticky left-0 bg-card/40 backdrop-blur-sm z-10 text-right">TOTALES</td>
                      {totalesPorMes.map((valor, idx) => (
                        <td key={idx} className="pt-2 pr-2 text-center font-mono text-xs">
                          {valor > 0 ? formatCompact(valor) : '—'}
                        </td>
                      ))}
                      <td className="pt-2 pr-2 text-right font-mono text-primary">{formatCUP(totales.totalCertificado)}</td>
                      <td className="pt-2 pr-2 text-right font-mono text-green-600 dark:text-green-400">{formatCUP(totales.totalPagado)}</td>
                      <td className="pt-2 pr-2 text-right font-mono text-amber-600 dark:text-amber-400">{formatCUP(totales.totalPendiente)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

// ===================================================================
// Subcomponentes
// ===================================================================

function KPICard({
  label,
  value,
  icon,
  color,
  sub,
}: {
  label: string
  value: string
  icon: React.ReactNode
  color: 'primary' | 'blue' | 'green' | 'amber'
  sub?: string
}) {
  const colorMap = {
    primary: 'text-primary bg-primary/5 border-primary/20',
    blue: 'text-blue-500 bg-blue-500/5 border-blue-500/20',
    green: 'text-green-500 bg-green-500/5 border-green-500/20',
    amber: 'text-amber-500 bg-amber-500/5 border-amber-500/20',
  }
  return (
    <div className={cn('rounded-xl border px-4 py-3 backdrop-blur-sm', colorMap[color])}>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className={cn('text-base sm:text-lg font-display font-bold font-mono truncate', colorMap[color].split(' ')[0])}>
        {value}
      </p>
      {sub && <p className="text-[10px] text-muted-foreground/70 mt-0.5 truncate">{sub}</p>}
    </div>
  )
}
