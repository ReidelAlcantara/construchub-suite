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
  Building2,
  BedDouble,
  Layers,
  Lock,
  Download,
} from 'lucide-react'
import { Card, CardContent } from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../components/ui/alert-dialog'
import { ConfirmarEliminacion } from '../compartidos/confirmar'
import { useAuthViewModel } from '../../viewmodels/auth.viewmodel'
import {
  useObras,
  useCrearObra,
  useActualizarObra,
  useEliminarObra,
  useRestaurarObra,
  type ObraItem,
} from '../../viewmodels/obras.viewmodel'
import { ObraFormDialog } from './obra-form-dialog'
import { ObraDetalle } from './obra-detalle'
import { DataTable, type ColumnaTabla } from '../compartidos/data-table'
import { GlowBadge } from '../ui-futurista'
import {
  calcularEstadoCronograma,
  etiquetaCompacta,
} from '../../../domain/cronograma'
import { useModalidadDias } from '../../hooks/use-modalidad-dias'
import { ObjetoDetalle } from './objeto-detalle'
import { toast } from 'sonner'
import { usePuedeEscribir } from '../conexion/conexion-indicator'
import {
  formatTiempoRelativo,
  formatFechaHoraLocal,
} from '../../../lib/format'
import { rutaInterna } from '../../../rutas'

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

  // Modalidad de conteo de plazos (v1.21.0): la misma preferencia
  // global del cronograma (selector en detalle de obra/objeto).
  const { modalidad } = useModalidadDias()

  const [busqueda, setBusqueda] = useState('')
  const [modalCrear, setModalCrear] = useState(false)
  const [obraBloqueada, setObraBloqueada] = useState<{ nombre: string; bloqueadoPor: string } | null>(null)

  // Función para abrir una obra (sin bloquear — el bloqueo se hace al editar)
  const abrirObra = (obraId: string) => {
    // v1.39.0 — columna "Última edición": estampa al usuario que ABRE
    // la obra (fire-and-forget, jamás bloquea la navegación).
    fetch(rutaInterna(`/api/obras/${obraId}/apertura`), { method: 'POST' }).catch(() => {})
    onSeleccionarObra(obraId)
  }

  // Función para intentar adquirir bloqueo antes de editar
  const intentarBloquearParaEditar = async (obraId: string, obraNombre: string): Promise<boolean> => {
    try {
      const res = await fetch(rutaInterna(`/api/obras/${obraId}/bloqueo`), { method: 'POST' })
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
        await fetch(rutaInterna(`/api/obras/${obraIdSeleccionada}/bloqueo`), { method: 'POST' })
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
      fetch(rutaInterna(`/api/obras/${obraIdSeleccionada}/bloqueo`), {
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
      fetch(rutaInterna(`/api/objetos/${objetoIdSeleccionado}/apertura`), { method: 'POST' }).catch(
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
          fetch(rutaInterna(`/api/obras/${obraIdSeleccionada}/bloqueo`), { method: 'DELETE' })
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

  // Columnas compartidas (Sprint 2 · Capa 3 — DataTable unificada)
  const columnasObras: ColumnaTabla<ObraItem>[] = [
    {
      key: 'nombre',
      header: 'Obra',
      valor: (o) => o.nombre,
      celda: (o) => (
        <div className="min-w-0">
          <p className="font-medium truncate">{o.nombre}</p>
          <p className="text-xs text-muted-foreground truncate">
            {o.instalacionHotelera} · {o.cadenaHotelera}
          </p>
        </div>
      ),
    },
    {
      key: 'habitaciones',
      header: 'Habitaciones',
      valor: (o) => o.habitacionesTotales,
      align: 'right',
      celda: (o) => (
        <span className="num-tabular">{o.habitacionesTotales.toLocaleString('es-CU')}</span>
      ),
      className: 'w-28',
    },
    {
      key: 'objetos',
      header: `Objetos ${sesion.ejercicioAnio ?? ''}`.trim(),
      valor: (o) => o.totalObjetosEnEjercicio,
      align: 'right',
      celda: (o) => (
        <span className="num-tabular font-semibold text-primary">
          {o.totalObjetosEnEjercicio}
        </span>
      ),
      className: 'w-28',
    },
    {
      key: 'cronograma',
      header: 'Cronograma',
      // Orden por la fecha de terminación del cronograma CONSOLIDADO
      // (la más lejana de sus objetos).
      valor: (o) => o.cronograma?.fechaFin ?? '',
      celda: (o) => {
        // El consolidado llega desde la API (v1.19.0). Guarda por si
        // una cache offline antigua aún no lo trae.
        const info = calcularEstadoCronograma(
          o.cronograma ?? { fechaInicio: null, fechaFin: null, terminada: false, fechaFinReal: null },
          undefined,
          'obra',
          modalidad,
        )
        return <GlowBadge variant={info.variante}>{etiquetaCompacta(info)}</GlowBadge>
      },
      className: 'w-40',
    },
    {
      // v1.39.0 — la antigua columna "Responsable" se convierte en
      // "Última edición": el nombre del último usuario que abrió o
      // modificó la obra, con el tiempo transcurrido. Filas legadas sin
      // sello muestran el fallback (responsable + última actualización).
      key: 'ultimaEdicion',
      header: 'Última edición',
      valor: (o) => o.ultimaEdicionEn ?? o.updatedAt ?? '',
      celda: (o) => {
        const nombre = o.nombreUltimaEdicion ?? o.nombreResponsable
        const fecha = o.ultimaEdicionEn ?? o.updatedAt
        return (
          <div
            className="min-w-0"
            title={fecha ? `Última edición: ${nombre} · ${formatFechaHoraLocal(fecha)}` : undefined}
          >
            <p className="text-sm truncate">{nombre}</p>
            <p className="text-xs text-muted-foreground">{formatTiempoRelativo(fecha)}</p>
          </div>
        )
      },
    },
  ]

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
                import('../../../lib/export-excel').then(({ exportarExcelSimple }) => {
                  // v1.39.0 — "Última edición": nombre + tiempo relativo en
                  // una sola celda de texto (mismo fallback que la columna).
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

      {/* Búsqueda + tabla unificada (Sprint 2 · Capa 3) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar obra, hotel o cadena..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="pl-9"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Las obras son globales · El contador de objetos depende del ejercicio activo
          </p>
        </div>
        <DataTable
          columnas={columnasObras}
          filas={obrasFiltradas}
          keyDe={(obra) => obra.id}
          cargando={isLoading}
          onFilaClick={(obra) => abrirObra(obra.id)}
          acciones={(obra) => (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                title="Editar obra"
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
                  title="Eliminar obra"
                  onClick={() => setObraEliminar({ id: obra.id, nombre: obra.nombre })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </>
          )}
          ordenInicial={{ key: 'nombre', dir: 'asc' }}
          etiquetaFilas="obras"
          vacio={{
            icono: Building2,
            titulo: busqueda ? 'Sin resultados' : 'No hay obras registradas',
            descripcion: busqueda
              ? `No se encontraron obras con "${busqueda}". Ajuste o limpie la búsqueda.`
              : 'Cree la primera obra con el botón "Nueva obra".',
          }}
        />
      </div>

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
      <ConfirmarEliminacion
        abierto={!!obraEliminar}
        onAbrir={(abierto) => !abierto && setObraEliminar(null)}
        titulo="¿Eliminar obra?"
        cargando={eliminarObra.isPending}
        onConfirmar={() => {
          if (!obraEliminar) return
          const obraEliminada = obraEliminar
          void eliminarObra
            .mutateAsync(obraEliminada.id)
            .then(() => {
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
            })
            .catch((error: unknown) => {
              toast.error(
                error instanceof Error
                  ? error.message
                  : 'Error al eliminar obra',
              )
            })
        }}
        descripcion={
          <>
            Se eliminará permanentemente la obra{' '}
            <strong>{obraEliminar?.nombre}</strong> y todos sus objetos
            asociados en todos los ejercicios contables.
          </>
        }
      />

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
