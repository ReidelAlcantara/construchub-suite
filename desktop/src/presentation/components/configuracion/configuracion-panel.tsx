// ===================================================================
// COMPONENTE: Panel de Configuración — rediseñado por secciones
// ===================================================================
// Organizado en 4 secciones con pestañas:
// 1. Listas desplegables (constructores, clientes, personas)
// 2. Facturación (servicios, factor de certificación)
// 3. Obras (registro global: v1.42.0)
// 4. Sistema (acceso rápido a usuarios y ejercicios)
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Pencil, Trash2, HardHat, Users, UserCog, CheckCircle,
  PackageOpen, Hand, Briefcase, Calculator, Settings, Search,
  Loader2, Building2, CalendarRange, GitBranch, ClipboardList,
  BedDouble, Layers, Hotel, Globe2,
  type LucideIcon,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  useConfiguracion,
  useCrearConfiguracion,
  useActualizarConfiguracion,
  useEliminarConfiguracion,
} from '@/presentation/viewmodels/configuracion.viewmodel'
import {
  useObras,
  useCrearObra,
  useActualizarObra,
  useEliminarObra,
} from '@/presentation/viewmodels/obras.viewmodel'
import { ObraFormDialog } from '@/presentation/components/obras/obra-form-dialog'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { toast } from 'sonner'
import type { TipoConfiguracion } from '@/domain/types'
import { ChangelogPanel } from '@/presentation/components/changelog/changelog-panel'
import { cn } from '@/lib/utils'

// === Configuración de tipos por sección ===

interface TipoCfg {
  tipo: TipoConfiguracion
  label: string
  descripcion: string
  icon: LucideIcon
  color: string
}

const SECCIONES: {
  id: 'listas' | 'facturacion' | 'obras' | 'sistema'
  label: string
  icon: LucideIcon
  tipos: TipoCfg[]
}[] = [
  {
    id: 'listas',
    label: 'Listas desplegables',
    icon: HardHat,
    tipos: [
      { tipo: 'CONSTRUCTOR', label: 'Constructores', descripcion: 'Empresas constructoras con NIT', icon: HardHat, color: 'bg-accent/10 text-accent' },
      { tipo: 'CLIENTE', label: 'Clientes', descripcion: 'Clientes de vales y facturas con NIT', icon: Users, color: 'bg-primary/10 text-primary' },
      { tipo: 'ENTIDAD_INVERSIONISTA', label: 'Entidades Inversionistas', descripcion: 'Entidades que invierten en obras (con NIT)', icon: Building2, color: 'bg-cyan-500/10 text-cyan-500' },
      { tipo: 'ENTREGADO_A', label: 'Entregado a', descripcion: 'Quién recibe materiales', icon: PackageOpen, color: 'bg-purple-500/10 text-purple-500' },
      { tipo: 'SOLICITADO_POR', label: 'Solicitado por', descripcion: 'Quién solicita', icon: Hand, color: 'bg-orange-500/10 text-orange-500' },
      { tipo: 'ELABORADO_POR', label: 'Elaborado por', descripcion: 'Quién elabora documentos', icon: UserCog, color: 'bg-blue-500/10 text-blue-500' },
      { tipo: 'APROBADO_POR', label: 'Aprobado por', descripcion: 'Quién aprueba documentos', icon: CheckCircle, color: 'bg-green-500/10 text-green-500' },
      { tipo: 'ACTIVIDAD_EJECUCION', label: 'Actividades de Ejecución', descripcion: 'Tipos de trabajo para áreas (enchape, pintura, piso, etc.) — descripción = unidad', icon: ClipboardList, color: 'bg-indigo-500/10 text-indigo-500' },
    ],
  },
  {
    id: 'facturacion',
    label: 'Facturación',
    icon: Briefcase,
    tipos: [
      { tipo: 'SERVICIO', label: 'Servicios', descripcion: 'Tipos de servicio para facturas', icon: Briefcase, color: 'bg-pink-500/10 text-pink-500' },
      { tipo: 'FACTOR_CERTIFICACION', label: 'Factor de Certificación', descripcion: 'Factor % global aplicado a certificaciones (ej. 2.5 = 2.5%)', icon: Calculator, color: 'bg-violet-500/10 text-violet-500' },
    ],
  },
  {
    id: 'obras',
    label: 'Obras',
    icon: Building2,
    tipos: [],
  },
  {
    id: 'sistema',
    label: 'Sistema',
    icon: Settings,
    tipos: [],
  },
]

const ALL_TIPOS = SECCIONES.flatMap((s) => s.tipos)

export function ConfiguracionPanel({ onNavegar }: { onNavegar?: (vista: string) => void }) {
  const { sesion } = useAuthViewModel()
  const { data: items = [], isLoading } = useConfiguracion()
  const crearItem = useCrearConfiguracion()
  const actualizarItem = useActualizarConfiguracion()
  const eliminarItem = useEliminarConfiguracion()

  const [seccion, setSeccion] = useState<'listas' | 'facturacion' | 'obras' | 'sistema'>('listas')
  const [busqueda, setBusqueda] = useState('')
  const [modalForm, setModalForm] = useState<{ tipo: TipoConfiguracion; item: { id?: string; nombre: string; nit?: string | null; factor?: number | null; descripcion: string } | null } | null>(null)
  const [itemEliminar, setItemEliminar] = useState<{ id: string; nombre: string; tipo: TipoConfiguracion } | null>(null)
  const [mostrarChangelog, setMostrarChangelog] = useState(false)

  if (!sesion) return null

  // Si se solicitó ver el changelog, mostrarlo en vez del panel principal
  if (mostrarChangelog) {
    return <ChangelogPanelVista onVolver={() => setMostrarChangelog(false)} />
  }

  const esAdmin = sesion.rol === 'DUEÑO' || sesion.rol === 'ADMINISTRADOR'

  if (!esAdmin) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <p className="text-muted-foreground">No tiene permisos para acceder a este panel.</p>
        </CardContent>
      </Card>
    )
  }

  const tiposSeccion = SECCIONES.find((s) => s.id === seccion)?.tipos ?? []

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Encabezado */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex items-center gap-3">
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
          <Settings className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Configuración</h1>
          <p className="text-sm text-muted-foreground">Gestione listas, factores y opciones del sistema</p>
        </div>
      </motion.div>

      {/* Pestañas de secciones */}
      <div className="flex gap-2 p-1.5 rounded-2xl glass border border-border/50 w-fit">
        {SECCIONES.map((sec) => {
          const Icon = sec.icon
          const activo = seccion === sec.id
          return (
            <button
              key={sec.id}
              onClick={() => { setSeccion(sec.id); setBusqueda('') }}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                activo ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
              )}
            >
              <Icon className="h-4 w-4" />
              {sec.label}
            </button>
          )
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={seccion} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
          {seccion === 'sistema' ? (
            <SistemaSeccion
              onNavegarUsuarios={() => onNavegar?.('usuarios')}
              onNavegarEjercicios={() => onNavegar?.('ejercicios')}
              onVerChangelog={() => setMostrarChangelog(true)}
            />
          ) : seccion === 'obras' ? (
            <ObrasConfigSeccion />
          ) : (
            <div className="space-y-4">
              {tiposSeccion.map((tipoCfg) => {
                const itemsTipo = items.filter((i) => i.tipo === tipoCfg.tipo)
                const itemsFiltrados = itemsTipo.filter((i) =>
                  i.nombre.toLowerCase().includes(busqueda.toLowerCase()),
                )
                return (
                  <Card key={tipoCfg.tipo} className="glass border-border/50">
                    <div className="p-5">
                      {/* Header del tipo */}
                      <div className="flex items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                          <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center', tipoCfg.color)}>
                            <tipoCfg.icon className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="font-display font-semibold text-base flex items-center gap-2">
                              {tipoCfg.label}
                              <Badge variant="outline" className="text-[10px]">{itemsTipo.length}</Badge>
                            </h3>
                            <p className="text-xs text-muted-foreground">{tipoCfg.descripcion}</p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          className="h-8 bg-gradient-to-r from-primary to-accent text-primary-foreground"
                          onClick={() => setModalForm({ tipo: tipoCfg.tipo, item: { nombre: '', nit: '', factor: null, descripcion: '' } })}
                        >
                          <Plus className="mr-1 h-3.5 w-3.5" />
                          Agregar
                        </Button>
                      </div>

                      {/* Lista de items */}
                      {itemsFiltrados.length === 0 ? (
                        <p className="text-sm text-muted-foreground/60 py-2">No hay items registrados.</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {itemsFiltrados.map((item) => (
                            <div key={item.id} className="group flex items-center justify-between rounded-lg border border-border hover:border-primary/30 px-3 py-2 transition-colors">
                              <div className="min-w-0 flex-1">
                                <p className="font-medium text-sm truncate">{item.nombre}</p>
                                {item.nit && (
                                  <p className="text-[10px] text-muted-foreground/70 font-mono">
                                    NIT: {item.nit}
                                  </p>
                                )}
                                {item.factor != null && (
                                  <p className="text-[10px] text-primary/80 font-mono">
                                    Factor: {item.factor}%
                                  </p>
                                )}
                                {item.descripcion && !item.nit && item.factor == null && (
                                  <p className="text-xs text-muted-foreground/60 truncate">{item.descripcion}</p>
                                )}
                              </div>
                              <div className="flex items-center gap-0.5 flex-shrink-0">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setModalForm({ tipo: tipoCfg.tipo, item: { id: item.id, nombre: item.nombre, nit: item.nit, factor: item.factor, descripcion: item.descripcion ?? '' } })}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setItemEliminar({ id: item.id, nombre: item.nombre, tipo: tipoCfg.tipo })}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Modal crear/editar */}
      {modalForm && (
        <ConfigFormDialog
          key={`config-${modalForm.item?.id ?? 'new'}-${modalForm.tipo}`}
          open
          onOpenChange={(open) => !open && setModalForm(null)}
          tipo={modalForm.tipo}
          itemInicial={modalForm.item}
          esAdmin={esAdmin}
          cargando={crearItem.isPending || actualizarItem.isPending}
          onGuardar={async (input) => {
            try {
              if (modalForm.item?.id) {
                await actualizarItem.mutateAsync({ id: modalForm.item.id, nombre: input.nombre, nit: input.nit, factor: input.factor, descripcion: input.descripcion || null })
                toast.success('Item actualizado')
              } else {
                await crearItem.mutateAsync({ tipo: modalForm.tipo, nombre: input.nombre, nit: input.nit, factor: input.factor, descripcion: input.descripcion })
                toast.success('Item creado')
              }
              setModalForm(null)
            } catch (error) {
              toast.error(error instanceof Error ? error.message : 'Error al guardar')
            }
          }}
        />
      )}

      {/* Confirmar eliminación */}
      <AlertDialog open={!!itemEliminar} onOpenChange={(open) => !open && setItemEliminar(null)}>
        <AlertDialogContent className="glass-strong">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar item?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{itemEliminar?.nombre}</strong> de {ALL_TIPOS.find((t) => t.tipo === itemEliminar?.tipo)?.label ?? ''}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!itemEliminar) return
                try {
                  await eliminarItem.mutateAsync(itemEliminar.id)
                  toast.success('Item eliminado')
                  setItemEliminar(null)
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
    </div>
  )
}

// ===================================================================
// Sección Obras (v1.42.0) — registro global de obras
// ===================================================================
// Las obras son GLOBALES: se registran una sola vez y son visibles
// en TODOS los ejercicios contables (los OBJETOS de obra son los que
// se aíslan por año). Esta sección usa EXACTAMENTE los mismos
// endpoints y registros que el módulo Obras (useObras / POST
// /api/obras / PATCH /api/obras/[id]): lo que se registra aquí
// aparece allí y viceversa — sin incompatibilidades.
// ===================================================================

function ObrasConfigSeccion() {
  const { data: obras = [], isLoading } = useObras()
  const crearObra = useCrearObra()
  const actualizarObra = useActualizarObra()
  const eliminarObra = useEliminarObra()
  const { offline } = usePuedeEscribir()

  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [obraEditar, setObraEditar] = useState<{
    id: string
    nombre: string
    instalacionHotelera: string
    cadenaHotelera: string
    habitacionesTotales: number
  } | null>(null)
  const [obraEliminar, setObraEliminar] = useState<{
    id: string
    nombre: string
    totalObjetos: number
  } | null>(null)

  const obrasFiltradas = obras.filter((o) => {
    const q = busqueda.toLowerCase()
    return (
      o.nombre.toLowerCase().includes(q) ||
      o.instalacionHotelera.toLowerCase().includes(q) ||
      o.cadenaHotelera.toLowerCase().includes(q)
    )
  })

  return (
    <Card className="glass border-border/50">
      <div className="p-5">
        {/* Header de la sección */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Globe2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-base flex items-center gap-2">
                Obras
                <Badge variant="outline" className="text-[10px]">{obras.length}</Badge>
              </h3>
              <p className="text-xs text-muted-foreground">
                Registro global: las obras son válidas para todos los ejercicios
                contables; los objetos de obra son específicos de cada año.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            className="h-8 bg-gradient-to-r from-primary to-accent text-primary-foreground"
            onClick={() => setModalCrear(true)}
            title={offline ? 'Se guardará cuando recuperes conexión' : undefined}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Agregar{offline ? ' (offline)' : ''}
          </Button>
        </div>

        {/* Búsqueda */}
        {obras.length > 0 && (
          <div className="relative max-w-sm mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar obra, instalación, cadena..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="pl-9"
            />
          </div>
        )}

        {/* Lista de obras */}
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : obrasFiltradas.length === 0 ? (
          <p className="text-sm text-muted-foreground/60 py-4 text-center">
            {obras.length === 0
              ? 'No hay obras registradas. Las que registre aquí son las mismas del módulo Obras.'
              : 'Ninguna obra coincide con la búsqueda.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {obrasFiltradas.map((obra) => (
              <div
                key={obra.id}
                className="group rounded-lg border border-border hover:border-primary/30 px-3 py-2.5 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-sm truncate">{obra.nombre}</p>
                      {obra.ejercicioAnio ? (
                        <Badge variant="outline" className="text-[9px] font-mono flex-shrink-0">
                          De {obra.ejercicioAnio}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[9px] flex-shrink-0 text-emerald-500">
                          Global
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground/80 truncate mt-0.5">
                      <Hotel className="inline h-3 w-3 mr-0.5 -mt-0.5" />
                      {obra.instalacionHotelera} · {obra.cadenaHotelera} ·{' '}
                      <BedDouble className="inline h-3 w-3 mr-0.5 -mt-0.5" />
                      {obra.habitacionesTotales} hab.
                      {obra.habitacionesFueraOrden > 0 && (
                        <span className="text-destructive font-medium">
                          {' '}({obra.habitacionesFueraOrden} fuera de orden)
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-muted-foreground/60 mt-0.5 flex items-center gap-2">
                      <span className="flex items-center gap-0.5">
                        <Layers className="h-3 w-3" />
                        {obra.totalObjetosEnEjercicio} objeto(s) en el ejercicio activo
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() =>
                        setObraEditar({
                          id: obra.id,
                          nombre: obra.nombre,
                          instalacionHotelera: obra.instalacionHotelera,
                          cadenaHotelera: obra.cadenaHotelera,
                          habitacionesTotales: obra.habitacionesTotales,
                        })
                      }
                      title="Editar obra"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() =>
                        setObraEliminar({
                          id: obra.id,
                          nombre: obra.nombre,
                          totalObjetos: obra.totalObjetosEnEjercicio,
                        })
                      }
                      title="Eliminar obra"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: crear obra (mismo formulario del módulo Obras) */}
      <ObraFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crearObra.isPending}
        onGuardar={async (input) => {
          // v1.43.0: mismos toasts que el módulo Obras — antes un error
          // del servidor (p. ej. validación) quedaba en silencio total.
          try {
            await crearObra.mutateAsync(input)
            toast.success(`Obra "${input.nombre}" creada correctamente`)
            setModalCrear(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al crear obra',
              { duration: 8000 },
            )
          }
        }}
      />

      {/* Modal: editar obra */}
      {obraEditar && (
        <ObraFormDialog
          open
          onOpenChange={(open) => !open && setObraEditar(null)}
          cargando={actualizarObra.isPending}
          obraInicial={obraEditar}
          onGuardar={async (input) => {
            try {
              await actualizarObra.mutateAsync({ id: obraEditar.id, ...input })
              toast.success('Obra actualizada correctamente')
              setObraEditar(null)
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : 'Error al actualizar obra',
                { duration: 8000 },
              )
            }
          }}
        />
      )}

      {/* Confirmar eliminación (mismo flujo del módulo Obras) */}
      <AlertDialog
        open={!!obraEliminar}
        onOpenChange={(open) => !open && setObraEliminar(null)}
      >
        <AlertDialogContent className="glass-strong">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar la obra?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{obraEliminar?.nombre}</strong>
              {obraEliminar && obraEliminar.totalObjetos > 0 && (
                <>
                  {' '}y sus {obraEliminar.totalObjetos} objeto(s) del ejercicio
                  activo quedará(n) ocultos de las vistas
                </>
              )}
              . Los datos se conservan para auditoría (borrado suave).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!obraEliminar) return
                try {
                  await eliminarObra.mutateAsync(obraEliminar.id)
                  toast.success('Obra eliminada')
                  setObraEliminar(null)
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
    </Card>
  )
}

// ===================================================================
// Sección Sistema
// ===================================================================

function SistemaSeccion({
  onNavegarUsuarios,
  onNavegarEjercicios,
  onVerChangelog,
}: {
  onNavegarUsuarios: () => void
  onNavegarEjercicios: () => void
  onVerChangelog?: () => void
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <Card className="glass border-border/50 border-glow cursor-pointer" onClick={onNavegarUsuarios}>
        <div className="p-6 flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Users className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h3 className="font-display font-semibold">Gestión de Usuarios</h3>
            <p className="text-sm text-muted-foreground">Crear, editar y gestionar usuarios del sistema</p>
          </div>
        </div>
      </Card>
      <Card className="glass border-border/50 border-glow cursor-pointer" onClick={onNavegarEjercicios}>
        <div className="p-6 flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-accent/10 flex items-center justify-center">
            <CalendarRange className="h-6 w-6 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-semibold">Ejercicios Contables</h3>
            <p className="text-sm text-muted-foreground">Gestionar años y aislamiento de datos</p>
          </div>
        </div>
      </Card>
      <Card className="glass border-border/50 border-glow cursor-pointer" onClick={onVerChangelog}>
        <div className="p-6 flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-violet-500/10 flex items-center justify-center">
            <GitBranch className="h-6 w-6 text-violet-500" />
          </div>
          <div>
            <h3 className="font-display font-semibold">Historial de Versiones</h3>
            <p className="text-sm text-muted-foreground">Changelog completo de la aplicación</p>
          </div>
        </div>
      </Card>
    </div>
  )
}

/**
 * Wrapper que renderiza el ChangelogPanel dentro del ConfiguracionPanel.
 * Se usa cuando el usuario hace clic en "Historial de Versiones".
 */
function ChangelogPanelVista({ onVolver }: { onVolver: () => void }) {
  return <ChangelogPanel onVolver={onVolver} />
}

// ===================================================================
// Formulario crear/editar item
// ===================================================================

const TIPO_LABELS: Record<TipoConfiguracion, string> = {
  CONSTRUCTOR: 'Constructores',
  CLIENTE: 'Clientes',
  ENTIDAD_INVERSIONISTA: 'Entidades Inversionistas',
  ELABORADO_POR: 'Elaborado por',
  APROBADO_POR: 'Aprobado por',
  ENTREGADO_A: 'Entregado a',
  SOLICITADO_POR: 'Solicitado por',
  SERVICIO: 'Servicios',
  FACTOR_CERTIFICACION: 'Factor de Certificación',
  ACTIVIDAD_EJECUCION: 'Actividades de Ejecución',
}

function ConfigFormDialog({
  open, onOpenChange, tipo, itemInicial, esAdmin, cargando, onGuardar,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tipo: TipoConfiguracion
  itemInicial?: { id?: string; nombre: string; nit?: string | null; factor?: number | null; descripcion: string } | null
  esAdmin?: boolean
  cargando: boolean
  onGuardar: (input: { nombre: string; nit?: string | null; factor?: number | null; descripcion: string }) => Promise<void>
}) {
  const [nombre, setNombre] = useState(itemInicial?.nombre ?? '')
  const [nit, setNit] = useState(itemInicial?.nit ?? '')
  const [factor, setFactor] = useState(itemInicial?.factor != null ? String(itemInicial.factor) : '')
  const [descripcion, setDescripcion] = useState(itemInicial?.descripcion ?? '')
  const esFactor = tipo === 'FACTOR_CERTIFICACION'
  const esActividad = tipo === 'ACTIVIDAD_EJECUCION'
  // Mostrar NIT solo para tipos que lo necesitan (empresas / personas jurídicas)
  const muestraNit = tipo === 'CONSTRUCTOR' || tipo === 'CLIENTE' || tipo === 'ENTIDAD_INVERSIONISTA'
  // Mostrar factor personalizado solo para CONSTRUCTOR y solo para Dueño/Admin
  const muestraFactorConstructor = tipo === 'CONSTRUCTOR' && (esAdmin ?? false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (nombre.trim().length < (esFactor ? 1 : 2)) return

    // Validar que sea numérico si es factor global
    if (esFactor) {
      const num = parseFloat(nombre)
      if (Number.isNaN(num)) return
    }

    // Validar que tenga unidad si es ACTIVIDAD_EJECUCION
    if (esActividad && descripcion.trim().length < 1) return

    // Validar que sea numérico si es factor de constructor (opcional)
    let factorValue: number | null = null
    if (muestraFactorConstructor && factor.trim() !== '') {
      const num = parseFloat(factor)
      if (Number.isNaN(num)) return
      factorValue = num
    }

    await onGuardar({
      nombre: nombre.trim(),
      nit: muestraNit ? (nit.trim() || null) : null,
      factor: muestraFactorConstructor ? factorValue : undefined,
      descripcion: descripcion.trim(),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md glass-strong">
        <DialogHeader>
          <DialogTitle>
            {itemInicial?.id ? 'Editar' : 'Nuevo'} — {TIPO_LABELS[tipo]}
          </DialogTitle>
          <DialogDescription>
            {esFactor
              ? 'Ingrese el valor numérico del factor (ej. 2.5 = 2.5%). Se aplicará a todas las nuevas certificaciones.'
              : esActividad
                ? 'Defina una actividad de ejecución para las áreas de obra. La descripción se usará como unidad de medida (m², m, und, etc.).'
                : 'Complete los datos del item.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="config-nombre">
              {esFactor ? 'Factor (%)' : esActividad ? 'Nombre de la actividad *' : 'Nombre *'}
            </Label>
            <Input
              id="config-nombre"
              type={esFactor ? 'number' : 'text'}
              step={esFactor ? '0.01' : undefined}
              min={esFactor ? 0 : undefined}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder={
                esFactor
                  ? 'Ej. 2.5'
                  : esActividad
                    ? 'Ej. Enchape de gres cerámico en piso'
                    : 'Ej. Constructora Universal S.A.'
              }
              autoFocus
              required
            />
            {esFactor && (
              <p className="text-xs text-muted-foreground/60">
                Este factor se usará automáticamente en todas las certificaciones nuevas.
              </p>
            )}
            {esActividad && (
              <p className="text-xs text-muted-foreground/60">
                Ejemplos: Enchape de gres cerámico en piso, Pintura vinil en paredes,
                Losa de hormigón, Carpintería metálica, Cielo falso de gypsum, etc.
              </p>
            )}
          </div>

          {/* Campo NIT para constructores y clientes */}
          {muestraNit && !esFactor && (
            <div className="space-y-1.5">
              <Label htmlFor="config-nit">NIT (identificación tributaria)</Label>
              <Input
                id="config-nit"
                type="text"
                value={nit}
                onChange={(e) => setNit(e.target.value)}
                placeholder="Ej. 12345678901"
              />
              <p className="text-xs text-muted-foreground/60">
                Se usará al autocompletar este item en formularios de obras y objetos.
              </p>
            </div>
          )}

          {/* Campo factor personalizado solo para constructores */}
          {muestraFactorConstructor && !esFactor && (
            <div className="space-y-1.5">
              <Label htmlFor="config-factor">Factor personalizado (%) — opcional</Label>
              <Input
                id="config-factor"
                type="number"
                step="0.01"
                min={0}
                value={factor}
                onChange={(e) => setFactor(e.target.value)}
                placeholder="Ej. 3.5 (dejar vacío para usar el factor global)"
              />
              <p className="text-xs text-muted-foreground/60">
                Si se especifica, este constructor usará su propio factor en
                certificaciones en vez del factor global. Dejar vacío para
                usar el global.
              </p>
            </div>
          )}

          {!esFactor && !esActividad && (
            <div className="space-y-1.5">
              <Label htmlFor="config-descripcion">Descripción (opcional)</Label>
              <Textarea
                id="config-descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Información adicional"
                rows={2}
              />
            </div>
          )}

          {/* Campo descripción usado como unidad cuando es ACTIVIDAD_EJECUCION */}
          {esActividad && (
            <div className="space-y-1.5">
              <Label htmlFor="config-unidad">Unidad de medida *</Label>
              <Input
                id="config-unidad"
                type="text"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="m², m³, m, und, kg, etc."
                required
              />
              <p className="text-xs text-muted-foreground/60">
                Unidad con la que se medirá esta actividad al cuantificar
                cantidades en las sub-áreas (m² para áreas, m para longitudes,
                und para piezas, etc.).
              </p>
            </div>
          )}
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>Cancelar</Button>
          <Button
            onClick={handleSubmit}
            disabled={cargando || nombre.trim().length < (esFactor ? 1 : 2)}
            className="bg-gradient-to-r from-primary to-accent text-primary-foreground"
          >
            {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {itemInicial?.id ? 'Guardar cambios' : 'Crear'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
