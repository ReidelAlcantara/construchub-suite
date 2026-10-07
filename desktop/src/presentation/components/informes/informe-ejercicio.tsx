// ===================================================================
// COMPONENTE: InformeEjercicio — Comparativa de objetos del ejercicio
// ===================================================================
// Vista con:
//   - KPIs globales del ejercicio
//   - Distribución por estado (sobregirado, en presupuesto, etc.)
//   - BarChart horizontal: Top 10 objetos por certificado
//   - Tabla ordenable con todos los objetos
//   - Top constructores
//   - Botón Exportar PDF
// ===================================================================

'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Download, Loader2, TrendingUp, TrendingDown, Wallet,
  CheckCircle2, Clock, AlertTriangle, Building2, HardHat, Search,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, PieChart, Pie, Legend,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useInformeEjercicio } from '@/presentation/viewmodels/informes.viewmodel'
import { exportarInformeEjercicioPDF } from './export-ejercicio-pdf'
import { GradientText, GlowBadge } from '@/presentation/components/ui-futurista'
import { LogoMarcaChip } from '@/presentation/components/compartidos/logo-marca-chip'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface InformeEjercicioProps {
  onVolver: () => void
  onVerObjeto?: (objetoId: string) => void
}

const COLORS = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

function formatCUP(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n) + ' CUP'
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`
  return String(n)
}

type SortKey = 'nombre' | 'valorTotalContratado' | 'totalCertificado' | 'pendientePorFacturar' | 'totalPagado' | 'porcentajeEjecucion'

export function InformeEjercicio({ onVolver, onVerObjeto }: InformeEjercicioProps) {
  const { data: informe, isLoading, error } = useInformeEjercicio()
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState<string>('todos')
  const [sortKey, setSortKey] = useState<SortKey>('totalCertificado')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [exportando, setExportando] = useState(false)

  const handleExportarPDF = () => {
    if (!informe) return
    setExportando(true)
    try {
      exportarInformeEjercicioPDF(informe)
      toast.success('PDF generado correctamente')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al generar PDF')
    } finally {
      setExportando(false)
    }
  }

  const objetosFiltrados = useMemo(() => {
    if (!informe) return []
    let lista = [...informe.objetos]

    // Filtro por búsqueda
    if (busqueda) {
      const q = busqueda.toLowerCase()
      lista = lista.filter((o) =>
        o.nombre.toLowerCase().includes(q) ||
        o.obra.nombre.toLowerCase().includes(q) ||
        o.constructorContratado.toLowerCase().includes(q) ||
        o.numeroContrato.toLowerCase().includes(q),
      )
    }

    // Filtro por estado
    if (filtroEstado !== 'todos') {
      lista = lista.filter((o) => o.estado === filtroEstado)
    }

    // Ordenamiento
    lista.sort((a, b) => {
      let cmp = 0
      if (sortKey === 'nombre') {
        cmp = a.nombre.localeCompare(b.nombre)
      } else {
        cmp = a[sortKey] - b[sortKey]
      }
      return sortDir === 'asc' ? cmp : -cmp
    })

    return lista
  }, [informe, busqueda, filtroEstado, sortKey, sortDir])

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Generando informe comparativo...</p>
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

  const { ejercicio, ranking, distribucion, topConstructores, totales } = informe

  // Datos para BarChart horizontal (top 10 objetos por certificado)
  const barData = ranking.map((o, idx) => ({
    name: o.nombre.length > 20 ? o.nombre.substring(0, 20) + '...' : o.nombre,
    fullName: o.nombre,
    value: o.totalCertificado,
    color: COLORS[idx % COLORS.length],
  }))

  // Datos para PieChart (distribución por estado)
  const pieData = [
    { name: 'Sobregirado', value: distribucion.sobregirado, color: COLORS[4] },
    { name: 'En presupuesto', value: distribucion.en_presupuesto, color: COLORS[2] },
    { name: 'Sin certificar', value: distribucion.sin_certificar, color: COLORS[3] },
    { name: 'Totalmente cert.', value: distribucion.totalmente_certificado, color: COLORS[0] },
  ].filter((d) => d.value > 0)

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* === HEADER === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onVolver} className="h-10 w-10">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <LogoMarcaChip className="h-11 w-11" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Comparativa de <GradientText>Objetos</GradientText>
            </h1>
            <p className="text-xs text-muted-foreground">
              Ejercicio {ejercicio.anio} · {totales.cantidadObjetos} objeto(s)
            </p>
          </div>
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

      {/* === KPIs GLOBALES === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KPICard
            label="Total Contratado"
            value={formatCUP(totales.valorTotalContratado)}
            icon={<Wallet className="h-4 w-4" />}
            color="primary"
          />
          <KPICard
            label="Total Certificado"
            value={formatCUP(totales.totalCertificado)}
            icon={<TrendingUp className="h-4 w-4" />}
            color="accent"
            sub={`${totales.porcentajeEjecucion.toFixed(1)}% ejecutado`}
          />
          <KPICard
            label="Pendiente Fact."
            value={formatCUP(totales.pendientePorFacturar)}
            icon={totales.pendientePorFacturar < 0 ? <TrendingDown className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
            color={totales.pendientePorFacturar < 0 ? 'red' : 'blue'}
          />
          <KPICard
            label="Total Pagado"
            value={formatCUP(totales.totalPagado)}
            icon={<CheckCircle2 className="h-4 w-4" />}
            color="green"
            sub={`${totales.porcentajePagado.toFixed(1)}% pagado`}
          />
        </div>
      </motion.div>

      {/* === GRÁFICOS === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* BarChart horizontal: Top 10 objetos por certificado */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
          <Card className="glass border-border/50 h-full">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display font-semibold">Top 10 objetos por certificado</h3>
                  <p className="text-[11px] text-muted-foreground">Valor certificado en CUP</p>
                </div>
                <Badge variant="outline" className="text-xs">Top 10</Badge>
              </div>
              {barData.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  No hay objetos con certificaciones en este ejercicio.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={Math.max(240, barData.length * 32)}>
                  <BarChart
                    data={barData}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 5, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 5%)" horizontal={false} />
                    <XAxis type="number" stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => formatCompact(v)} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke="var(--muted-foreground)"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      width={140}
                      tickFormatter={(value: string) => value.length > 18 ? value.substring(0, 18) + '…' : value}
                    />
                    <Tooltip
                      contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px', color: 'white' }}
                      formatter={(v: number, _name: string, props: { payload?: { fullName?: string } }) => [formatCUP(v), props?.payload?.fullName ?? '']}
                    />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                      {barData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* PieChart: Distribución por estado */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.2 }}>
          <Card className="glass border-border/50 h-full">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display font-semibold">Distribución por estado</h3>
                  <p className="text-[11px] text-muted-foreground">Clasificación de objetos</p>
                </div>
              </div>
              {pieData.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  No hay objetos en este ejercicio.
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                        nameKey="name"
                      >
                        {pieData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px', color: 'white' }}
                        labelStyle={{ color: 'white', fontWeight: 'bold', marginBottom: '4px' }}
                        itemStyle={{ color: 'white' }}
                        formatter={(v: number, _name: string, entry: { payload?: { name?: string } }) => {
                          const label = entry?.payload?.name ?? ''
                          return [`${v} objeto(s)`, label]
                        }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '11px' }}
                        formatter={(value: string) => (
                          <span style={{ color: 'var(--foreground)' }}>{value}</span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-border/30">
                    {pieData.map((d) => (
                      <div key={d.name} className="flex items-center gap-2 text-xs">
                        <div className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                        <span className="text-muted-foreground">{d.name}</span>
                        <span className="font-bold ml-auto">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* === TOP CONSTRUCTORES === */}
      {topConstructores.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.25 }}>
          <Card className="glass border-border/50">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <HardHat className="h-4 w-4 text-primary" />
                <h3 className="font-display font-semibold">Top constructores</h3>
                <Badge variant="outline" className="text-xs">Por monto certificado</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {topConstructores.slice(0, 6).map((c, idx) => (
                  <div key={c.nombre} className="rounded-lg border border-border/40 bg-muted/20 px-3 py-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono text-muted-foreground">#{idx + 1}</span>
                      <Badge variant="outline" className="text-[10px]">{c.cantidadObjetos} obj.</Badge>
                    </div>
                    <p className="text-sm font-medium truncate" title={c.nombre}>{c.nombre}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[10px] text-muted-foreground">Certificado:</span>
                      <span className="text-xs font-mono font-bold text-primary">{formatCUP(c.totalCertificado)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-[10px] text-muted-foreground">Contratado:</span>
                      <span className="text-[10px] font-mono text-muted-foreground">{formatCUP(c.totalContratado)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* === TABLA DE OBJETOS === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.3 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                <h3 className="font-display font-semibold">Lista de objetos</h3>
                <Badge variant="outline" className="text-xs">{objetosFiltrados.length} de {totales.cantidadObjetos}</Badge>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="pl-9 h-9 w-full sm:w-48"
                  />
                </div>
                <Select value={filtroEstado} onValueChange={setFiltroEstado}>
                  <SelectTrigger className="h-9 w-full sm:w-44">
                    <SelectValue placeholder="Estado..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos los estados</SelectItem>
                    <SelectItem value="en_presupuesto">En presupuesto</SelectItem>
                    <SelectItem value="sobregirado">Sobregirado</SelectItem>
                    <SelectItem value="sin_certificar">Sin certificar</SelectItem>
                    <SelectItem value="totalmente_certificado">Totalmente certificado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {objetosFiltrados.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground">
                {busqueda || filtroEstado !== 'todos'
                  ? 'No se encontraron objetos con los filtros aplicados.'
                  : 'No hay objetos en este ejercicio.'}
              </div>
            ) : (
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left border-b border-border/50 text-muted-foreground">
                      <th className="pb-2 pr-3 font-medium cursor-pointer hover:text-foreground" onClick={() => handleSort('nombre')}>
                        Objeto {sortKey === 'nombre' && (sortDir === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="pb-2 pr-3 font-medium">Obra</th>
                      <th className="pb-2 pr-3 font-medium cursor-pointer hover:text-foreground text-right" onClick={() => handleSort('valorTotalContratado')}>
                        Contratado {sortKey === 'valorTotalContratado' && (sortDir === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="pb-2 pr-3 font-medium cursor-pointer hover:text-foreground text-right" onClick={() => handleSort('totalCertificado')}>
                        Certificado {sortKey === 'totalCertificado' && (sortDir === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="pb-2 pr-3 font-medium cursor-pointer hover:text-foreground text-right" onClick={() => handleSort('pendientePorFacturar')}>
                        Pendiente {sortKey === 'pendientePorFacturar' && (sortDir === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="pb-2 pr-3 font-medium cursor-pointer hover:text-foreground text-right" onClick={() => handleSort('totalPagado')}>
                        Pagado {sortKey === 'totalPagado' && (sortDir === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="pb-2 pr-3 font-medium cursor-pointer hover:text-foreground text-right" onClick={() => handleSort('porcentajeEjecucion')}>
                        % Ejec. {sortKey === 'porcentajeEjecucion' && (sortDir === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="pb-2 pr-3 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {objetosFiltrados.map((o) => (
                      <tr
                        key={o.id}
                        className="border-b border-border/20 hover:bg-muted/20 cursor-pointer"
                        onClick={() => onVerObjeto?.(o.id)}
                      >
                        <td className="py-2 pr-3 font-medium">
                          <div className="truncate max-w-[180px]" title={o.nombre}>{o.nombre}</div>
                          <div className="text-[10px] text-muted-foreground font-mono truncate max-w-[180px]">{o.numeroContrato}</div>
                        </td>
                        <td className="py-2 pr-3 text-muted-foreground">
                          <div className="truncate max-w-[140px]" title={o.obra.nombre}>{o.obra.nombre}</div>
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">{formatCUP(o.valorTotalContratado)}</td>
                        <td className="py-2 pr-3 text-right font-mono font-semibold text-primary">{formatCUP(o.totalCertificado)}</td>
                        <td className={cn('py-2 pr-3 text-right font-mono', o.sobregirado ? 'text-destructive font-bold' : 'text-muted-foreground')}>
                          {formatCUP(o.pendientePorFacturar)}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-green-600 dark:text-green-400">{formatCUP(o.totalPagado)}</td>
                        <td className="py-2 pr-3 text-right">
                          <span className={cn(
                            'font-mono font-medium',
                            o.porcentajeEjecucion >= 100 ? 'text-destructive' :
                            o.porcentajeEjecucion >= 75 ? 'text-green-500' :
                            o.porcentajeEjecucion >= 25 ? 'text-amber-500' :
                            'text-muted-foreground',
                          )}>
                            {o.porcentajeEjecucion.toFixed(0)}%
                          </span>
                        </td>
                        <td className="py-2 pr-3">
                          <EstadoBadge estado={o.estado} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-border/50 font-semibold">
                      <td colSpan={2} className="pt-2 pr-3 text-right">TOTALES</td>
                      <td className="pt-2 pr-3 text-right font-mono">{formatCUP(totales.valorTotalContratado)}</td>
                      <td className="pt-2 pr-3 text-right font-mono text-primary">{formatCUP(totales.totalCertificado)}</td>
                      <td className={cn('pt-2 pr-3 text-right font-mono', totales.pendientePorFacturar < 0 ? 'text-destructive' : '')}>{formatCUP(totales.pendientePorFacturar)}</td>
                      <td className="pt-2 pr-3 text-right font-mono text-green-600 dark:text-green-400">{formatCUP(totales.totalPagado)}</td>
                      <td className="pt-2 pr-3 text-right font-mono">{totales.porcentajeEjecucion.toFixed(0)}%</td>
                      <td className="pt-2 pr-3"></td>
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
  color: 'primary' | 'accent' | 'blue' | 'green' | 'red'
  sub?: string
}) {
  const colorMap = {
    primary: 'text-primary',
    accent: 'text-accent',
    blue: 'text-blue-500',
    green: 'text-green-500',
    red: 'text-destructive',
  }
  const bgMap = {
    primary: 'bg-primary/5 border-primary/20',
    accent: 'bg-accent/5 border-accent/20',
    blue: 'bg-blue-500/5 border-blue-500/20',
    green: 'bg-green-500/5 border-green-500/20',
    red: 'bg-destructive/5 border-destructive/20',
  }
  return (
    <div className={cn('rounded-xl border px-4 py-3 backdrop-blur-sm', bgMap[color])}>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className={cn('text-base sm:text-lg font-display font-bold font-mono truncate', colorMap[color])}>
        {value}
      </p>
      {sub && <p className="text-[10px] text-muted-foreground/70 mt-0.5 truncate">{sub}</p>}
    </div>
  )
}

function EstadoBadge({ estado }: { estado: string }) {
  switch (estado) {
    case 'sobregirado':
      return <GlowBadge variant="danger">Sobregirado</GlowBadge>
    case 'en_presupuesto':
      return <GlowBadge variant="info">En presupuesto</GlowBadge>
    case 'sin_certificar':
      return <GlowBadge variant="warning">Sin certificar</GlowBadge>
    case 'totalmente_certificado':
      return <GlowBadge variant="success">Completo</GlowBadge>
    default:
      return <Badge variant="outline">{estado}</Badge>
  }
}
