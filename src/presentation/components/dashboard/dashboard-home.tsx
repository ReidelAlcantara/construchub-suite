// ===================================================================
// COMPONENTE: Dashboard Home
// ===================================================================
// Pantalla de inicio del dashboard. Muestra un resumen rápido del
// estado del sistema y accesos directos a los módulos principales.
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import {
  Building2,
  Wallet,
  CalendarRange,
  Users,
  ArrowRight,
  TrendingUp,
  Activity,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { useUsuarios } from '@/presentation/viewmodels/usuarios.viewmodel'
import { useEjercicios } from '@/presentation/viewmodels/ejercicios.viewmodel'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'

interface DashboardHomeProps {
  onNavegar: (vista: string) => void
}

export function DashboardHome({ onNavegar }: DashboardHomeProps) {
  const { sesion } = useAuthViewModel()
  const { data: usuarios = [] } = useUsuarios()
  const { data: ejercicios = [] } = useEjercicios()
  const { data: obras = [] } = useObras()

  if (!sesion) return null

  const esAdmin = sesion.rol === 'DUEÑO' || sesion.rol === 'ADMINISTRADOR'

  // Saludo según hora del día.
  const hora = new Date().getHours()
  const saludo =
    hora < 12 ? 'Buenos días' : hora < 18 ? 'Buenas tardes' : 'Buenas noches'

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Encabezado de bienvenida */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="font-display text-3xl font-bold tracking-tight mb-1">
          {saludo}, {sesion.nombre.split(' ')[0]} 👋
        </h1>
        <p className="text-muted-foreground">
          {esAdmin
            ? 'Tienes acceso completo a la gestión de la plataforma.'
            : 'Estás viendo tus datos del ejercicio contable activo.'}{' '}
          {sesion.ejercicioAnio && (
            <>Ejercicio activo: <strong>{sesion.ejercicioAnio}</strong>.</>
          )}
        </p>
      </motion.div>

      {/* Tarjetas de resumen rápido */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={CalendarRange}
          label="Ejercicio activo"
          value={sesion.ejercicioAnio?.toString() ?? '—'}
          sublabel={`${ejercicios.length} ejercicio(s) configurado(s)`}
          color="primary"
        />
        {esAdmin && (
          <StatCard
            icon={Users}
            label="Usuarios activos"
            value={usuarios.length.toString()}
            sublabel="Usuarios con acceso al sistema"
            color="accent"
          />
        )}
        <StatCard
          icon={Building2}
          label="Obras registradas"
          value={obras.length.toString()}
          sublabel={`${obras.reduce((s, o) => s + o.totalObjetosEnEjercicio, 0)} objetos en ${sesion.ejercicioAnio ?? '—'}`}
          color="primary"
        />
        <StatCard
          icon={Wallet}
          label="Movimientos"
          value="—"
          sublabel="Módulo en desarrollo"
          color="accent"
        />
      </div>

      {/* Accesos directos a módulos */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-semibold">
            Módulos disponibles
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <ModuloCard
            icon={Users}
            titulo="Gestión de Usuarios"
            descripcion="Crea, edita y desactiva usuarios. Asigna roles y PINs."
            onClick={() => esAdmin && onNavegar('usuarios')}
            disabled={!esAdmin}
            disponible={esAdmin}
          />
          <ModuloCard
            icon={Building2}
            titulo="Gestión de Obras"
            descripcion="Registra obras del sector turístico con sus objetos y estadísticas."
            onClick={() => onNavegar('obras')}
            disponible={true}
          />
          <ModuloCard
            icon={Wallet}
            titulo="Movimientos Financieros"
            descripcion="Registra ingresos, gastos y asignaciones por obra."
            onClick={() => onNavegar('movimientos')}
            disponible={false}
          />
          <ModuloCard
            icon={CalendarRange}
            titulo="Ejercicios Contables"
            descripcion="Crea y activa ejercicios para aislar datos por año."
            onClick={() => esAdmin && onNavegar('ejercicios')}
            disabled={!esAdmin}
            disponible={esAdmin}
          />
        </div>
      </div>

      {/* Información del sistema */}
      <Card className="bg-card/50">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            Estado del sistema
          </CardTitle>
          <CardDescription>
            Información técnica de la sesión actual
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground mb-1">Usuario</p>
              <p className="font-medium">{sesion.nombre}</p>
            </div>
            <div>
              <p className="text-muted-foreground mb-1">Rol</p>
              <p className="font-medium">{sesion.rol}</p>
            </div>
            <div>
              <p className="text-muted-foreground mb-1">Ejercicio contable</p>
              <p className="font-medium">
                {sesion.ejercicioAnio
                  ? `${sesion.ejercicioAnio} (ID: ${sesion.ejercicioId?.slice(-8) ?? '—'})`
                  : 'Sin ejercicio activo'}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground mb-1">Versión</p>
              <p className="font-medium">ConstrucHub v0.1.0</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// -------------------------------------------------------------------
// Subcomponente: Tarjeta de estadística.
// -------------------------------------------------------------------
function StatCard({
  icon: Icon,
  label,
  value,
  sublabel,
  color,
}: {
  icon: typeof TrendingUp
  label: string
  value: string
  sublabel: string
  color: 'primary' | 'accent'
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="bg-card/50 backdrop-blur-sm">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">
              {label}
            </p>
            <div
              className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                color === 'primary' ? 'bg-primary/10' : 'bg-accent/10'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${
                  color === 'primary' ? 'text-primary' : 'text-accent'
                }`}
              />
            </div>
          </div>
          <p className="font-display text-3xl font-bold">{value}</p>
          <p className="text-xs text-muted-foreground mt-1">{sublabel}</p>
        </CardContent>
      </Card>
    </motion.div>
  )
}

// -------------------------------------------------------------------
// Subcomponente: Tarjeta de módulo con CTA.
// -------------------------------------------------------------------
function ModuloCard({
  icon: Icon,
  titulo,
  descripcion,
  onClick,
  disabled,
  disponible,
}: {
  icon: typeof Users
  titulo: string
  descripcion: string
  onClick: () => void
  disabled?: boolean
  disponible: boolean
}) {
  return (
    <Card
      className={`group bg-card/50 backdrop-blur-sm transition-all ${
        disponible ? 'hover:border-primary/50 cursor-pointer' : 'opacity-60'
      }`}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          {!disponible && (
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
              Próximamente
            </span>
          )}
        </div>
        <h3 className="font-display text-base font-semibold mb-1">{titulo}</h3>
        <p className="text-xs text-muted-foreground leading-relaxed mb-4">
          {descripcion}
        </p>
        {disponible && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-between group-hover:bg-primary/10"
            onClick={onClick}
            disabled={disabled}
          >
            Abrir módulo
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
