// ===================================================================
// COMPONENTE: Shell del Dashboard — dock flotante inferior
// ===================================================================
// Concepto revolucionario: sin barra lateral rígida.
// - Header flotante superior con glassmorphism
// - Dock flotante inferior estilo macOS con iconos
// - Contenido a pantalla completa con máximo espacio
// ===================================================================

'use client'

import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Building2, Package, Calculator, Receipt,
  FileText, Camera, CalendarRange, Users, Settings,
  LogOut, Menu, X, ChevronDown, Sun, Moon, Sparkles, FolderOpen, LayoutGrid,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import {
  Sheet, SheetContent, SheetTrigger,
} from '../../../components/ui/sheet'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '../../../components/ui/dropdown-menu'
import { Logo } from '../logo'
import { BASE_RUTAS } from '../../../rutas'
import { useAuthViewModel } from '../../viewmodels/auth.viewmodel'
import { useEjercicios } from '../../viewmodels/ejercicios.viewmodel'
import { useQueryClient } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import type { RolUsuario } from '../../../domain/types'
import { AdminPanel } from '../admin/admin-panel'
import { DashboardHome } from './dashboard-home'
import { ObrasList } from '../obras/obras-list'
import { ConfiguracionPanel } from '../configuracion/configuracion-panel'
import { AlmacenPanel } from '../almacen/almacen-panel'
import { PresupuestosPanel } from '../presupuestos/presupuestos-panel'
import { FacturasServicioPanel } from '../facturas-servicio/facturas-servicio-panel'
import { EjerciciosPanel } from '../ejercicios/ejercicios-panel'
import { ModuloEnConstruccion } from './modulo-en-construccion'
import { InformeObjeto } from '../informes/informe-objeto'
import { InformesPanel } from '../informes/informes-panel'
import { InformeComparativoEjercicios } from '../informes/informe-comparativo'
import { InformeEjercicio } from '../informes/informe-ejercicio'
import { InformeCertificaciones } from '../informes/informe-certificaciones'
import { InformeFactorCalculado } from '../informes/informe-factor-calculado'
import { FotosObrasPanel } from '../fotos-obras/fotos-obras-panel'
import { ExpedientesPanel } from '../expedientes/expedientes-panel'
import { CampanaNotificaciones } from '../notificaciones/campana-notificaciones'
import { ChangelogPanel } from '../changelog/changelog-panel'
import { OnboardingPrimerUso } from '../compartidos/onboarding'
import { ConexionIndicator, OfflineBanner, usePuedeEscribir } from '../conexion/conexion-indicator'
import { useMotionReducido, transicionPagina } from '../compartidos/motion'
import { cn } from '../../../lib/utils'

interface NavItem {
  id: string
  label: string
  icon: LucideIcon
  roles: RolUsuario[]
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Inicio', icon: LayoutDashboard, roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] },
  { id: 'obras', label: 'Obras', icon: Building2, roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] },
  { id: 'expedientes', label: 'Expedientes', icon: FolderOpen, roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] },
  { id: 'almacen', label: 'Almacén', icon: Package, roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] },
  { id: 'presupuestos', label: 'Presupuestos', icon: Calculator, roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] },
  { id: 'facturas-servicios', label: 'Fact. Servicio', icon: Receipt, roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] },
  { id: 'informes', label: 'Informes', icon: FileText, roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] },
  { id: 'fotos-obras', label: 'Fotos', icon: Camera, roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] },
  { id: 'ejercicios', label: 'Ejercicios', icon: CalendarRange, roles: ['DUEÑO', 'ADMINISTRADOR'] },
  { id: 'usuarios', label: 'Usuarios', icon: Users, roles: ['DUEÑO', 'ADMINISTRADOR'] },
  { id: 'configuracion', label: 'Config', icon: Settings, roles: ['DUEÑO', 'ADMINISTRADOR'] },
]

export function DashboardShell() {
  const { sesion, cerrarSesion, seleccionarEjercicio } = useAuthViewModel()
  const { data: ejercicios = [] } = useEjercicios()
  const queryClient = useQueryClient()
  const { theme, setTheme } = useTheme()
  const reducido = useMotionReducido()

  const [vistaActiva, setVistaActiva] = useState('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [obraSeleccionada, setObraSeleccionada] = useState<string | null>(null)
  const [objetoSeleccionado, setObjetoSeleccionado] = useState<string | null>(null)
  const [objetoInforme, setObjetoInforme] = useState<string | null>(null)
  const [vistaComparativa, setVistaComparativa] = useState(false)
  const [vistaCertificaciones, setVistaCertificaciones] = useState(false)
  const [vistaFactorCalculado, setVistaFactorCalculado] = useState(false)
  const [vistaComparativoEjercicios, setVistaComparativoEjercicios] = useState(false)

  // "¿Ya hidratado?" sin setState-en-efecto (regla set-state-in-effect):
  // snapshot del servidor = false, del cliente = true, suscripción noop.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

  // Etiqueta del módulo activo (breadcrumb del header unificado · Sprint 2).
  // 'novedades' no está en el dock: botón del header (Sprint 4).
  const etiquetaVista =
    NAV_ITEMS.find((i) => i.id === vistaActiva)?.label ??
    (vistaActiva === 'novedades' ? 'Novedades' : undefined)

  if (!sesion) return null

  const navItemsFiltrados = NAV_ITEMS.filter((item) => item.roles.includes(sesion.rol))

  const handleCambiarEjercicio = async (id: string, anio: number) => {
    try {
      await seleccionarEjercicio(id, anio)
      queryClient.invalidateQueries({ queryKey: ['obras'], refetchType: 'active' })
      queryClient.invalidateQueries({ queryKey: ['objetos'], refetchType: 'active' })
      toast.success(`Ejercicio ${anio} seleccionado`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al cambiar ejercicio')
    }
  }

  const handleCerrarSesion = async () => {
    await cerrarSesion()
    toast.info('Sesión cerrada')
  }

  const renderContenido = () => {
    // Si hay un objeto seleccionado para informe, mostrar la vista de informe
    if (vistaActiva === 'informes' && objetoInforme) {
      return (
        <InformeObjeto
          objetoId={objetoInforme}
          onVolver={() => {
            setObjetoInforme(null)
            setVistaActiva('informes')
          }}
        />
      )
    }
    // Vista de comparativa de objetos del ejercicio
    if (vistaActiva === 'informes' && vistaComparativa) {
      return (
        <InformeEjercicio
          onVolver={() => setVistaComparativa(false)}
          onVerObjeto={(id) => setObjetoInforme(id)}
        />
      )
    }
    // Vista de estado de certificaciones (tabla pivote + heatmap)
    if (vistaActiva === 'informes' && vistaCertificaciones) {
      return (
        <InformeCertificaciones onVolver={() => setVistaCertificaciones(false)} />
      )
    }
    // Vista de factor calculado (solo Dueño)
    if (vistaActiva === 'informes' && vistaFactorCalculado) {
      return (
        <InformeFactorCalculado onVolver={() => setVistaFactorCalculado(false)} />
      )
    }
    // Vista de comparativo de ejercicios
    if (vistaActiva === 'informes' && vistaComparativoEjercicios) {
      return (
        <InformeComparativoEjercicios
          onVolver={() => setVistaComparativoEjercicios(false)}
        />
      )
    }
    switch (vistaActiva) {
      case 'dashboard': return <DashboardHome onNavegar={setVistaActiva} />
      case 'usuarios': return <AdminPanel />
      case 'obras':
        return (
          <ObrasList
            obraIdSeleccionada={obraSeleccionada}
            onSeleccionarObra={(id) => { setObraSeleccionada(id); setObjetoSeleccionado(null) }}
            objetoIdSeleccionado={objetoSeleccionado}
            onSeleccionarObjeto={setObjetoSeleccionado}
            onVerInformeObjeto={(id) => { setObjetoInforme(id); setVistaActiva('informes') }}
          />
        )
      case 'almacen': return <AlmacenPanel />
      case 'expedientes': return <ExpedientesPanel />
      case 'presupuestos': return <PresupuestosPanel />
      case 'facturas-servicios': return <FacturasServicioPanel />
      case 'informes': return <InformesPanel onSeleccionarObjeto={(id) => setObjetoInforme(id)} onVerComparativa={() => setVistaComparativa(true)} onVerCertificaciones={() => setVistaCertificaciones(true)} onVerFactorCalculado={() => setVistaFactorCalculado(true)} onVerComparativoEjercicios={() => setVistaComparativoEjercicios(true)} />
      case 'fotos-obras': return <FotosObrasPanel />
      case 'ejercicios': return <EjerciciosPanel />
      case 'configuracion': return <ConfiguracionPanel onNavegar={setVistaActiva} />
      // Historial de versiones visible desde el header (Sprint 4:
      // antes solo accesible desde Configuración › Sistema)
      case 'novedades': return <ChangelogPanel onVolver={() => setVistaActiva('dashboard')} />
      default: return null
    }
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Onboarding de primer uso (Sprint 4 · una vez por navegador) */}
      <OnboardingPrimerUso onVerNovedades={() => setVistaActiva('novedades')} />

      {/* === HEADER FLOTANTE SUPERIOR === */}
      <header className="flex-shrink-0 z-40 px-4 pt-4">
        <div className="dock rounded-2xl glass-strong h-14 flex items-center justify-between px-4 sm:px-6">
          {/* Left: mobile menu + logo + ejercicio */}
          <div className="flex items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden h-9 w-9" aria-label="Abrir menú de módulos">
                  <Menu className="h-5 w-5" aria-hidden />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0 glass-strong">
                <div className="flex items-center justify-between p-4 border-b border-border/30">
                  <Logo size={32} />
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setMobileOpen(false)} aria-label="Cerrar menú">
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
                <div className="p-3 flex flex-col gap-1">
                  {navItemsFiltrados.map((item) => {
                    const Icon = item.icon
                    const activo = vistaActiva === item.id
                    return (
                      <button
                        key={item.id}
                        onClick={() => { setVistaActiva(item.id); setObraSeleccionada(null); setObjetoSeleccionado(null); setObjetoInforme(null); setVistaComparativa(false); setVistaCertificaciones(false); setVistaFactorCalculado(false); setMobileOpen(false) }}
                        className={cn(
                          'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                          activo ? 'bg-primary/10 text-primary border-glow' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </button>
                    )
                  })}
                </div>
              </SheetContent>
            </Sheet>

            <Logo size={30} conTexto={false} />

            {/* Breadcrumb: módulo activo, visible desde cualquier pantalla */}
            {etiquetaVista && (
              <span className="hidden md:flex items-center gap-2.5 text-sm font-medium">
                <span className="h-4 w-px bg-border/60" aria-hidden />
                <span className="text-muted-foreground">{etiquetaVista}</span>
              </span>
            )}

            {/* Ejercicio activo — chip prominente (Sprint 2 · Capa 2):
                micro-etiqueta + año + selector en el mismo control */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="group flex items-center gap-2 h-9 px-3 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 hover:border-primary/40 transition-colors"
                  title="Cambiar ejercicio contable"
                >
                  <CalendarRange className="h-4 w-4 text-primary flex-shrink-0" />
                  <span className="flex flex-col items-start leading-none">
                    <span className="text-[9px] uppercase tracking-widest text-muted-foreground font-semibold">
                      Ejercicio
                    </span>
                    <span className="text-sm font-bold num-tabular">
                      {sesion.ejercicioAnio ?? '—'}
                    </span>
                  </span>
                  <ChevronDown className="h-3 w-3 opacity-50 group-hover:opacity-100 group-hover:translate-y-0.5 transition-all" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64 glass-strong">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Cambiar ejercicio</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {ejercicios.map((ej) => (
                  <DropdownMenuItem
                    key={ej.id}
                    onClick={() => handleCambiarEjercicio(ej.id, ej.anio)}
                    disabled={ej.cerrado || ej.id === sesion.ejercicioId}
                    className="flex items-center justify-between"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">{ej.anio}</span>
                      <span className="text-xs text-muted-foreground">{ej.nombre}</span>
                    </div>
                    {ej.id === sesion.ejercicioId && <Badge variant="default" className="text-[10px]">Actual</Badge>}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Right: notifications + connection + theme toggle + user */}
          <div className="flex items-center gap-2">
            {/* Volver al panel de la suite — solo montado en el shell
                (sesión 36): BASE_RUTAS solo es vacía cuando ConstrucHub
                se sirve en su propio despliegue (o el escritorio), donde
                no existe panel de ninguna suite al que volver. */}
            {BASE_RUTAS !== '' && (
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="h-9 w-9"
              >
                <Link
                  href="/panel"
                  aria-label="Volver al panel de la suite"
                  title="Volver al panel de la suite"
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            )}

            {/* Novedades / historial de versiones (Sprint 4: visible
                desde cualquier pantalla, no solo Configuración) */}
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={() => setVistaActiva('novedades')}
              aria-label="Novedades e historial de versiones"
              title="Novedades e historial de versiones"
            >
              <Sparkles className="h-4 w-4" aria-hidden />
            </Button>

            {/* Campana de notificaciones */}
            <CampanaNotificaciones onNavegar={setVistaActiva} />

            {/* Indicador de conexión */}
            <ConexionIndicator />

            {/* Theme toggle */}
            {mounted && (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
              </Button>
            )}

            {/* User */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 hover:bg-muted/50 rounded-xl p-1.5 transition-colors" aria-label="Menú de usuario y cerrar sesión">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center font-bold text-xs text-primary-foreground">
                    {sesion.nombre.charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:flex flex-col items-start leading-tight">
                    <span className="text-sm font-medium">{sesion.nombre}</span>
                    <span className="text-[10px] text-muted-foreground">{sesion.rol}</span>
                  </div>
                  <ChevronDown className="h-3 w-3 opacity-50" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 glass-strong">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium">{sesion.nombre}</p>
                  <p className="text-xs text-muted-foreground">{sesion.rol}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleCerrarSesion} className="text-destructive focus:text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Banner offline (debajo del header cuando no hay conexión) */}
      <OfflineBanner />

      {/* === CONTENIDO PRINCIPAL === */}
      <main className="flex-1 overflow-y-auto px-4 py-4 pb-32">
        <AnimatePresence mode="wait">
          <motion.div
            key={vistaActiva}
            initial={{ opacity: 0, y: reducido ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducido ? 0 : -10 }}
            transition={transicionPagina(reducido)}
            className="p-4 lg:p-6"
          >
            {renderContenido()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* === DOCK FLOTANTE INFERIOR === */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
        <div className="dock rounded-2xl glass-strong px-2 py-2 flex items-center gap-1 max-w-[95vw] overflow-x-auto">
          {navItemsFiltrados.map((item) => {
            const Icon = item.icon
            const activo = vistaActiva === item.id
            return (
              <motion.button
                key={item.id}
                whileHover={{ y: -6, scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => { setVistaActiva(item.id); setObraSeleccionada(null); setObjetoSeleccionado(null); setObjetoInforme(null); setVistaComparativa(false); setVistaCertificaciones(false); setVistaFactorCalculado(false) }}
                className={cn(
                  'relative flex flex-col items-center justify-center h-12 w-12 sm:h-14 sm:w-14 rounded-xl transition-all flex-shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60',
                  activo
                    ? 'bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-lg shadow-primary/30'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
                )}
                title={item.label}
                aria-label={item.label}
                aria-current={activo ? 'page' : undefined}
              >
                <Icon className="h-5 w-5" />
                {/* Tooltip label en hover (desktop) */}
                <span className="hidden lg:block absolute -top-8 opacity-0 hover:opacity-100 transition-opacity text-[10px] font-medium whitespace-nowrap glass-strong px-2 py-1 rounded-lg pointer-events-none">
                  {item.label}
                </span>
                {/* Indicador activo */}
                {activo && (
                  <motion.div
                    layoutId="dock-active"
                    className="absolute -bottom-1.5 h-1 w-6 rounded-full bg-primary"
                    style={{ boxShadow: '0 0 8px var(--primary)' }}
                    transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                  />
                )}
              </motion.button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
