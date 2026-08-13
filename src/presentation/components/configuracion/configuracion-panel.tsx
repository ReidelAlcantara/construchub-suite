// ===================================================================
// COMPONENTE: Panel de Configuración
// ===================================================================
// Gestión de las listas desplegables preconfiguradas que se usan en
// toda la aplicación. Organizado por secciones (tipos):
//   - Constructores
//   - Clientes
//   - Elaborado por
//   - Aprobado por
//   - Entregado a
//   - Solicitado por
//   - Servicios
//
// Permite crear, editar y desactivar items en cada sección.
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus,
  Pencil,
  Trash2,
  HardHat,
  Users,
  UserCog,
  CheckCircle,
  PackageOpen,
  Hand,
  Briefcase,
  Calculator,
  Loader2,
  Search,
  Settings,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
  useConfiguracion,
  useCrearConfiguracion,
  useActualizarConfiguracion,
  useEliminarConfiguracion,
} from '@/presentation/viewmodels/configuracion.viewmodel'
import { toast } from 'sonner'
import type { TipoConfiguracion } from '@/domain/types'

// Configuración visual de cada tipo.
const TIPO_CONFIG: Record<
  TipoConfiguracion,
  { label: string; descripcion: string; icon: typeof HardHat; color: string }
> = {
  CONSTRUCTOR: {
    label: 'Constructores',
    descripcion: 'Empresas constructoras para vales, presupuestos y certificaciones',
    icon: HardHat,
    color: 'bg-accent/10 text-accent',
  },
  CLIENTE: {
    label: 'Clientes',
    descripcion: 'Clientes que aparecen en vales, ofertas y facturas',
    icon: Users,
    color: 'bg-primary/10 text-primary',
  },
  ELABORADO_POR: {
    label: 'Elaborado por',
    descripcion: 'Personas que elaboran documentos',
    icon: UserCog,
    color: 'bg-blue-500/10 text-blue-500',
  },
  APROBADO_POR: {
    label: 'Aprobado por',
    descripcion: 'Personas que aprueban documentos',
    icon: CheckCircle,
    color: 'bg-green-500/10 text-green-500',
  },
  ENTREGADO_A: {
    label: 'Entregado a',
    descripcion: 'Personas a quienes se les entrega material',
    icon: PackageOpen,
    color: 'bg-purple-500/10 text-purple-500',
  },
  SOLICITADO_POR: {
    label: 'Solicitado por',
    descripcion: 'Personas que solicitan materiales o servicios',
    icon: Hand,
    color: 'bg-orange-500/10 text-orange-500',
  },
  SERVICIO: {
    label: 'Servicios',
    descripcion: 'Tipos de servicio para facturas de servicios',
    icon: Briefcase,
    color: 'bg-pink-500/10 text-pink-500',
  },
  FACTOR_CERTIFICACION: {
    label: 'Factor de Certificación',
    descripcion: 'Factor porcentual global aplicado a nuevas certificaciones (ej. 2.5 = 2.5%)',
    icon: Calculator,
    color: 'bg-violet-500/10 text-violet-500',
  },
}

const TIPOS = Object.keys(TIPO_CONFIG) as TipoConfiguracion[]

export function ConfiguracionPanel() {
  const { data: items = [], isLoading } = useConfiguracion()
  const crearItem = useCrearConfiguracion()
  const actualizarItem = useActualizarConfiguracion()
  const eliminarItem = useEliminarConfiguracion()

  // Filtro de búsqueda por nombre (dentro de la sección activa).
  const [busqueda, setBusqueda] = useState('')

  // Modal crear/editar.
  const [modalForm, setModalForm] = useState<{
    tipo: TipoConfiguracion
    item: { id?: string; nombre: string; descripcion: string } | null
  } | null>(null)

  // Diálogo eliminar.
  const [itemEliminar, setItemEliminar] = useState<{
    id: string
    nombre: string
    tipo: TipoConfiguracion
  } | null>(null)

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Encabezado */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Settings className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Configuración
            </h1>
            <p className="text-muted-foreground text-sm">
              Gestione las listas desplegables usadas en toda la aplicación
            </p>
          </div>
        </div>
      </motion.div>

      {/* Secciones por tipo */}
      <div className="space-y-6">
        {TIPOS.map((tipo, idx) => {
          const cfg = TIPO_CONFIG[tipo]
          const Icon = cfg.icon
          const itemsTipo = items.filter((i) => i.tipo === tipo)
          const itemsFiltrados = itemsTipo.filter((i) =>
            i.nombre.toLowerCase().includes(busqueda.toLowerCase()),
          )
          const totalActivos = itemsTipo.filter((i) => i.activo).length

          return (
            <motion.div
              key={tipo}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
            >
              <Card>
                <CardHeader>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${cfg.color}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <CardTitle className="text-lg flex items-center gap-2">
                          {cfg.label}
                          <Badge variant="outline" className="text-[10px]">
                            {totalActivos} activo(s)
                          </Badge>
                        </CardTitle>
                        <CardDescription>{cfg.descripcion}</CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative w-full sm:w-48">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          placeholder="Buscar..."
                          value={busqueda}
                          onChange={(e) => setBusqueda(e.target.value)}
                          className="pl-9 h-9 text-sm"
                        />
                      </div>
                      <Button
                        onClick={() =>
                          setModalForm({
                            tipo,
                            item: { nombre: '', descripcion: '' },
                          })
                        }
                        className="h-9"
                      >
                        <Plus className="mr-1 h-4 w-4" />
                        Nuevo
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>
                  ) : itemsFiltrados.length === 0 ? (
                    <div className="text-center py-6">
                      <p className="text-sm text-muted-foreground">
                        {busqueda
                          ? `No se encontraron items con "${busqueda}"`
                          : 'No hay items registrados. Cree el primero.'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {itemsFiltrados.map((item) => (
                        <div
                          key={item.id}
                          className="group flex items-center justify-between rounded-lg border border-border hover:border-primary/40 transition-colors p-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-sm truncate">{item.nombre}</p>
                              {!item.activo && (
                                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                  Inactivo
                                </Badge>
                              )}
                            </div>
                            {item.descripcion && (
                              <p className="text-xs text-muted-foreground truncate mt-0.5">
                                {item.descripcion}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5 flex-shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() =>
                                setModalForm({
                                  tipo,
                                  item: {
                                    id: item.id,
                                    nombre: item.nombre,
                                    descripcion: item.descripcion ?? '',
                                  },
                                })
                              }
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                              onClick={() =>
                                setItemEliminar({
                                  id: item.id,
                                  nombre: item.nombre,
                                  tipo,
                                })
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {/* === Modal crear/editar ===
          Usamos key={`config-${modalForm?.item?.id ?? 'new'}`} para forzar
          el remount del componente interno cuando cambia el item a editar.
          Esto evita el anti-patrón de setState en useEffect. */}
      {modalForm && (
        <ConfigFormDialog
          key={`config-${modalForm.item?.id ?? 'new'}-${modalForm.tipo}`}
          open
          onOpenChange={(open) => !open && setModalForm(null)}
          tipo={modalForm.tipo}
          itemInicial={modalForm.item}
          cargando={crearItem.isPending || actualizarItem.isPending}
          onGuardar={async (input) => {
            try {
              if (modalForm.item?.id) {
                await actualizarItem.mutateAsync({
                  id: modalForm.item.id,
                  nombre: input.nombre,
                  descripcion: input.descripcion || null,
                })
                toast.success('Item actualizado')
              } else {
                await crearItem.mutateAsync({
                  tipo: modalForm.tipo,
                  nombre: input.nombre,
                  descripcion: input.descripcion,
                })
                toast.success('Item creado')
              }
              setModalForm(null)
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : 'Error al guardar item',
              )
            }
          }}
        />
      )}

      {/* === Confirmar eliminación === */}
      <AlertDialog
        open={!!itemEliminar}
        onOpenChange={(open) => !open && setItemEliminar(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar item?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente{' '}
              <strong>{itemEliminar?.nombre}</strong> de la lista de{' '}
              {itemEliminar ? TIPO_CONFIG[itemEliminar.tipo].label : ''}.
              Esta acción no se puede deshacer. Si el item está siendo
              usado en documentos existentes, considere desactivarlo en
              lugar de eliminarlo.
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
                  toast.error(
                    error instanceof Error ? error.message : 'Error al eliminar',
                  )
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
// Subcomponente: Formulario crear/editar item
// ===================================================================

interface ConfigFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tipo?: TipoConfiguracion
  itemInicial?: { id?: string; nombre: string; descripcion: string } | null
  cargando: boolean
  onGuardar: (input: { nombre: string; descripcion: string }) => Promise<void>
}

function ConfigFormDialog({
  open,
  onOpenChange,
  tipo,
  itemInicial,
  cargando,
  onGuardar,
}: ConfigFormDialogProps) {
  // Inicialización directa desde props (sin useEffect).
  // El componente se remonta con `key` cuando cambia el item, así que
  // esta inicialización solo ocurre una vez por apertura del modal.
  const [nombre, setNombre] = useState(itemInicial?.nombre ?? '')
  const [descripcion, setDescripcion] = useState(itemInicial?.descripcion ?? '')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (nombre.trim().length < 2) return
    await onGuardar({
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {itemInicial?.id ? 'Editar item' : 'Nuevo item'}{' '}
            {tipo && `- ${TIPO_CONFIG[tipo].label}`}
          </DialogTitle>
          <DialogDescription>
            Complete los datos del item de configuración.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="config-nombre">Nombre *</Label>
            <Input
              id="config-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Constructora Almacenes Universal S.A."
              autoFocus
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="config-descripcion">Descripción (opcional)</Label>
            <Textarea
              id="config-descripcion"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Información adicional sobre este item"
              rows={3}
            />
          </div>
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={cargando}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={cargando || nombre.trim().length < 2}
          >
            {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {itemInicial?.id ? 'Guardar cambios' : 'Crear item'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
