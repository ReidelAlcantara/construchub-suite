// ===================================================================
// COMPONENTE: Módulo Ejercicios Contables
// ===================================================================
// Gestión completa de ejercicios contables (años):
// - Listar todos los ejercicios en cards
// - Crear nuevo ejercicio
// - Activar/cambiar ejercicio de la sesión
// - Cerrar ejercicio (bloquea cambios)
// - Reabrir ejercicio cerrado
// - Eliminar ejercicio (si no tiene datos)
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CalendarRange, Plus, Lock, Unlock, Trash2, Loader2,
  CheckCircle2, Circle, AlertCircle, Save, X,
} from 'lucide-react'
import {
  Card, CardContent,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  useEjercicios, useCrearEjercicio, useActivarEjercicio,
} from '@/presentation/viewmodels/ejercicios.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { GlowBadge, GradientText } from '@/presentation/components/ui-futurista'
import { toast } from 'sonner'
import { db } from '@/lib/db'
import { cn } from '@/lib/utils'

// === API para cerrar/reabrir/eliminar (no existen en viewmodel aún) ===

async function cerrarEjercicio(id: string) {
  const res = await fetch(`/api/ejercicios/${id}/cerrar`, { method: 'POST' })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Error al cerrar')
  return data
}

async function reabrirEjercicio(id: string) {
  const res = await fetch(`/api/ejercicios/${id}/reabrir`, { method: 'POST' })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Error al reabrir')
  return data
}

async function eliminarEjercicio(id: string) {
  const res = await fetch(`/api/ejercicios/${id}`, { method: 'DELETE' })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Error al eliminar')
  return data
}

interface EjercicioItem {
  id: string
  anio: number
  nombre: string
  activo: boolean
  cerrado: boolean
}

export function EjerciciosPanel() {
  const { data: ejercicios = [], isLoading } = useEjercicios()
  const { sesion, seleccionarEjercicio } = useAuthViewModel()
  const crearEjercicio = useCrearEjercicio()
  const activarEjercicio = useActivarEjercicio()

  const [modalCrear, setModalCrear] = useState(false)
  const [ejercicioEliminar, setEjercicioEliminar] = useState<EjercicioItem | null>(null)
  const [procesando, setProcesando] = useState<string | null>(null)

  if (!sesion) return null

  // Ordenar por año descendente
  const ejerciciosOrdenados = [...ejercicios].sort((a, b) => b.anio - a.anio)

  const handleCambiarEjercicio = async (ej: EjercicioItem) => {
    if (ej.cerrado || ej.id === sesion.ejercicioId) return
    try {
      await seleccionarEjercicio(ej.id, ej.anio)
      toast.success(`Ejercicio ${ej.anio} seleccionado`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al cambiar ejercicio')
    }
  }

  const handleCerrar = async (ej: EjercicioItem) => {
    setProcesando(ej.id)
    try {
      await cerrarEjercicio(ej.id)
      toast.success(`Ejercicio ${ej.anio} cerrado`)
      // Forzar refetch
      window.location.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al cerrar')
    } finally {
      setProcesando(null)
    }
  }

  const handleReabrir = async (ej: EjercicioItem) => {
    setProcesando(ej.id)
    try {
      await reabrirEjercicio(ej.id)
      toast.success(`Ejercicio ${ej.anio} reabierto`)
      window.location.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al reabrir')
    } finally {
      setProcesando(null)
    }
  }

  const handleEliminar = async () => {
    if (!ejercicioEliminar) return
    setProcesando(ejercicioEliminar.id)
    try {
      await eliminarEjercicio(ejercicioEliminar.id)
      toast.success(`Ejercicio ${ejercicioEliminar.anio} eliminado`)
      setEjercicioEliminar(null)
      window.location.reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar')
    } finally {
      setProcesando(null)
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Encabezado */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
            <CalendarRange className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Ejercicios <GradientText>Contables</GradientText>
            </h1>
            <p className="text-sm text-muted-foreground">
              {ejercicios.length} ejercicio(s) · Aislamiento de datos por año
            </p>
          </div>
        </div>
        <Button
          onClick={() => setModalCrear(true)}
          className="btn-shimmer bg-gradient-to-r from-primary to-accent text-primary-foreground"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nuevo ejercicio
        </Button>
      </motion.div>

      {/* Info */}
      <div className="glass rounded-2xl p-4 border border-primary/20 flex items-center gap-3">
        <AlertCircle className="h-5 w-5 text-primary flex-shrink-0" />
        <p className="text-xs text-muted-foreground/80">
          <strong className="text-foreground">Ejercicio actual:</strong>{' '}
          <span className="font-mono font-bold text-primary">{sesion.ejercicioAnio ?? '—'}</span>
          {' · '}
          Haga clic en un ejercicio para cambiarlo. Los ejercicios cerrados no permiten
          modificaciones. Se crean automáticamente hasta el año actual + 1.
        </p>
      </div>

      {/* Lista de ejercicios */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : ejerciciosOrdenados.length === 0 ? (
        <Card className="border-dashed border-2 border-border glass">
          <CardContent className="p-12 text-center">
            <CalendarRange className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No hay ejercicios registrados.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {ejerciciosOrdenados.map((ej, idx) => {
              const esActual = ej.id === sesion.ejercicioId
              return (
                <motion.div
                  key={ej.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.3, delay: idx * 0.05 }}
                  whileHover={{ y: -3 }}
                  className={cn(
                    'group relative rounded-2xl glass border-glow p-5 cursor-pointer transition-all',
                    esActual && 'border-primary/40 shadow-lg shadow-primary/10',
                    ej.cerrado && 'opacity-60',
                  )}
                  onClick={() => handleCambiarEjercicio(ej)}
                >
                  {/* Indicador actual */}
                  {esActual && (
                    <div className="absolute top-3 right-3">
                      <GlowBadge variant="success">
                        <CheckCircle2 className="h-3 w-3" />
                        Actual
                      </GlowBadge>
                    </div>
                  )}

                  {/* Año grande */}
                  <div className="mb-4">
                    <p className="font-display text-5xl font-extrabold tracking-tighter text-gradient">
                      {ej.anio}
                    </p>
                    <p className="text-xs text-muted-foreground/70 mt-1">{ej.nombre}</p>
                  </div>

                  {/* Estado */}
                  <div className="flex items-center gap-2 mb-3">
                    {ej.activo && !esActual && (
                      <Badge variant="outline" className="text-[10px] gap-1">
                        <Circle className="h-2 w-2 fill-current" />
                        Activo global
                      </Badge>
                    )}
                    {ej.cerrado && (
                      <GlowBadge variant="danger">
                        <Lock className="h-3 w-3" />
                        Cerrado
                      </GlowBadge>
                    )}
                    {!ej.cerrado && !esActual && (
                      <Badge variant="outline" className="text-[10px]">
                        Disponible
                      </Badge>
                    )}
                  </div>

                  {/* Acciones */}
                  <div
                    className="flex items-center gap-1 pt-3 border-t border-border/30"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {ej.cerrado ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs"
                        disabled={procesando === ej.id}
                        onClick={() => handleReabrir(ej)}
                      >
                        {procesando === ej.id ? (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        ) : (
                          <Unlock className="mr-1 h-3 w-3" />
                        )}
                        Reabrir
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs"
                        disabled={procesando === ej.id || esActual}
                        onClick={() => handleCerrar(ej)}
                      >
                        {procesando === ej.id ? (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        ) : (
                          <Lock className="mr-1 h-3 w-3" />
                        )}
                        Cerrar
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-destructive hover:text-destructive"
                      disabled={procesando === ej.id || esActual}
                      onClick={() => setEjercicioEliminar(ej)}
                    >
                      <Trash2 className="mr-1 h-3 w-3" />
                      Eliminar
                    </Button>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Modal crear ejercicio */}
      <CrearEjercicioDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crearEjercicio.isPending}
        onCrear={async (input) => {
          try {
            await crearEjercicio.mutateAsync(input)
            toast.success(`Ejercicio ${input.anio} creado`)
            setModalCrear(false)
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Error al crear')
          }
        }}
      />

      {/* Confirmar eliminación */}
      <AlertDialog open={!!ejercicioEliminar} onOpenChange={(open) => !open && setEjercicioEliminar(null)}>
        <AlertDialogContent className="glass-strong">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar ejercicio {ejercicioEliminar?.anio}?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente el ejercicio y todos sus datos asociados
              (objetos de obra, vales, certificaciones, etc.). Esta acción es
              <strong>irreversible</strong>. Asegúrese de que el ejercicio no tenga
              datos importantes antes de continuar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleEliminar}
            >
              Eliminar ejercicio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ===================================================================
// Formulario crear ejercicio
// ===================================================================

function CrearEjercicioDialog({
  open, onOpenChange, cargando, onCrear,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  cargando: boolean
  onCrear: (input: { anio: number; nombre?: string }) => Promise<void>
}) {
  const [anio, setAnio] = useState(String(new Date().getFullYear() + 1))
  const [nombre, setNombre] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const anioNum = parseInt(anio, 10)
    if (Number.isNaN(anioNum) || anioNum < 2000 || anioNum > 2100) return
    await onCrear({
      anio: anioNum,
      nombre: nombre.trim() || `Ejercicio ${anioNum}`,
    })
    setAnio(String(new Date().getFullYear() + 1))
    setNombre('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md glass-strong">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarRange className="h-5 w-5 text-primary" />
            Nuevo ejercicio contable
          </DialogTitle>
          <DialogDescription>
            Cree un nuevo ejercicio para aislar datos de un año específico.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="ej-anio">Año *</Label>
            <Input
              id="ej-anio"
              type="number"
              min={2000}
              max={2100}
              value={anio}
              onChange={(e) => setAnio(e.target.value)}
              placeholder="Ej. 2027"
              required
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ej-nombre">Nombre (opcional)</Label>
            <Input
              id="ej-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder={`Ejercicio ${anio || '...'}`}
            />
            <p className="text-xs text-muted-foreground/60">
              Si lo deja vacío, se usará "Ejercicio {anio || '...'}"
            </p>
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
            <X className="mr-2 h-4 w-4" />
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={cargando || !anio}
            className="btn-shimmer bg-gradient-to-r from-primary to-accent text-primary-foreground"
          >
            {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Crear ejercicio
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
