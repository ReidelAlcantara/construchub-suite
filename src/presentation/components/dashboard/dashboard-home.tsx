// ===================================================================
// COMPONENTE: Dashboard Home — inteligente con gráficos
// ===================================================================

'use client'

import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Building2, Wallet, Package, Receipt, Calculator, TrendingUp,
  TrendingDown, Users, FileText, HardHat, Layers,
  type LucideIcon,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Area, AreaChart,
  RadialBarChart, RadialBar, Legend,
} from 'recharts'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { GradientText, GlowBadge } from '@/presentation/components/ui-futurista'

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
      const res = await fetch('/api/dashboard', { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar estadísticas')
      return res.json()
    },
    refetchInterval: 30000, // Refrescar cada 30s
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
        <KPICard icon={TrendingUp} label="Certif." value={stats?.totales?.certificaciones ?? 0} onClick={() => onNavegar('presupuestos')} delay={0.25} />
      </div>

      {/* === FINANZAS === */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <FinanceCard
          icon={Wallet}
          label="Total Contratado"
          value={formatCUP(stats?.finanzas?.totalContratado ?? 0)}
          color="primary"
          delay={0.3}
        />
        <FinanceCard
          icon={TrendingUp}
          label="Total Certificado"
          value={formatCUP(stats?.finanzas?.totalCertificado ?? 0)}
          color="accent"
          delay={0.35}
        />
        <FinanceCard
          icon={pendientePositivo ? TrendingUp : TrendingDown}
          label="Pendiente Fact."
          value={formatCUP(Math.abs(stats?.finanzas?.totalPendiente ?? 0))}
          color={pendientePositivo ? 'green' : 'red'}
          delay={0.4}
        />
        <FinanceCard
          icon={Receipt}
          label="Total Servicios"
          value={formatCUP(stats?.finanzas?.totalMontoServicios ?? 0)}
          color="blue"
          delay={0.45}
        />
      </div>

      {/* === GRÁFICOS === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Tendencia mensual de certificaciones */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.5 }}
        >
          <Card className="glass border-border/50">
            <CardContent className="p-6">
              <h3 className="font-display text-lg font-semibold mb-1">Certificaciones mensuales</h3>
              <p className="text-xs text-muted-foreground/60 mb-4">Valor certificado por mes (CUP)</p>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={stats?.tendenciaMensual ?? []}>
                  <defs>
                    <linearGradient id="colorCert" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 5%)" />
                  <XAxis dataKey="mes" stroke="oklch(0.6 0.01 280)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="oklch(0.6 0.01 280)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px' }}
                    formatter={(v: number) => [formatCUP(v), 'Certificado']}
                  />
                  <Area type="monotone" dataKey="valor" stroke="#7c3aed" strokeWidth={2} fill="url(#colorCert)" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Distribución por cadena hotelera */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.55 }}
        >
          <Card className="glass border-border/50">
            <CardContent className="p-6">
              <h3 className="font-display text-lg font-semibold mb-1">Obras por cadena hotelera</h3>
              <p className="text-xs text-muted-foreground/60 mb-4">Distribución y valor contratado</p>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats?.porCadena ?? []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 5%)" horizontal={false} />
                  <XAxis type="number" stroke="oklch(0.6 0.01 280)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`} />
                  <YAxis type="category" dataKey="nombre" stroke="oklch(0.6 0.01 280)" fontSize={11} tickLine={false} axisLine={false} width={80} />
                  <Tooltip
                    contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px' }}
                    formatter={(v: number) => [formatCUP(v), 'Contratado']}
                  />
                  <Bar dataKey="contratado" radius={[0, 8, 8, 0]}>
                    {(stats?.porCadena ?? []).map((_: unknown, i: number) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* === SEGUNDA FILA DE GRÁFICOS === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Facturas de servicio por categoría */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.6 }}
        >
          <Card className="glass border-border/50">
            <CardContent className="p-6">
              <h3 className="font-display text-lg font-semibold mb-1">Facturas de servicio por categoría</h3>
              <p className="text-xs text-muted-foreground/60 mb-4">Monto total en CUP</p>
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
                  >
                    {(stats?.porCategoriaServicio ?? []).map((_: unknown, i: number) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px' }}
                    formatter={(v: number) => [formatCUP(v), 'Monto']}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Resumen financiero radial */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.65 }}
        >
          <Card className="glass border-border/50">
            <CardContent className="p-6">
              <h3 className="font-display text-lg font-semibold mb-1">Ejecución financiera</h3>
              <p className="text-xs text-muted-foreground/60 mb-4">% certificado vs contratado</p>
              <ResponsiveContainer width="100%" height={220}>
                <RadialBarChart
                  innerRadius="40%"
                  outerRadius="90%"
                  data={[{
                    name: 'Certificado',
                    value: stats?.finanzas?.totalContratado > 0
                      ? Math.round((stats.finanzas.totalCertificado / stats.finanzas.totalContratado) * 100)
                      : 0,
                    fill: '#06b6d4',
                  }]}
                  startAngle={90}
                  endAngle={-270}
                >
                  <RadialBar background dataKey="value" cornerRadius={10} />
                  <Legend iconType="circle" layout="vertical" verticalAlign="middle" wrapperStyle={{ fontSize: '12px' }} />
                </RadialBarChart>
              </ResponsiveContainer>
              <div className="text-center -mt-4">
                <p className="font-display text-3xl font-bold text-gradient">
                  {stats?.finanzas?.totalContratado > 0
                    ? Math.round((stats.finanzas.totalCertificado / stats.finanzas.totalContratado) * 100)
                    : 0}%
                </p>
                <p className="text-xs text-muted-foreground/60">Certificado del total contratado</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* === ACCESOS DIRECTOS === */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.7 }}
      >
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

function KPICard({
  icon: Icon,
  label,
  value,
  onClick,
  delay,
}: {
  icon: LucideIcon
  label: string
  value: number
  onClick: () => void
  delay: number
}) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      whileHover={{ y: -3, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="glass rounded-2xl p-4 border-glow text-left"
    >
      <Icon className="h-5 w-5 text-primary mb-2" />
      <p className="font-display text-2xl font-bold">{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 mt-0.5">{label}</p>
    </motion.button>
  )
}

function FinanceCard({
  icon: Icon,
  label,
  value,
  color,
  delay,
}: {
  icon: LucideIcon
  label: string
  value: string
  color: 'primary' | 'accent' | 'green' | 'red' | 'blue'
  delay: number
}) {
  const colors = {
    primary: 'text-primary bg-primary/10',
    accent: 'text-accent bg-accent/10',
    green: 'text-green-500 bg-green-500/10',
    red: 'text-red-500 bg-red-500/10',
    blue: 'text-blue-500 bg-blue-500/10',
  }[color]

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className="glass rounded-2xl p-5 border-glow"
    >
      <div className={`h-10 w-10 rounded-xl ${colors} flex items-center justify-center mb-3`}>
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-semibold">{label}</p>
      <p className="font-display text-xl font-bold mt-1 font-mono">{value}</p>
    </motion.div>
  )
}

function QuickAccess({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon
  label: string
  onClick: () => void
}) {
  return (
    <motion.button
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="glass rounded-xl p-4 flex flex-col items-center gap-2 border-glow"
    >
      <Icon className="h-6 w-6 text-primary" />
      <span className="text-xs font-medium">{label}</span>
    </motion.button>
  )
}
