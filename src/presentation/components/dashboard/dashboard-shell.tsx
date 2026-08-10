// ===================================================================
// COMPONENTE: Shell del Dashboard
// ===================================================================
// Contenedor principal que se muestra tras iniciar sesión. Incluye:
// - Barra superior con logo, ejercicio contable activo y usuario.
// - Navegación lateral con los módulos.
// - Área de contenido principal.
// - Botón de cerrar sesión.
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  Building2,
  Users,
  CalendarRange,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Package,
  FileText,
  Calculator,
  Settings,
  Camera,
  FolderOpen,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Logo } from '@/presentation/components/logo'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { useEjercicios } from '@/presentation/viewmodels/ejercicios.viewmodel'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { RolUsuario } from '@/domain/types'
import { AdminPanel } from '@/presentation/components/admin/admin-panel'
import { DashboardHome } from '@/presentation/components/dashboard/dashboard-home'
import { ObrasList } from '@/presentation/components/obras/obras-list'
import { ConfiguracionPanel } from '@/presentation/components/configuracion/configuracion-panel'
import { ModuloEnConstruccion } from '@/presentation/components/dashboard/modulo-en-construccion'

interface NavItem {
  id: string
  label: string
  icon: typeof LayoutDashboard
  roles: RolUsuario[]
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Inicio',
    icon: LayoutDashboard,
    roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'],
  },
  {
    id: 'obras',
    label: 'Obras',
    icon: Building2,
    roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'],
  },
  {
    id: 'almacen',
    label: 'Almacén',
    icon: Package,
    roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'],
  },
  {
    id: 'presupuestos',
    label: 'Presupuestos',
    icon: Calculator,
    roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'],
  },
  {
    id: 'facturas-servicios',
    label: 'Fact. Servicios',
    icon: FileText,
    roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'],
  },
  {
    id: 'informes',
    label: 'Informes',
    icon: FileText,
    roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'],
  },
  {
    id: 'fotos-obras',
    label: 'Fotos Obras',
    icon: Camera,
    roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'],
  },
  {
    id: 'expedientes',
    label: 'Expedientes',
    icon: FolderOpen,
    roles: ['DUEÑO', 'ADMINISTRADOR', 'USUARIO'],
  },
  {
    id: 'ejercicios',
    label: 'Ejercicios',
    icon: CalendarRange,
    roles: ['DUEÑO', 'ADMINISTRADOR'],
  },
  {
    id: 'usuarios',
    label: 'Usuarios',
    icon: Users,
    roles: ['DUEÑO', 'ADMINISTRADOR'],
  },
  {
    id: 'configuracion',
    label: 'Configuración',
    icon: Settings,
    roles: ['DUEÑO', 'ADMINISTRADOR'],
  },
]

export function DashboardShell() {
  const { sesion, cerrarSesion, seleccionarEjercicio } = useAuthViewModel()
  const { data: ejercicios = [] } = useEjercicios()
  const queryClient = useQueryClient()

  const [vistaActiva, setVistaActiva] = useState('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  // Obra seleccionada en el módulo Obras (para mostrar detalle).
  const [obraSeleccionada, setObraSeleccionada] = useState<string | null>(null)
  // Objeto seleccionado dentro de una obra (para mostrar detalle del objeto).
  const [objetoSeleccionado, setObjetoSeleccionado] = useState<string | null>(null)

  if (!sesion) return null

  const navItemsFiltrados = NAV_ITEMS.filter((item) =>
    item.roles.includes(sesion.rol),
  )

  const handleActivarEjercicio = async (id: string, anio: number) => {
    try {
      // Cambiar el ejercicio de la sesión (lo persiste en la cookie JWT).
      // No altera el estado "activo" global del ejercicio en la BD.
      await seleccionarEjercicio(id, anio)
      // Invalidar queries para recargar datos con el nuevo ejercicio.
      // Esto afecta obras (stats de objetos) y objetos (lista de objetos).
      queryClient.invalidateQueries({ queryKey: ['obras'] })
      queryClient.invalidateQueries({ queryKey: ['objetos'] })
      toast.success(`Ejercicio ${anio} seleccionado`)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Error al cambiar ejercicio',
      )
    }
  }

  const handleCerrarSesion = async () => {
    await cerrarSesion()
    toast.info('Sesión cerrada')
  }

  // Renderizar contenido según la vista activa.
  const renderContenido = () => {
    switch (vistaActiva) {
      case 'dashboard':
        return <DashboardHome onNavegar={setVistaActiva} />
      case 'usuarios':
        return <AdminPanel />
      case 'obras':
        return (
          <ObrasList
            obraIdSeleccionada={obraSeleccionada}
            onSeleccionarObra={(id) => {
              setObraSeleccionada(id)
              setObjetoSeleccionado(null) // reset al cambiar de obra
            }}
            objetoIdSeleccionado={objetoSeleccionado}
            onSeleccionarObjeto={setObjetoSeleccionado}
          />
        )
      case 'almacen':
        return (
          <ModuloEnConstruccion
            titulo="Almacén"
            descripcion="Gestión de vales de salida, ofertas comerciales y facturas comerciales"
            icon={Package}
            submodulos={[
              { titulo: 'Vales de Salida', descripcion: 'Asociados a objetos de obra, con materiales y adjuntos' },
              { titulo: 'Ofertas Comerciales', descripcion: 'Asociadas a vales de salida' },
              { titulo: 'Facturas Comerciales', descripcion: 'Asociadas a ofertas comerciales' },
              { titulo: 'Inventario', descripcion: 'Control de existencias' },
            ]}
          />
        )
      case 'presupuestos':
        return (
          <ModuloEnConstruccion
            titulo="Control de Presupuestos"
            descripcion="Presupuestos de obra y certificaciones asociadas a objetos de obra"
            icon={Calculator}
            submodulos={[
              { titulo: 'Presupuestos de Obra', descripcion: 'Vinculados a objetos de obra, con valores y suplementos' },
              { titulo: 'Certificaciones de Obra', descripcion: 'Facturas de producción que descuentan del pendiente' },
            ]}
          />
        )
      case 'facturas-servicios':
        return (
          <ModuloEnConstruccion
            titulo="Facturas de Servicios"
            descripcion="Facturas de los 7 proveedores de servicios (alimentación, alojamiento, etc.)"
            icon={FileText}
            submodulos={[
              { titulo: 'Alimentación', descripcion: 'Facturas de servicios de alimentación' },
              { titulo: 'Alojamiento', descripcion: 'Facturas de servicios de alojamiento' },
              { titulo: 'TaxiCuba', descripcion: 'Facturas de servicios de transporte' },
              { titulo: 'Transcargo', descripcion: 'Facturas de servicios de carga' },
              { titulo: 'EPROB', descripcion: 'Facturas de servicios EPROB' },
              { titulo: 'Materiales de Construcción', descripcion: 'Facturas de materiales' },
              { titulo: 'Escambray', descripcion: 'Facturas de servicios Escambray' },
            ]}
          />
        )
      case 'informes':
        return (
          <ModuloEnConstruccion
            titulo="Informes"
            descripcion="Informes de obras y revisión de certificaciones"
            icon={FileText}
            submodulos={[
              { titulo: 'Informes de Obras', descripcion: 'Asociados a objetos de obra' },
              { titulo: 'Revisión de Certificaciones', descripcion: 'Verificación de certificaciones' },
            ]}
          />
        )
      case 'fotos-obras':
        return (
          <ModuloEnConstruccion
            titulo="Fotos de Obras"
            descripcion="Galería fotográfica del avance de las obras"
            icon={Camera}
          />
        )
      case 'expedientes':
        return (
          <ModuloEnConstruccion
            titulo="Expedientes de Obra"
            descripcion="Documentación completa de cada obra"
            icon={FolderOpen}
          />
        )
      case 'configuracion':
        return <ConfiguracionPanel />
      case 'ejercicios':
        return (
          <ModuloEnConstruccion
            titulo="Ejercicios Contables"
            descripcion="Gestión de ejercicios contables (selecciónelo desde la barra superior)"
            icon={CalendarRange}
          />
        )
      default:
        return null
    }
  }

  // Renderizar la barra lateral con la navegación.
  const renderSidebar = () => (
    <nav className="flex flex-col gap-1 p-3">
      {navItemsFiltrados.map((item) => {
        const Icon = item.icon
        const activo = vistaActiva === item.id
        return (
          <button
            key={item.id}
            onClick={() => {
              setVistaActiva(item.id)
              setObraSeleccionada(null) // reset al cambiar de módulo
              setObjetoSeleccionado(null) // reset al cambiar de módulo
              setMobileOpen(false)
            }}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activo
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </button>
        )
      })}
    </nav>
  )

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Barra superior: fija en la parte superior */}
      <header className="flex-shrink-0 h-16 border-b border-border bg-background/80 backdrop-blur-md z-40">
        <div className="flex items-center justify-between h-full px-4 sm:px-6">
          <div className="flex items-center gap-3">
            {/* Botón menú móvil */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden h-9 w-9">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <div className="flex items-center justify-between p-4 border-b border-border">
                  <Logo size={32} />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setMobileOpen(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {renderSidebar()}
              </SheetContent>
            </Sheet>

            <Logo size={36} conTexto={false} className="hidden sm:flex" />

            {/* Selector de ejercicio contable */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2 h-9">
                  <CalendarRange className="h-4 w-4 text-primary" />
                  <span className="hidden sm:inline">Ejercicio:</span>
                  <Badge variant="secondary" className="font-mono">
                    {sesion.ejercicioAnio ?? '—'}
                  </Badge>
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Cambiar ejercicio contable
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {ejercicios.length === 0 ? (
                  <div className="px-2 py-4 text-sm text-muted-foreground text-center">
                    No hay ejercicios configurados
                  </div>
                ) : (
                  ejercicios.map((ej) => (
                    <DropdownMenuItem
                      key={ej.id}
                      onClick={() => handleActivarEjercicio(ej.id, ej.anio)}
                      disabled={ej.cerrado || ej.id === sesion.ejercicioId}
                      className="flex items-center justify-between"
                    >
                      <div className="flex flex-col">
                        <span className="font-medium">{ej.anio}</span>
                        <span className="text-xs text-muted-foreground">
                          {ej.nombre}
                        </span>
                      </div>
                      {ej.id === sesion.ejercicioId && (
                        <Badge variant="default" className="text-[10px]">
                          Actual
                        </Badge>
                      )}
                      {ej.cerrado && (
                        <Badge variant="outline" className="text-[10px]">
                          Cerrado
                        </Badge>
                      )}
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Usuario y logout */}
          <div className="flex items-center gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 hover:bg-muted rounded-lg p-1.5 transition-colors">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center font-bold text-sm text-primary">
                    {sesion.nombre.charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:flex flex-col items-start leading-tight">
                    <span className="text-sm font-medium">{sesion.nombre}</span>
                    <span className="text-[10px] text-muted-foreground">
                      {sesion.rol}
                    </span>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Sesión actual
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium">{sesion.nombre}</p>
                  <p className="text-xs text-muted-foreground">{sesion.rol}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleCerrarSesion}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Contenido: sidebar + main
          Ambos contenedores tienen altura limitada (h-[calc(100vh-4rem)])
          y scroll independiente. Así el sidebar no se mueve al hacer scroll
          en el contenido principal, y viceversa. */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar desktop: scroll independiente, fijo bajo el header */}
        <aside className="hidden lg:flex w-60 flex-col border-r border-border bg-card/30 overflow-y-auto">
          {renderSidebar()}
        </aside>

        {/* Contenido principal: scroll independiente del sidebar */}
        <main className="flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={vistaActiva}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="p-6 lg:p-8"
            >
              {renderContenido()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
