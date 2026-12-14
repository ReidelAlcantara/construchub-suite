// ===================================================================
// COMPONENTE: Panel Administrativo de Usuarios
// ===================================================================
// Permite al Dueño y Administrador:
// - Ver la lista de usuarios.
// - Crear nuevos usuarios (con nombre, PIN y rol).
// - Editar usuarios existentes (cambiar nombre, PIN, rol, estado).
// - Eliminar usuarios (solo Dueño).
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Plus,
  Pencil,
  Trash2,
  Shield,
  UserCog,
  User,
  Search,
  Loader2,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Badge } from '../../../components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../components/ui/alert-dialog'
import {
  useUsuarios,
  useCrearUsuario,
  useActualizarUsuario,
  useEliminarUsuario,
} from '../../viewmodels/usuarios.viewmodel'
import { useAuthViewModel } from '../../viewmodels/auth.viewmodel'
import { toast } from 'sonner'
import type { RolUsuario } from '../../../domain/types'

// Configuración visual de cada rol.
const ROL_CONFIG: Record<
  RolUsuario,
  { label: string; icon: typeof Shield; color: string }
> = {
  DUEÑO: { label: 'Dueño', icon: Shield, color: 'bg-primary/10 text-primary' },
  ADMINISTRADOR: {
    label: 'Administrador',
    icon: UserCog,
    color: 'bg-accent/10 text-accent',
  },
  USUARIO: {
    label: 'Usuario',
    icon: User,
    color: 'bg-muted text-muted-foreground',
  },
}

export function AdminPanel() {
  const { sesion } = useAuthViewModel()
  const { data: usuarios = [], isLoading } = useUsuarios()
  const crearUsuario = useCrearUsuario()
  const actualizarUsuario = useActualizarUsuario()
  const eliminarUsuario = useEliminarUsuario()

  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [usuarioEditar, setUsuarioEditar] = useState<{
    id: string
    nombre: string
    rol: RolUsuario
  } | null>(null)
  const [usuarioEliminar, setUsuarioEliminar] = useState<{
    id: string
    nombre: string
  } | null>(null)

  if (!sesion) return null

  const esDueño = sesion.rol === 'DUEÑO'
  const esAdmin = sesion.rol === 'DUEÑO' || sesion.rol === 'ADMINISTRADOR'

  if (!esAdmin) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <p className="text-muted-foreground">
            No tiene permisos para acceder a este panel.
          </p>
        </CardContent>
      </Card>
    )
  }

  // Filtrado por búsqueda.
  const usuariosFiltrados = usuarios.filter((u) =>
    u.nombre.toLowerCase().includes(busqueda.toLowerCase()),
  )

  // Contar usuarios por rol para mostrar en encabezado.
  const totalPorRol = usuarios.reduce(
    (acc, u) => {
      acc[u.rol] = (acc[u.rol] ?? 0) + 1
      return acc
    },
    {} as Record<RolUsuario, number>,
  )

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Encabezado */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight mb-1">
            Gestión de Usuarios
          </h1>
          <p className="text-muted-foreground">
            Administre los usuarios con acceso a la plataforma.
          </p>
        </div>
        <Button onClick={() => setModalCrear(true)} className="h-11">
          <Plus className="mr-2 h-4 w-4" />
          Nuevo usuario
        </Button>
      </motion.div>

      {/* Resumen por rol */}
      <div className="grid grid-cols-3 gap-4">
        {(['DUEÑO', 'ADMINISTRADOR', 'USUARIO'] as RolUsuario[]).map((rol) => {
          const cfg = ROL_CONFIG[rol]
          const Icon = cfg.icon
          return (
            <Card key={rol} className="bg-card/50">
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${cfg.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-2xl font-bold">
                    {totalPorRol[rol] ?? 0}
                  </p>
                  <p className="text-xs text-muted-foreground">{cfg.label}</p>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Lista de usuarios */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>Usuarios del sistema</CardTitle>
              <CardDescription>
                {usuarios.length} usuario(s) registrado(s)
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : usuariosFiltrados.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm text-muted-foreground">
                {busqueda
                  ? `No se encontraron usuarios con "${busqueda}"`
                  : 'No hay usuarios registrados'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {usuariosFiltrados.map((usuario) => {
                const cfg = ROL_CONFIG[usuario.rol]
                const Icon = cfg.icon
                return (
                  <div
                    key={usuario.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center font-bold text-primary flex-shrink-0">
                        {usuario.nombre.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate">{usuario.nombre}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge
                            variant="secondary"
                            className={`text-[10px] gap-1 ${cfg.color}`}
                          >
                            <Icon className="h-3 w-3" />
                            {cfg.label}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          setUsuarioEditar({
                            id: usuario.id,
                            nombre: usuario.nombre,
                            rol: usuario.rol,
                          })
                        }
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {esDueño && usuario.rol !== 'DUEÑO' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          onClick={() =>
                            setUsuarioEliminar({
                              id: usuario.id,
                              nombre: usuario.nombre,
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal: Crear usuario */}
      <CrearUsuarioDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        onCrear={async (input) => {
          try {
            await crearUsuario.mutateAsync(input)
            toast.success(`Usuario "${input.nombre}" creado correctamente`)
            setModalCrear(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al crear usuario',
            )
          }
        }}
        cargando={crearUsuario.isPending}
        esDueño={esDueño}
      />

      {/* Modal: Editar usuario */}
      {usuarioEditar && (
        <EditarUsuarioDialog
          usuario={usuarioEditar}
          esPropioUsuario={sesion?.usuarioId === usuarioEditar.id}
          onOpenChange={(open) => !open && setUsuarioEditar(null)}
          onActualizar={async (input) => {
            try {
              await actualizarUsuario.mutateAsync({
                id: usuarioEditar.id,
                ...input,
              })
              toast.success('Usuario actualizado correctamente')
              setUsuarioEditar(null)
            } catch (error) {
              toast.error(
                error instanceof Error
                  ? error.message
                  : 'Error al actualizar usuario',
              )
            }
          }}
          cargando={actualizarUsuario.isPending}
          esDueño={esDueño}
        />
      )}

      {/* Diálogo: Confirmar eliminación */}
      <AlertDialog
        open={!!usuarioEliminar}
        onOpenChange={(open) => !open && setUsuarioEliminar(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar usuario?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente el
              usuario <strong>{usuarioEliminar?.nombre}</strong> y todos sus
              datos asociados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!usuarioEliminar) return
                try {
                  await eliminarUsuario.mutateAsync(usuarioEliminar.id)
                  toast.success('Usuario eliminado')
                  setUsuarioEliminar(null)
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : 'Error al eliminar usuario',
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

// -------------------------------------------------------------------
// Diálogo: Crear usuario
// -------------------------------------------------------------------
function CrearUsuarioDialog({
  open,
  onOpenChange,
  onCrear,
  cargando,
  esDueño,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCrear: (input: { nombre: string; pin: string; rol: RolUsuario }) => void
  cargando: boolean
  esDueño: boolean
}) {
  const [nombre, setNombre] = useState('')
  const [pin, setPin] = useState('')
  const [rol, setRol] = useState<RolUsuario>('USUARIO')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (nombre.trim().length < 3 || !/^\d{4,8}$/.test(pin)) return
    onCrear({ nombre: nombre.trim(), pin, rol })
    // Limpiar formulario
    setNombre('')
    setPin('')
    setRol('USUARIO')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Crear nuevo usuario</DialogTitle>
          <DialogDescription>
            El usuario aparecerá en la lista de acceso de la pantalla principal.
            El PIN debe tener entre 4 y 8 dígitos numéricos.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="nombre">Nombre completo</Label>
            <Input
              id="nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Juan Pérez"
              autoFocus
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pin">PIN (4 a 8 dígitos)</Label>
            <Input
              id="pin"
              value={pin}
              onChange={(e) =>
                setPin(e.target.value.replace(/\D/g, '').slice(0, 8))
              }
              placeholder="Ej. 1234"
              inputMode="numeric"
              pattern="\d{4,8}"
              required
            />
            <p className="text-xs text-muted-foreground">
              El PIN se almacenará hasheado con bcrypt. Proporciónelo al usuario
              de forma segura.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="rol">Rol</Label>
            <Select
              value={rol}
              onValueChange={(v) => setRol(v as RolUsuario)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USUARIO">
                  <span className="flex items-center gap-2">
                    <User className="h-4 w-4" /> Usuario
                  </span>
                </SelectItem>
                {esDueño && (
                  <>
                    <SelectItem value="ADMINISTRADOR">
                      <span className="flex items-center gap-2">
                        <UserCog className="h-4 w-4" /> Administrador
                      </span>
                    </SelectItem>
                    <SelectItem value="DUEÑO">
                      <span className="flex items-center gap-2">
                        <Shield className="h-4 w-4" /> Dueño
                      </span>
                    </SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
        </form>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={cargando}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              cargando ||
              nombre.trim().length < 3 ||
              !/^\d{4,8}$/.test(pin)
            }
          >
            {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Crear usuario
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// -------------------------------------------------------------------
// Diálogo: Editar usuario
// -------------------------------------------------------------------
function EditarUsuarioDialog({
  usuario,
  esPropioUsuario,
  onOpenChange,
  onActualizar,
  cargando,
  esDueño,
}: {
  usuario: { id: string; nombre: string; rol: RolUsuario }
  esPropioUsuario: boolean
  onOpenChange: (open: boolean) => void
  onActualizar: (input: {
    nombre?: string
    pin?: string
    pinActual?: string
    rol?: RolUsuario
  }) => void
  cargando: boolean
  esDueño: boolean
}) {
  const [nombre, setNombre] = useState(usuario.nombre)
  const [pin, setPin] = useState('')
  const [pinActual, setPinActual] = useState('')
  const [rol, setRol] = useState<RolUsuario>(usuario.rol)

  const handleSubmit = () => {
    const input: {
      nombre?: string
      pin?: string
      pinActual?: string
      rol?: RolUsuario
    } = {}
    if (nombre.trim() !== usuario.nombre && nombre.trim().length >= 3) {
      input.nombre = nombre.trim()
    }
    if (pin && /^\d{4,8}$/.test(pin)) {
      input.pin = pin
      // Cambio de PIN propio: el servidor exige confirmar el PIN vigente.
      if (esPropioUsuario) {
        if (!pinActual) {
          toast.error('Confirme su PIN actual para poder cambiarlo')
          return
        }
        input.pinActual = pinActual
      }
    }
    if (rol !== usuario.rol) {
      input.rol = rol
    }
    onActualizar(input)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar usuario</DialogTitle>
          <DialogDescription>
            Modifique los campos que desea actualizar. Deje el PIN en blanco
            para mantenerlo sin cambios.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="edit-nombre">Nombre</Label>
            <Input
              id="edit-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-pin">Nuevo PIN (opcional)</Label>
            <Input
              id="edit-pin"
              value={pin}
              onChange={(e) =>
                setPin(e.target.value.replace(/\D/g, '').slice(0, 8))
              }
              placeholder="Dejar en blanco para mantener"
              inputMode="numeric"
            />
          </div>
          {esPropioUsuario && pin.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="edit-pin-actual">PIN actual (confirmación)</Label>
              <Input
                id="edit-pin-actual"
                value={pinActual}
                onChange={(e) =>
                  setPinActual(e.target.value.replace(/\D/g, '').slice(0, 8))
                }
                placeholder="Confirme su PIN vigente"
                inputMode="numeric"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="edit-rol">Rol</Label>
            <Select
              value={rol}
              onValueChange={(v) => setRol(v as RolUsuario)}
              disabled={usuario.rol === 'DUEÑO'}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USUARIO">
                  <span className="flex items-center gap-2">
                    <User className="h-4 w-4" /> Usuario
                  </span>
                </SelectItem>
                {esDueño && (
                  <>
                    <SelectItem value="ADMINISTRADOR">
                      <span className="flex items-center gap-2">
                        <UserCog className="h-4 w-4" /> Administrador
                      </span>
                    </SelectItem>
                    <SelectItem value="DUEÑO">
                      <span className="flex items-center gap-2">
                        <Shield className="h-4 w-4" /> Dueño
                      </span>
                    </SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
            {usuario.rol === 'DUEÑO' && (
              <p className="text-xs text-muted-foreground">
                El rol del Dueño no puede modificarse.
              </p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={cargando}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              cargando ||
              (nombre.trim() === usuario.nombre &&
                !pin &&
                rol === usuario.rol)
            }
          >
            {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
