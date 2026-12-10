// ===================================================================
// COMPONENTE: Vista de Gestión de Obras
// ===================================================================
// Muestra la lista de obras del sistema. Permite:
// - Crear nueva obra (botón "Nueva obra")
// - Editar una obra existente (icono lápiz)
// - Eliminar una obra (icono papelera, solo dueño/admin)
// - Ver detalle de una obra (clic en la tarjeta) → abre vista de objetos
//
// IMPORTANTE: Las obras son globales (válidas para todos los años).
// El contador de objetos SÍ cambia según el ejercicio activo.
// ===================================================================

'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Loader2,
  Building2,
  Hotel,
  BedDouble,
  Layers,
  Lock,
  Download,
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
import { Badge } from '@/components/ui/badge'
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
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import {
  useObras,
  useCrearObra,
  useActualizarObra,
  useEliminarObra,
  useRestaurarObra,
} from '@/presentation/viewmodels/obras.viewmodel'
import { ObraFormDialog } from './obra-form-dialog'
import { ObraDetalle } from './obra-detalle'
import { ObjetoDetalle } from './objeto-detalle'
import { toast } from 'sonner'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import {
  formatTiempoRelativo,
  formatFechaHoraLocal,
} from '@/lib/format'
import { History } from 'lucide-react'

interface ObrasListProps {
  /** Si se pasa, muestra el detalle de la obra seleccionada en vez de la lista. */
  obraIdSeleccionada: string | null
  onSeleccionarObra: (id: string | null) => void
  /** Si se pasa junto con obraIdSeleccionada, muestra el detalle del objeto. */
  objetoIdSeleccionado: string | null
  onSeleccionarObjeto: (id: string | null) => void
  /** Ver informe completo del objeto. */
  onVerInformeObjeto?: (objetoId: string) => void
}

export function ObrasList({
  obraIdSeleccionada,
  onSeleccionarObra,
  objetoIdSeleccionado,
  onSeleccionarObjeto,
  onVerInformeObjeto,
}: ObrasListProps) {
  const { sesion } = useAuthViewModel()
  const { data: obras = [], isLoading } = useObras()
  const crearObra = useCrearObra()
  const actualizarObra = useActualizarObra()
  const eliminarObra = useEliminarObra()
  const restaurarObra = useRestaurarObra()
  const { puede: puedeEscribir, offline } = usePuedeEscribir()

  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [obraBloqueada, setObraBloqueada] = useState<{ nombre: string; bloqueadoPor: string } | null>(null)

  // Función para abrir una obra (sin bloquear — el bloqueo se hace al editar)
  const abrirObra = (obraId: string) => {
    // v1.39.0 — columna "Última edición": estampa al usuario que ABRE
    // la obra (fire-and-forget, jamás bloquea la navegación).
    fetch(`/api/obras/${obraId}/apertura`, { method: 'POST' }).catch(() => {})
    onSeleccionarObra(obraId)
  }

  // Función para intentar adquirir bloqueo antes de editar
  const intentarBloquearParaEditar = async (obraId: string, obraNombre: string): Promise<boolean> => {
    try {
      const res = await fetch(`/api/obras/${obraId}/bloqueo`, { method: 'POST' })
      if (res.status === 409) {
        const data = await res.json()
        setObraBloqueada({ nombre: obraNombre, bloqueadoPor: data.bloqueadoPor ?? 'otro usuario' })
        return false
      }
      return res.ok
    } catch {
      return true // Si hay error de red, permitir (mejor UX)
    }
  }

  // === Heartbeat: mantener el bloqueo activo mientras se edita la obra ===
  // Envía POST cada 30s para refrescar la expiración (TTL backend = 2 min).
  // Si el usuario cierra la pestaña sin liberar, el bloqueo expira en ~2 min.
  const heartbeatRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (!obraIdSeleccionada) return

    // Enviar heartbeat cada 30s
    const sendHeartbeat = async () => {
      try {
        await fetch(`/api/obras/${obraIdSeleccionada}/bloqueo`, { method: 'POST' })
      } catch {
        // Silencioso
      }
    }

    // Enviar inmediatamente y luego cada 30s
    sendHeartbeat()
    heartbeatRef.current = setInterval(sendHeartbeat, 30 * 1000)

    // Liberar el bloqueo al cerrar la pestaña o navegar away
    const handleBeforeUnload = () => {
      // fetch con keepalive funciona aunque la pestaña se cierre
      fetch(`/api/obras/${obraIdSeleccionada}/bloqueo`, {
        method: 'DELETE',
        keepalive: true,
      }).catch(() => {})
    }
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [obraIdSeleccionada])
  // === v1.39.0 — "Última edición" ===
  // Al navegar al detalle de un objeto de obra, estampa al usuario que
  // lo ABRE (la obra madre también queda estampada por el backend).
  useEffect(() => {
    if (obraIdSeleccionada && objetoIdSeleccionado) {
      fetch(`/api/objetos/${objetoIdSeleccionado}/apertura`, { method: 'POST' }).catch(
        () => {},
      )
    }
  }, [obraIdSeleccionada, objetoIdSeleccionado])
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
  } | null>(null)

  if (!sesion) return null

  // Si hay objeto seleccionado (dentro de una obra), mostrar su detalle.
  if (obraIdSeleccionada && objetoIdSeleccionado) {
    return (
      <ObjetoDetalle
        obraId={obraIdSeleccionada}
        objetoId={objetoIdSeleccionado}
        onVolver={() => onSeleccionarObjeto(null)}
        onEliminado={() => onSeleccionarObjeto(null)}
        onVerInforme={onVerInformeObjeto ? () => onVerInformeObjeto(objetoIdSeleccionado) : undefined}
      />
    )
  }

  // Si hay obra seleccionada, mostrar el detalle.
  if (obraIdSeleccionada) {
    return (
      <ObraDetalle
        obraId={obraIdSeleccionada}
        onVolver={() => {
          // Liberar el bloqueo al salir de la obra
          fetch(`/api/obras/${obraIdSeleccionada}/bloqueo`, { method: 'DELETE' })
          onSeleccionarObra(null)
        }}
        onSeleccionarObjeto={(objetoId) => onSeleccionarObjeto(objetoId)}
        onIntentarEditar={async (obraNombre) => {
          return intentarBloquearParaEditar(obraIdSeleccionada, obraNombre)
        }}
      />
    )
  }

  const esAdmin = sesion.rol === 'DUEÑO' || sesion.rol === 'ADMINISTRADOR'

  // Filtrado por búsqueda.
  const obrasFiltradas = obras.filter((obra) => {
    const q = busqueda.toLowerCase()
    return (
      obra.nombre.toLowerCase().includes(q) ||
      obra.instalacionHotelera.toLowerCase().includes(q) ||
      obra.cadenaHotelera.toLowerCase().includes(q)
    )
  })

  // Estadísticas de resumen.
  const totalHabitaciones = obras.reduce(
    (sum, o) => sum + o.habitacionesTotales,
    0,
  )
  const totalObjetos = obras.reduce(
    (sum, o) => sum + o.totalObjetosEnEjercicio,
    0,
  )

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Encabezado */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight mb-1">
            Gestión de Obras
          </h1>
          <p className="text-muted-foreground">
            {obras.length === 0
              ? 'Cree su primera obra para comenzar.'
              : `${obras.length} obra(s) global(es) · Objetos del ejercicio: ${sesion.ejercicioAnio}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {obras.length > 0 && (
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                import('@/lib/export-excel').then(({ exportarExcelSimple }) => {
                  // v1.39.0 — "Última edición": nombre + tiempo relativo en
                  // una sola celda de texto (mismo fallback que la tarjeta).
                  const filas = obras.map((o) => ({
                    ...o,
                    ultimaEdicionTexto: `${o.nombreUltimaEdicion ?? o.nombreResponsable} · ${formatTiempoRelativo(
                      o.ultimaEdicionEn ?? o.updatedAt,
                    )}`,
                  }))
                  exportarExcelSimple(
                    `obras-globales-${sesion.ejercicioAnio}`,
                    'Obras',
                    filas,
                    [
                      { header: 'Nombre', key: 'nombre', width: 35 },
                      { header: 'Instalación', key: 'instalacionHotelera', width: 25 },
                      { header: 'Cadena', key: 'cadenaHotelera', width: 20 },
                      { header: 'Habitaciones', key: 'habitacionesTotales', format: 'number' },
                      { header: 'Última edición', key: 'ultimaEdicionTexto', width: 30 },
                      { header: 'Objetos en ejercicio', key: 'totalObjetosEnEjercicio', format: 'number' },
                    ],
                  )
                  toast.success('Excel exportado')
                })
              }}
              title="Exportar listado a Excel"
            >
              <Download className="mr-2 h-4 w-4" />
              Excel
            </Button>
          )}
          <Button
            onClick={() => setModalCrear(true)}
            className="h-11"
            title={offline ? 'Se guardará cuando recuperes conexión' : undefined}
          >
            <Plus className="mr-2 h-4 w-4" />
            Nueva obra{offline ? ' (offline)' : ''}
          </Button>
        </div>
      </motion.div>

      {/* Tarjetas de estadísticas */}
      {obras.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Building2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-display text-2xl font-bold">{obras.length}</p>
                <p className="text-xs text-muted-foreground">Obras totales</p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <BedDouble className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="font-display text-2xl font-bold">
                  {totalHabitaciones.toLocaleString('es-CU')}
                </p>
                <p className="text-xs text-muted-foreground">Habitaciones totales</p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-card/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Layers className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-display text-2xl font-bold">{totalObjetos}</p>
                <p className="text-xs text-muted-foreground">
                  Objetos en {sesion.ejercicioAnio}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Búsqueda + lista */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>Obras del sistema</CardTitle>
              <CardDescription>
                Las obras son globales · El contador de objetos depende del ejercicio activo
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar obra, hotel o cadena..."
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
          ) : obrasFiltradas.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {busqueda
                  ? `No se encontraron obras con "${busqueda}"`
                  : 'No hay obras registradas. Cree la primera con el botón "Nueva obra".'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {obrasFiltradas.map((obra) => (
                <motion.div
                  key={obra.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group rounded-xl border border-border hover:border-primary/40 transition-all overflow-hidden cursor-pointer"
                  onClick={() => abrirObra(obra.id)}
                >
                  <div className="flex items-stretch">
                    {/* Indicador lateral coloreado */}
                    <div className="w-1.5 bg-gradient-to-b from-primary to-accent flex-shrink-0" />

                    <div className="flex-1 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                      {/* Icono + nombre */}
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <Hotel className="h-6 w-6 text-primary" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display font-semibold text-base truncate">
                            {obra.nombre}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Building2 className="h-3 w-3" />
                              {obra.instalacionHotelera}
                            </span>
                            <span className="text-border">·</span>
                            <span>{obra.cadenaHotelera}</span>
                            <span className="text-border">·</span>
                            <span className="flex items-center gap-1">
                              <BedDouble className="h-3 w-3" />
                              {obra.habitacionesTotales} hab.
                            </span>
                            <span className="text-border">·</span>
                            {/* v1.39.0 — "Última edición": sustituye al antiguo
                                "Responsable" de la lista web. Filas legadas sin
                                sello muestran el fallback (responsable + fecha). */}
                            <span
                              className="flex items-center gap-1"
                              title={`Última edición: ${
                                obra.nombreUltimaEdicion ?? obra.nombreResponsable
                              } · ${formatFechaHoraLocal(
                                obra.ultimaEdicionEn ?? obra.updatedAt,
                              )}`}
                            >
                              <History className="h-3 w-3" />
                              {obra.nombreUltimaEdicion ?? obra.nombreResponsable} ·{' '}
                              {formatTiempoRelativo(obra.ultimaEdicionEn ?? obra.updatedAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Stats y acciones */}
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <Badge
                          variant="secondary"
                          className="gap-1 bg-primary/10 text-primary hover:bg-primary/10"
                        >
                          <Layers className="h-3 w-3" />
                          {obra.totalObjetosEnEjercicio} objeto(s)
                        </Badge>

                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() =>
                              setObraEditar({
                                id: obra.id,
                                nombre: obra.nombre,
                                instalacionHotelera: obra.instalacionHotelera,
                                cadenaHotelera: obra.cadenaHotelera,
                                habitacionesTotales: obra.habitacionesTotales,
                              })
                            }
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {esAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() =>
                                setObraEliminar({
                                  id: obra.id,
                                  nombre: obra.nombre,
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal: Crear obra */}
      <ObraFormDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        cargando={crearObra.isPending}
        onGuardar={async (input) => {
          try {
            await crearObra.mutateAsync(input)
            toast.success(`Obra "${input.nombre}" creada correctamente`)
            setModalCrear(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al crear obra',
            )
          }
        }}
      />

      {/* Modal: Editar obra */}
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
              )
            }
          }}
        />
      )}

      {/* Confirmar eliminación */}
      <AlertDialog
        open={!!obraEliminar}
        onOpenChange={(open) => !open && setObraEliminar(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar obra?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente la
              obra <strong>{obraEliminar?.nombre}</strong> y todos sus objetos
              asociados en todos los ejercicios contables.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!obraEliminar) return
                const obraEliminada = obraEliminar
                try {
                  await eliminarObra.mutateAsync(obraEliminar.id)
                  setObraEliminar(null)
                  // Toast con botón "Deshacer" para restaurar la obra
                  toast.success('Obra eliminada', {
                    description: `"${obraEliminada.nombre}" se movió a la papelera.`,
                    action: {
                      label: 'Deshacer',
                      onClick: async () => {
                        try {
                          await restaurarObra.mutateAsync(obraEliminada.id)
                          toast.success('Obra restaurada')
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : 'No se pudo restaurar',
                          )
                        }
                      },
                    },
                    duration: 8000, // 8 segundos para dar tiempo a hacer clic
                  })
                } catch (error) {
                  toast.error(
                    error instanceof Error
                      ? error.message
                      : 'Error al eliminar obra',
                  )
                }
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Diálogo: obra bloqueada por otro usuario */}
      <AlertDialog open={!!obraBloqueada} onOpenChange={(open) => !open && setObraBloqueada(null)}>
        <AlertDialogContent className="glass-strong">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-destructive" />
              Obra en uso
            </AlertDialogTitle>
            <AlertDialogDescription>
              La obra <strong>{obraBloqueada?.nombre}</strong> está siendo
              trabajada por <strong>{obraBloqueada?.bloqueadoPor}</strong>.
              Intente acceder más tarde o pida al usuario que libere la obra.
              El bloqueo se libera automáticamente cuando el usuario cierra
              la obra o en unos 2 minutos de inactividad.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setObraBloqueada(null)}>
              Entendido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
