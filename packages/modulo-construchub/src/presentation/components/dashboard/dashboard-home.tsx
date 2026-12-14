// ===================================================================
// COMPONENTE: Dashboard Home — inteligente con gráficos
// ===================================================================

'use client'

import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Building2, Wallet, Package, Receipt, Calculator, TrendingUp,
  TrendingDown, Users, FileText, HardHat, Layers, CheckCircle2,
  Clock, DollarSign,
  type LucideIcon,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Area, AreaChart,
  RadialBarChart, RadialBar, Legend,
} from 'recharts'
import { Card, CardContent } from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { useAuthViewModel } from '../../viewmodels/auth.viewmodel'
import { GradientText, GlowBadge } from '../ui-futurista'
import { rutaInterna } from '../../../rutas'

interface DashboardHomeProps {
  onNavegar: (vista: string) => void
}

const COLORS = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

const MES_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

const CATEGORIA_LABELS: Record<string, string> = {
  ALIMENTACION: 'Alimentación',
  ALOJAMIENTO: 'Alojamiento',
  TAXICUBA: 'TaxiCuba',
  TRANSCARGO: 'Transcargo',
  EPROB: 'EPROB',
  MATERIALES_CONSTRUCCION: 'Materiales',
  ESCAMBRAY: 'Escambray',
}

export function DashboardHome({ onNavegar }: DashboardHomeProps) {
  const { sesion } = useAuthViewModel()

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/dashboard'), { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar estadísticas')
      return res.json()
    },
    refetchInterval: 30000,
  })

  if (!sesion) return null

  const hora = new Date().getHours()
  const saludo = hora < 12 ? 'Buenos días' : hora < 18 ? 'Buenas tardes' : 'Buenas noches'
  const esAdmin = sesion.rol === 'DUEÑO' || sesion.rol === 'ADMINISTRADOR'

  const formatCUP = (n: number) =>
    new Intl.NumberFormat('es-CU', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n) + ' CUP'

  const pendientePositivo = (stats?.finanzas?.totalPendiente ?? 0) >= 0

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* === SALUDO === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mb-1">
          {saludo}, {sesion.nombre.split(' ')[0]} 👋
        </h1>
        <p className="text-muted-foreground/70">
          Ejercicio activo: <span className="font-mono font-bold text-primary">{sesion.ejercicioAnio}</span>
          {' · '}
          {esAdmin ? 'Tienes acceso completo' : 'Estás viendo tus datos'}
        </p>
      </motion.div>

      {/* === KPI CARDS === */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KPICard icon={Building2} label="Obras" value={stats?.totales?.obras ?? 0} onClick={() => onNavegar('obras')} delay={0} />
        <KPICard icon={Layers} label="Objetos" value={stats?.totales?.objetos ?? 0} onClick={() => onNavegar('obras')} delay={0.05} />
        <KPICard icon={Package} label="Vales" value={stats?.totales?.vales ?? 0} onClick={() => onNavegar('almacen')} delay={0.1} />
        <KPICard icon={Receipt} label="Fact. Serv." value={stats?.totales?.facturasServicio ?? 0} onClick={() => onNavegar('facturas-servicios')} delay={0.15} />
        <KPICard icon={Calculator} label="Presup." value={stats?.totales?.presupuestos ?? 0} onClick={() => onNavegar('presupuestos')} delay={0.2} />
        <KPICard icon={TrendingUp} label="Certif." value={stats?.totales?.certificaciones ?? 0} onClick={() => onNavegar('obras')} delay={0.25} />
      </div>

      {/* === FINANZAS === */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <FinanceCard icon={Wallet} label="Total Contratado" value={formatCUP(stats?.finanzas?.totalContratado ?? 0)} color="primary" delay={0.3} />
        <FinanceCard icon={TrendingUp} label="Total Certificado" value={formatCUP(stats?.finanzas?.totalCertificado ?? 0)} color="accent" delay={0.35} />
        <FinanceCard icon={pendientePositivo ? TrendingUp : TrendingDown} label="Pendiente Fact." value={formatCUP(Math.abs(stats?.finanzas?.totalPendiente ?? 0))} color={pendientePositivo ? 'green' : 'red'} delay={0.4} />
        <FinanceCard icon={Receipt} label="Total Servicios" value={formatCUP(stats?.finanzas?.totalMontoServicios ?? 0)} color="blue" delay={0.45} />
      </div>

      {/* === GRÁFICOS === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Tendencia mensual */}
        <ChartCard title="Certificaciones mensuales" subtitle="Valor certificado vs pagado (CUP)" delay={0.5}>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={stats?.tendenciaMensual ?? []}>
              <defs>
                <linearGradient id="colorCert" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorPagado" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 5%)" />
              <XAxis dataKey="mes" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px', color: 'white' }} formatter={(v: number, name: string) => [formatCUP(v), name]} />
              <Area type="monotone" dataKey="valor" name="Certificado" stroke="#7c3aed" strokeWidth={2} fill="url(#colorCert)" />
              <Area type="monotone" dataKey="pagado" name="Pagado" stroke="#10b981" strokeWidth={2} fill="url(#colorPagado)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Ejecución financiera */}
        <ChartCard title="Ejecución financiera" subtitle="% certificado y pagado del total contratado" delay={0.55}>
          <div className="grid grid-cols-2 gap-4">
            {/* Radial ejecución */}
            <div className="flex flex-col items-center">
              <ResponsiveContainer width="100%" height={140}>
                <RadialBarChart
                  innerRadius="50%"
                  outerRadius="90%"
                  data={[{
                    name: 'Ejecutado',
                    value: stats?.finanzas?.porcentajeEjecucion ?? 0,
                    fill: '#7c3aed',
                  }]}
                  startAngle={90}
                  endAngle={-270}
                >
                  <RadialBar background dataKey="value" cornerRadius={10} />
                </RadialBarChart>
              </ResponsiveContainer>
              <div className="text-center -mt-8">
                <p className="font-display text-2xl font-bold text-gradient">{stats?.finanzas?.porcentajeEjecucion ?? 0}%</p>
                <p className="text-[10px] text-muted-foreground/60">Ejecutado</p>
              </div>
            </div>
            {/* Radial pagado */}
            <div className="flex flex-col items-center">
              <ResponsiveContainer width="100%" height={140}>
                <RadialBarChart
                  innerRadius="50%"
                  outerRadius="90%"
                  data={[{
                    name: 'Pagado',
                    value: stats?.finanzas?.porcentajePagado ?? 0,
                    fill: '#10b981',
                  }]}
                  startAngle={90}
                  endAngle={-270}
                >
                  <RadialBar background dataKey="value" cornerRadius={10} />
                </RadialBarChart>
              </ResponsiveContainer>
              <div className="text-center -mt-8">
                <p className="font-display text-2xl font-bold text-green-500">{stats?.finanzas?.porcentajePagado ?? 0}%</p>
                <p className="text-[10px] text-muted-foreground/60">Pagado</p>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-border/30 grid grid-cols-2 gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <div>
                <p className="text-[10px] text-muted-foreground/60 uppercase">Pagado</p>
                <p className="font-mono text-sm font-bold">{formatCUP(stats?.finanzas?.totalPagado ?? 0)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-500" />
              <div>
                <p className="text-[10px] text-muted-foreground/60 uppercase">Pendiente pago</p>
                <p className="font-mono text-sm font-bold">{formatCUP(stats?.finanzas?.totalPendientePago ?? 0)}</p>
              </div>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* === SEGUNDA FILA === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Facturas de servicio por categoría */}
        <ChartCard title="Facturas de servicio por categoría" subtitle="Monto total en CUP" delay={0.6}>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={(stats?.porCategoriaServicio ?? []).map((c: { categoria: string; monto: number }) => ({
                  name: CATEGORIA_LABELS[c.categoria] ?? c.categoria,
                  value: c.monto,
                }))}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={90}
                paddingAngle={3}
                dataKey="value"
                nameKey="name"
              >
                {(stats?.porCategoriaServicio ?? []).map((_: unknown, i: number) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px', color: 'white' }}
                labelStyle={{ color: 'white', fontWeight: 'bold', marginBottom: '4px' }}
                itemStyle={{ color: 'white' }}
                formatter={(v: number, _name: string, entry: { payload?: { name?: string } }) => {
                  const label = entry?.payload?.name ?? 'Monto'
                  return [formatCUP(v), label]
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
        </ChartCard>

        {/* Estado de certificaciones */}
        <ChartCard title="Estado de certificaciones" subtitle="Pagadas vs pendientes" delay={0.65}>
          <div className="flex items-center justify-around" style={{ minHeight: 220 }}>
            <div className="flex flex-col items-center gap-2">
              <div className="h-24 w-24 rounded-full bg-green-500/10 border-2 border-green-500/30 flex items-center justify-center">
                <CheckCircle2 className="h-10 w-10 text-green-500" />
              </div>
              <p className="font-display text-2xl font-bold text-green-500">{stats?.totales?.certificacionesPagadas ?? 0}</p>
              <p className="text-xs text-muted-foreground/60 uppercase">Pagadas</p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="h-24 w-24 rounded-full bg-yellow-500/10 border-2 border-yellow-500/30 flex items-center justify-center">
                <Clock className="h-10 w-10 text-yellow-500" />
              </div>
              <p className="font-display text-2xl font-bold text-yellow-500">
                {(stats?.totales?.certificaciones ?? 0) - (stats?.totales?.certificacionesPagadas ?? 0)}
              </p>
              <p className="text-xs text-muted-foreground/60 uppercase">Pendientes</p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="h-24 w-24 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center">
                <TrendingUp className="h-10 w-10 text-primary" />
              </div>
              <p className="font-display text-2xl font-bold text-primary">{stats?.totales?.certificaciones ?? 0}</p>
              <p className="text-xs text-muted-foreground/60 uppercase">Total</p>
            </div>
          </div>
        </ChartCard>
      </div>

      {/* === ACCESOS DIRECTOS === */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.7 }}>
        <h3 className="font-display text-lg font-semibold mb-3">Accesos directos</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <QuickAccess icon={Building2} label="Obras" onClick={() => onNavegar('obras')} />
          <QuickAccess icon={Package} label="Almacén" onClick={() => onNavegar('almacen')} />
          <QuickAccess icon={Calculator} label="Presupuestos" onClick={() => onNavegar('presupuestos')} />
          <QuickAccess icon={Receipt} label="Fact. Serv." onClick={() => onNavegar('facturas-servicios')} />
          {esAdmin && <QuickAccess icon={Users} label="Usuarios" onClick={() => onNavegar('usuarios')} />}
          {esAdmin && <QuickAccess icon={FileText} label="Config" onClick={() => onNavegar('configuracion')} />}
        </div>
      </motion.div>
    </div>
  )
}

// ===================================================================
// Subcomponentes
// ===================================================================

function ChartCard({ title, subtitle, delay, children }: { title: string; subtitle: string; delay: number; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay }}>
      <Card className="glass border-border/50">
        <CardContent className="p-6">
          <h3 className="font-display text-lg font-semibold mb-1">{title}</h3>
          <p className="text-xs text-muted-foreground/60 mb-4">{subtitle}</p>
          {children}
        </CardContent>
      </Card>
    </motion.div>
  )
}

function KPICard({ icon: Icon, label, value, onClick, delay }: { icon: LucideIcon; label: string; value: number; onClick: () => void; delay: number }) {
  return (
    <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay }} whileHover={{ y: -3, scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={onClick} className="glass rounded-2xl p-4 border-glow text-left">
      <Icon className="h-5 w-5 text-primary mb-2" />
      <p className="font-display text-2xl font-bold">{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 mt-0.5">{label}</p>
    </motion.button>
  )
}

function FinanceCard({ icon: Icon, label, value, color, delay }: { icon: LucideIcon; label: string; value: string; color: 'primary' | 'accent' | 'green' | 'red' | 'blue'; delay: number }) {
  const colors = {
    primary: 'text-primary bg-primary/10', accent: 'text-accent bg-accent/10',
    green: 'text-green-500 bg-green-500/10', red: 'text-red-500 bg-red-500/10', blue: 'text-blue-500 bg-blue-500/10',
  }[color]
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay }} className="glass rounded-2xl p-5 border-glow">
      <div className={`h-10 w-10 rounded-xl ${colors} flex items-center justify-center mb-3`}>
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold">{label}</p>
      <p className="font-display text-xl font-bold mt-1 font-mono">{value}</p>
    </motion.div>
  )
}

function QuickAccess({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <motion.button whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }} onClick={onClick} className="glass rounded-xl p-4 flex flex-col items-center gap-2 border-glow">
      <Icon className="h-6 w-6 text-primary" />
      <span className="text-xs font-medium">{label}</span>
    </motion.button>
  )
}
