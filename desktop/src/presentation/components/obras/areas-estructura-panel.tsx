// ===================================================================
// COMPONENTE: AreasEstructuraPanel
// ===================================================================
// Panel para gestionar la estructura jerárquica de áreas/sub-áreas
// dentro de un objeto de obra, junto con las cantidades por tipo
// de trabajo asociadas a cada área.
//
// Estructura:
//   Objeto
//     └── Área (ej: "Habitación 1 Bloque 1")
//           └── Sub-área (ej: "Baño", "Closet", "Área de estar")
//                 └── Cantidades por tipo de trabajo
//                   (ej: área piso 25m², enchape paredes 30m², pintura 60m²)
//
// Funcionalidades:
//   - Árbol expandible/colapsable de áreas
//   - Crear áreas raíz y sub-áreas
//   - Editar y eliminar áreas (con confirmación)
//   - Tabla de cantidades por tipo de trabajo en cada área
//   - Editar/eliminar cantidades inline
//   - Resumen agregado por tipo de trabajo (vista inferior)
//
// UI:
//   - Tree-view con indentación visual y conectores
//   - Cada nodo del árbol tiene acciones (añadir sub-área, editar, eliminar)
//   - Diseño glassmorphism consistente
// ===================================================================

'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Trash2, Pencil, Save, X, ChevronDown, ChevronRight,
  FolderTree, FolderOpen, Folder, FolderPlus, Layers, Grid3x3,
  Home, Square, Circle, ArrowDown, ArrowRight, Edit3,
  Hash, DollarSign, Tag, ListTree,
} from 'lucide-react'
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  useAreasEjecucion,
  useResumenAreas,
  useCrearArea,
  useActualizarArea,
  useEliminarArea,
  useCrearCantidad,
  useActualizarCantidad,
  useEliminarCantidad,
  UNIDADES_MEDIDA,
  type AreaEjecucionDTO,
  type AreaCantidadDTO,
} from '@/presentation/viewmodels/areas-ejecucion.viewmodel'
import { ESPECIALIDADES_CARTA_LIMITE } from '@/presentation/viewmodels/cartas-limites.viewmodel'
import { useConfiguracionPorTipo } from '@/presentation/viewmodels/configuracion.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { GradientText } from '@/presentation/components/ui-futurista'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// === Helpers ===
function formatNumber(n: number): string {
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

function formatCantidad(n: number): string {
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(n)
}

function formatCUP(n: number): string {
  return formatNumber(n) + ' CUP'
}

// ===================================================================
// Componente principal
// ===================================================================

interface AreasEstructuraPanelProps {
  objetoObraId: string
}

export function AreasEstructuraPanel({ objetoObraId }: AreasEstructuraPanelProps) {
  const { sesion } = useAuthViewModel()
  const { offline } = usePuedeEscribir()
  const { data: areas = [], isLoading } = useAreasEjecucion(objetoObraId)
  const { data: resumen = [] } = useResumenAreas(objetoObraId)
  const crear = useCrearArea(objetoObraId)

  const [modalCrearRaiz, setModalCrearRaiz] = useState(false)
  const [mostrarResumen, setMostrarResumen] = useState(false)

  const esAdmin = sesion?.rol === 'DUEÑO' || sesion?.rol === 'ADMINISTRADOR'
  const puedeModificar = esAdmin && !offline

  // Estadísticas agregadas
  const stats = useMemo(() => {
    let totalAreas = 0
    let totalSubareas = 0
    let totalCantidades = 0
    let valorTotal = 0
    function recorrer(nodos: AreaEjecucionDTO[]) {
      for (const n of nodos) {
        if (n.tipo === 'AREA') totalAreas++
        else totalSubareas++
        totalCantidades += n.cantidades.length
        valorTotal += n.valorPropio
        recorrer(n.hijos)
      }
    }
    recorrer(areas)
    return { totalAreas, totalSubareas, totalCantidades, valorTotal }
  }, [areas])

  const valorResumen = resumen.reduce((s, r) => s + r.totalValor, 0)

  return (
    <div className="space-y-4">
      {/* === Header del panel === */}
      <Card className="border-border/50 bg-card/40">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="h-11 w-11 rounded-xl bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
                <FolderTree className="h-6 w-6 text-indigo-500" />
              </div>
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <GradientText variant="neon">Estructura de Áreas de Ejecución</GradientText>
                </CardTitle>
                <CardDescription className="mt-0.5">
                  Desglose jerárquico del objeto en áreas y sub-áreas, con
                  cantidades por tipo de trabajo (piso, paredes, pintura, etc.).
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {stats.totalAreas > 0 && (
                <>
                  <Badge variant="outline" className="bg-indigo-500/5 text-indigo-500 border-indigo-500/20">
                    <Home className="h-3 w-3 mr-1" />
                    {stats.totalAreas} {stats.totalAreas === 1 ? 'área' : 'áreas'}
                  </Badge>
                  {stats.totalSubareas > 0 && (
                    <Badge variant="outline" className="bg-purple-500/5 text-purple-500 border-purple-500/20">
                      <Square className="h-3 w-3 mr-1" />
                      {stats.totalSubareas} sub-áreas
                    </Badge>
                  )}
                  <Badge variant="outline" className="bg-emerald-500/5 text-emerald-500 border-emerald-500/20">
                    <DollarSign className="h-3 w-3 mr-1" />
                    {formatCUP(stats.valorTotal)}
                  </Badge>
                </>
              )}
            </div>
          </div>
        </CardHeader>
        {puedeModificar && (
          <CardContent className="pt-0 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => setModalCrearRaiz(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              Nueva Área
            </Button>
            {areas.length > 0 && (
              <Button
                size="sm" variant="outline"
                onClick={() => setMostrarResumen(!mostrarResumen)}
              >
                <Grid3x3 className="mr-2 h-4 w-4" />
                {mostrarResumen ? 'Ocultar' : 'Ver'} resumen agregado
              </Button>
            )}
          </CardContent>
        )}
      </Card>

      {/* === Resumen agregado por tipo de trabajo === */}
      <AnimatePresence>
        {mostrarResumen && resumen.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="border-border/50 bg-card/40">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ListTree className="h-4 w-4 text-indigo-500" />
                  Resumen por tipo de trabajo
                </CardTitle>
                <CardDescription>
                  Totales agregados de todas las áreas y sub-áreas.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="overflow-x-auto rounded-lg border border-border/50">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/30 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Tipo de trabajo</th>
                        <th className="px-3 py-2 text-center font-medium">Especialidad</th>
                        <th className="px-3 py-2 text-center font-medium">Unidad</th>
                        <th className="px-3 py-2 text-right font-medium">Cantidad total</th>
                        <th className="px-3 py-2 text-right font-medium">Valor total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumen.map((r, i) => (
                        <tr key={i} className="border-t border-border/30 hover:bg-muted/20">
                          <td className="px-3 py-2 font-medium">{r.tipoTrabajo}</td>
                          <td className="px-3 py-2 text-center">
                            {r.especialidad ? (
                              <Badge variant="outline" className="text-[10px]">
                                {ESPECIALIDADES_CARTA_LIMITE.find((e) => e.value === r.especialidad)?.label ?? r.especialidad}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">{r.unidad}</td>
                          <td className="px-3 py-2 text-right font-mono">{formatCantidad(r.totalCantidad)}</td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-500 font-medium">
                            {r.totalValor > 0 ? formatNumber(r.totalValor) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-muted/30 font-medium border-t-2 border-border/50">
                        <td colSpan={4} className="px-3 py-2 text-right text-xs uppercase tracking-wide text-muted-foreground">
                          Total general
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-500 font-bold">
                          {formatNumber(valorResumen)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === Árbol de áreas === */}
      {isLoading ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          Cargando estructura de áreas...
        </CardContent></Card>
      ) : areas.length === 0 ? (
        <Card><CardContent className="py-12 text-center">
          <FolderTree className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground mb-1">Sin áreas creadas</p>
          <p className="text-xs text-muted-foreground/70">
            Cree áreas raíz (ej: "Habitación 1 Bloque 1") y dentro de ellas
            sub-áreas (ej: "Baño", "Closet") con cantidades por tipo de trabajo.
          </p>
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {areas.map((area) => (
              <AreaTreeNode
                key={area.id}
                area={area}
                objetoObraId={objetoObraId}
                profundidad={0}
                puedeModificar={puedeModificar}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* === Modal: Crear área raíz === */}
      <CrearAreaDialog
        open={modalCrearRaiz}
        onOpenChange={setModalCrearRaiz}
        tituloPadre="Nueva Área Raíz"
        descripcionPadre="Cree un área principal del objeto (ej: 'Habitación 1 Bloque 1')."
        cargando={crear.isPending}
        onCrear={async (nombre, descripcion) => {
          try {
            await crear.mutateAsync({
              objetoObraId,
              padreId: null,
              nombre,
              descripcion,
            })
            toast.success('Área creada')
            setModalCrearRaiz(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al crear área',
            )
          }
        }}
      />
    </div>
  )
}

// ===================================================================
// Nodo del árbol (recursivo)
// ===================================================================

interface AreaTreeNodeProps {
  area: AreaEjecucionDTO
  objetoObraId: string
  profundidad: number
  puedeModificar: boolean
}

function AreaTreeNode({
  area, objetoObraId, profundidad, puedeModificar,
}: AreaTreeNodeProps) {
  const [expandido, setExpandido] = useState(profundidad < 1)
  const [modalCrearHijo, setModalCrearHijo] = useState(false)
  const [modalEditar, setModalEditar] = useState(false)
  const [modalEliminar, setModalEliminar] = useState(false)

  const crear = useCrearArea(objetoObraId)
  const actualizar = useActualizarArea(objetoObraId)
  const eliminar = useEliminarArea(objetoObraId)

  const esArea = area.tipo === 'AREA'
  const Icon = esArea ? (expandido ? FolderOpen : Folder) : Square
  const colorIcon = esArea ? 'text-indigo-500' : 'text-purple-500'
  const bgIcon = esArea ? 'bg-indigo-500/10' : 'bg-purple-500/10'

  // Considerar que siempre hay "contenido expandible" cuando el usuario
  // puede modificar, porque la tabla de cantidades debe ser accesible
  // (aunque esté vacía, el usuario debe poder añadir la primera cantidad).
  const tieneContenido =
    area.hijos.length > 0 ||
    area.cantidades.length > 0 ||
    puedeModificar

  async function handleCrearHijo(nombre: string, descripcion: string | null) {
    try {
      await crear.mutateAsync({
        objetoObraId,
        padreId: area.id,
        nombre,
        descripcion,
      })
      toast.success(esArea ? 'Sub-área creada' : 'Sub-área creada')
      setModalCrearHijo(false)
      setExpandido(true)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Error al crear sub-área',
      )
    }
  }

  return (
    <div className="relative">
      {/* Conector visual */}
      {profundidad > 0 && (
        <div
          className="absolute left-0 top-0 bottom-0 border-l border-border/40 w-0"
          style={{ left: `${(profundidad - 1) * 24 + 12}px` }}
        />
      )}

      <Card className="border-border/50 bg-card/40 overflow-hidden">
        {/* Header */}
        <div
          className="flex items-center gap-2 p-2.5 hover:bg-muted/20 transition-colors"
          style={{ paddingLeft: `${profundidad * 24 + 12}px` }}
        >
          {/* Botón expandir */}
          <button
            onClick={() => setExpandido(!expandido)}
            className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
            disabled={!tieneContenido}
          >
            {tieneContenido ? (
              expandido ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )
            ) : (
              <div className="w-4 h-4" />
            )}
          </button>

          {/* Icono */}
          <div className={cn(
            'h-7 w-7 rounded-md flex items-center justify-center flex-shrink-0',
            bgIcon,
          )}>
            <Icon className={cn('h-4 w-4', colorIcon)} />
          </div>

          {/* Nombre y badge */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm truncate">{area.nombre}</span>
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px]',
                  esArea
                    ? 'bg-indigo-500/5 text-indigo-500 border-indigo-500/20'
                    : 'bg-purple-500/5 text-purple-500 border-purple-500/20',
                )}
              >
                {esArea ? 'Área' : 'Sub-área'}
              </Badge>
              {area.cantidades.length > 0 && (
                <Badge variant="outline" className="text-[10px]">
                  <Hash className="h-3 w-3 mr-1" />
                  {area.cantidades.length} {area.cantidades.length === 1 ? 'trabajo' : 'trabajos'}
                </Badge>
              )}
              {area.hijos.length > 0 && (
                <Badge variant="outline" className="text-[10px]">
                  <Folder className="h-3 w-3 mr-1" />
                  {area.hijos.length} {area.hijos.length === 1 ? 'sub-área' : 'sub-áreas'}
                </Badge>
              )}
              {area.valorPropio > 0 && (
                <Badge variant="outline" className="text-[10px] bg-emerald-500/5 text-emerald-500 border-emerald-500/20">
                  {formatCUP(area.valorPropio)}
                </Badge>
              )}
            </div>
            {area.descripcion && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {area.descripcion}
              </p>
            )}
          </div>

          {/* Acciones */}
          {puedeModificar && (
            <div className="flex items-center gap-1 flex-shrink-0">
              {/* Solo permitir añadir sub-área si no excede profundidad 3 */}
              {profundidad < 3 && (
                <Button
                  size="sm" variant="outline"
                  className="h-7"
                  onClick={() => setModalCrearHijo(true)}
                  title="Añadir sub-área dentro de esta área"
                >
                  <FolderPlus className="h-3.5 w-3.5 mr-1" />
                  <span className="text-xs">Sub-área</span>
                </Button>
              )}
              <Button
                size="sm" variant="ghost"
                className="h-7 w-7 p-0"
                onClick={() => setModalEditar(true)}
                title="Editar nombre"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm" variant="ghost"
                className="h-7 w-7 p-0 text-destructive"
                onClick={() => setModalEliminar(true)}
                title="Eliminar"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>

        {/* Contenido expandible */}
        <AnimatePresence initial={false}>
          {expandido && tieneContenido && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-border/30 bg-muted/5"
            >
              <div
                style={{ paddingLeft: `${profundidad * 24 + 12}px` }}
                className="p-3 space-y-3"
              >
                {/* Cantidades */}
                {/* Tabla de cantidades: siempre se muestra si puedeModificar
                    (incluso vacía, para que el usuario pueda añadir la primera
                    cantidad). Si es solo lectura, solo se muestra cuando hay
                    cantidades para evitar secciones vacías. */}
                {(puedeModificar || area.cantidades.length > 0) && (
                  <CantidadesTable
                    area={area}
                    objetoObraId={objetoObraId}
                    puedeModificar={puedeModificar}
                  />
                )}

                {/* Sub-áreas (recursión) */}
                {area.hijos.length > 0 && (
                  <div className="space-y-2">
                    {area.hijos
                      .sort((a, b) => a.orden - b.orden)
                      .map((hijo) => (
                        <AreaTreeNode
                          key={hijo.id}
                          area={hijo}
                          objetoObraId={objetoObraId}
                          profundidad={profundidad + 1}
                          puedeModificar={puedeModificar}
                        />
                      ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* === Modal: Crear sub-área === */}
      <CrearAreaDialog
        open={modalCrearHijo}
        onOpenChange={setModalCrearHijo}
        tituloPadre={`Nueva Sub-área en "${area.nombre}"`}
        descripcionPadre="Cree una sub-área dentro de esta área (ej: 'Baño', 'Closet', 'Área de estar')."
        cargando={crear.isPending}
        onCrear={handleCrearHijo}
      />

      {/* === Modal: Editar === */}
      <EditarAreaDialog
        open={modalEditar}
        onOpenChange={setModalEditar}
        area={area}
        cargando={actualizar.isPending}
        onGuardar={async (input) => {
          try {
            await actualizar.mutateAsync({ id: area.id, ...input })
            toast.success('Área actualizada')
            setModalEditar(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al actualizar',
            )
          }
        }}
      />

      {/* === Confirmar eliminar === */}
      <AlertDialog open={modalEliminar} onOpenChange={setModalEliminar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Eliminar {esArea ? 'área' : 'sub-área'}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará <strong>{area.nombre}</strong>
              {area.hijos.length > 0 && (
                <> junto a {area.hijos.length}{' '}
                  {area.hijos.length === 1 ? 'sub-área' : 'sub-áreas'}</>
              )}
              {area.cantidades.length > 0 && (
                <> y {area.cantidades.length}{' '}
                  {area.cantidades.length === 1 ? 'cantidad' : 'cantidades'}</>
              )}.
              {' '}Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                try {
                  await eliminar.mutateAsync(area.id)
                  toast.success('Área eliminada')
                  setModalEliminar(false)
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : 'Error',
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
// Tabla de cantidades por tipo de trabajo
// ===================================================================

interface CantidadesTableProps {
  area: AreaEjecucionDTO
  objetoObraId: string
  puedeModificar: boolean
}

function CantidadesTable({
  area, objetoObraId, puedeModificar,
}: CantidadesTableProps) {
  const crear = useCrearCantidad(objetoObraId)
  const actualizar = useActualizarCantidad(objetoObraId)
  const eliminar = useEliminarCantidad(objetoObraId)
  // Cargar catálogo de actividades configuradas para el ejercicio activo
  const { data: actividadesConfig = [] } = useConfiguracionPorTipo('ACTIVIDAD_EJECUCION')

  const [showFormNuevo, setShowFormNuevo] = useState(false)
  const [itemEliminar, setItemEliminar] = useState<AreaCantidadDTO | null>(null)
  const [nuevo, setNuevo] = useState({
    tipoTrabajo: '',
    unidad: 'm²',
    cantidad: '',
    especialidad: '',
    partidaCodigo: '',
    precioUnit: '',
    observaciones: '',
  })

  async function handleCrear() {
    const cantidad = parseFloat(nuevo.cantidad.replace(',', '.'))
    const precio = nuevo.precioUnit
      ? parseFloat(nuevo.precioUnit.replace(',', '.'))
      : null
    if (isNaN(cantidad)) {
      toast.error('Cantidad inválida')
      return
    }
    if (!nuevo.tipoTrabajo.trim()) {
      toast.error('Tipo de trabajo es obligatorio')
      return
    }
    try {
      await crear.mutateAsync({
        areaId: area.id,
        tipoTrabajo: nuevo.tipoTrabajo,
        unidad: nuevo.unidad,
        cantidad,
        especialidad: nuevo.especialidad || null,
        partidaCodigo: nuevo.partidaCodigo || null,
        precioUnit: precio,
        observaciones: nuevo.observaciones || null,
      })
      setNuevo({
        tipoTrabajo: '', unidad: 'm²', cantidad: '',
        especialidad: '', partidaCodigo: '', precioUnit: '',
        observaciones: '',
      })
      setShowFormNuevo(false)
      toast.success('Cantidad añadida')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error')
    }
  }

  return (
    <div className="rounded-lg border border-border/40 overflow-hidden">
      <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5 border-b border-border/40">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
          <Hash className="h-3 w-3" />
          Cantidades por tipo de trabajo
          {area.cantidades.length > 0 && (
            <Badge variant="outline" className="ml-1 text-[10px]">
              {area.cantidades.length}
            </Badge>
          )}
        </p>
        {puedeModificar && !showFormNuevo && (
          <Button
            size="sm"
            onClick={() => setShowFormNuevo(true)}
            className="h-7"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Añadir actividad
          </Button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/10 text-muted-foreground text-[10px] uppercase tracking-wide">
            <tr>
              <th className="px-2 py-1.5 text-left font-medium">Tipo trabajo</th>
              <th className="px-2 py-1.5 text-center font-medium">Esp.</th>
              <th className="px-2 py-1.5 text-center font-medium">Und.</th>
              <th className="px-2 py-1.5 text-right font-medium">Cant.</th>
              <th className="px-2 py-1.5 text-right font-medium">Precio</th>
              <th className="px-2 py-1.5 text-right font-medium">Valor</th>
              {puedeModificar && <th className="px-2 py-1.5"></th>}
            </tr>
          </thead>
          <tbody>
            {area.cantidades.map((c) => (
              <CantidadRow
                key={c.id}
                cantidad={c}
                puedeModificar={puedeModificar}
                onActualizar={async (datos) => {
                  try {
                    await actualizar.mutateAsync({
                      areaId: area.id,
                      cantidadId: c.id,
                      ...datos,
                    })
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : 'Error',
                    )
                  }
                }}
                onEliminar={() => setItemEliminar(c)}
              />
            ))}
            {showFormNuevo && (
              <tr className="bg-indigo-500/5 border-t-2 border-indigo-500/30">
                <td className="px-2 py-1.5">
                  {actividadesConfig.length > 0 ? (
                    <>
                      <Select
                        value={nuevo.tipoTrabajo.startsWith('__custom__') ? '__custom__' : nuevo.tipoTrabajo}
                        onValueChange={(v) => {
                          if (v === '__custom__') {
                            setNuevo({
                              ...nuevo,
                              tipoTrabajo: '',
                              unidad: nuevo.unidad,
                            })
                          } else {
                            const act = actividadesConfig.find((a) => a.nombre === v)
                            setNuevo({
                              ...nuevo,
                              tipoTrabajo: v,
                              unidad: act?.descripcion || nuevo.unidad,
                            })
                          }
                        }}
                      >
                        <SelectTrigger className="h-7 text-xs">
                          <SelectValue placeholder="Seleccionar actividad..." />
                        </SelectTrigger>
                        <SelectContent>
                          {actividadesConfig.map((a) => (
                            <SelectItem key={a.id} value={a.nombre}>
                              {a.nombre}
                              {a.descripcion && (
                                <span className="text-muted-foreground ml-1">({a.descripcion})</span>
                              )}
                            </SelectItem>
                          ))}
                          <SelectItem value="__custom__">+ Otro (escribir manual)</SelectItem>
                        </SelectContent>
                      </Select>
                      {(nuevo.tipoTrabajo === '' || nuevo.tipoTrabajo.startsWith('__custom__')) && (
                        <Input
                          value={nuevo.tipoTrabajo === '__custom__' ? '' : nuevo.tipoTrabajo}
                          onChange={(e) => setNuevo({ ...nuevo, tipoTrabajo: e.target.value })}
                          placeholder="Escriba el tipo de trabajo manualmente"
                          className="h-7 text-xs mt-1"
                          autoFocus
                        />
                      )}
                    </>
                  ) : (
                    <div>
                      <Input
                        value={nuevo.tipoTrabajo}
                        onChange={(e) => setNuevo({ ...nuevo, tipoTrabajo: e.target.value })}
                        placeholder="Tipo de trabajo (configure actividades en Configuración)"
                        className="h-7 text-xs"
                        autoFocus
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        No hay actividades configuradas. Vaya a Configuración →
                        Actividades de Ejecución para crearlas.
                      </p>
                    </div>
                  )}
                </td>
                <td className="px-2 py-1.5">
                  <Select
                    value={nuevo.especialidad}
                    onValueChange={(v) => setNuevo({ ...nuevo, especialidad: v })}
                  >
                    <SelectTrigger className="h-7 text-xs w-16">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">—</SelectItem>
                      {ESPECIALIDADES_CARTA_LIMITE.map((e) => (
                        <SelectItem key={e.value} value={e.value}>
                          {e.codigo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-2 py-1.5">
                  <Select
                    value={nuevo.unidad}
                    onValueChange={(v) => setNuevo({ ...nuevo, unidad: v })}
                  >
                    <SelectTrigger className="h-7 text-xs w-16">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {UNIDADES_MEDIDA.map((u) => (
                        <SelectItem key={u} value={u}>{u}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={nuevo.cantidad}
                    onChange={(e) => setNuevo({ ...nuevo, cantidad: e.target.value })}
                    placeholder="0.000"
                    className="h-7 text-xs text-right font-mono"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={nuevo.precioUnit}
                    onChange={(e) => setNuevo({ ...nuevo, precioUnit: e.target.value })}
                    placeholder="0.00"
                    className="h-7 text-xs text-right font-mono"
                  />
                </td>
                <td className="px-2 py-1.5 text-right font-mono text-muted-foreground">—</td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm" variant="ghost"
                      className="h-6 w-6 p-0 text-emerald-500"
                      onClick={handleCrear}
                      disabled={crear.isPending}
                    >
                      <Save className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm" variant="ghost"
                      className="h-6 w-6 p-0"
                      onClick={() => setShowFormNuevo(false)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </td>
              </tr>
            )}
            {area.cantidades.length === 0 && !showFormNuevo && (
              <tr>
                <td colSpan={puedeModificar ? 7 : 6} className="px-2 py-4 text-center text-muted-foreground text-xs">
                  Sin cantidades. Añada la primera.
                </td>
              </tr>
            )}
          </tbody>
          {area.cantidades.length > 0 && (
            <tfoot>
              <tr className="bg-muted/20 font-medium">
                <td colSpan={5} className="px-2 py-1.5 text-right text-[10px] uppercase tracking-wide text-muted-foreground">
                  Total área
                </td>
                <td className="px-2 py-1.5 text-right font-mono text-emerald-500 text-xs">
                  {formatNumber(area.valorPropio)}
                </td>
                {puedeModificar && <td></td>}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <AlertDialog open={!!itemEliminar} onOpenChange={() => setItemEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar cantidad?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará la cantidad de <strong>{itemEliminar?.tipoTrabajo}</strong>
              {' '}({itemEliminar?.cantidad} {itemEliminar?.unidad}).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!itemEliminar) return
                try {
                  await eliminar.mutateAsync({
                    areaId: area.id,
                    cantidadId: itemEliminar.id,
                  })
                  toast.success('Cantidad eliminada')
                  setItemEliminar(null)
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : 'Error',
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
// Fila de cantidad (editable inline)
// ===================================================================

interface CantidadRowProps {
  cantidad: AreaCantidadDTO
  puedeModificar: boolean
  onActualizar: (datos: Record<string, unknown>) => Promise<void>
  onEliminar: () => void
}

function CantidadRow({
  cantidad, puedeModificar, onActualizar, onEliminar,
}: CantidadRowProps) {
  // Cargar catálogo de actividades configuradas
  const { data: actividadesConfig = [] } = useConfiguracionPorTipo('ACTIVIDAD_EJECUCION')
  const [editando, setEditando] = useState(false)
  const [datos, setDatos] = useState({
    tipoTrabajo: cantidad.tipoTrabajo,
    unidad: cantidad.unidad,
    cantidad: String(cantidad.cantidad),
    especialidad: cantidad.especialidad ?? '',
    precioUnit: cantidad.precioUnit ? String(cantidad.precioUnit) : '',
  })

  async function guardar() {
    const cant = parseFloat(datos.cantidad.replace(',', '.'))
    const precio = datos.precioUnit
      ? parseFloat(datos.precioUnit.replace(',', '.'))
      : null
    if (isNaN(cant)) {
      toast.error('Cantidad inválida')
      return
    }
    await onActualizar({
      tipoTrabajo: datos.tipoTrabajo,
      unidad: datos.unidad,
      cantidad: cant,
      especialidad: datos.especialidad || null,
      precioUnit: precio,
    })
    setEditando(false)
  }

  function cancelar() {
    setDatos({
      tipoTrabajo: cantidad.tipoTrabajo,
      unidad: cantidad.unidad,
      cantidad: String(cantidad.cantidad),
      especialidad: cantidad.especialidad ?? '',
      precioUnit: cantidad.precioUnit ? String(cantidad.precioUnit) : '',
    })
    setEditando(false)
  }

  const especialidadInfo = cantidad.especialidad
    ? ESPECIALIDADES_CARTA_LIMITE.find((e) => e.value === cantidad.especialidad)
    : null

  if (editando) {
    // Verificar si el tipoTrabajo actual está en el catálogo
    const tipoActualEnCatalogo = actividadesConfig.some(
      (a) => a.nombre === datos.tipoTrabajo,
    )
    return (
      <tr className="bg-blue-500/5">
        <td className="px-2 py-1.5">
          {actividadesConfig.length > 0 ? (
            <div className="space-y-1">
              <Select
                value={tipoActualEnCatalogo ? datos.tipoTrabajo : '__custom__'}
                onValueChange={(v) => {
                  if (v === '__custom__') {
                    setDatos({ ...datos, tipoTrabajo: '' })
                  } else {
                    const act = actividadesConfig.find((a) => a.nombre === v)
                    setDatos({
                      ...datos,
                      tipoTrabajo: v,
                      unidad: act?.descripcion || datos.unidad,
                    })
                  }
                }}
              >
                <SelectTrigger className="h-7 text-xs">
                  <SelectValue placeholder="Seleccionar..." />
                </SelectTrigger>
                <SelectContent>
                  {actividadesConfig.map((a) => (
                    <SelectItem key={a.id} value={a.nombre}>
                      {a.nombre}
                      {a.descripcion && (
                        <span className="text-muted-foreground ml-1">({a.descripcion})</span>
                      )}
                    </SelectItem>
                  ))}
                  <SelectItem value="__custom__">+ Otro (escribir)</SelectItem>
                </SelectContent>
              </Select>
              {!tipoActualEnCatalogo && (
                <Input
                  value={datos.tipoTrabajo}
                  onChange={(e) => setDatos({ ...datos, tipoTrabajo: e.target.value })}
                  placeholder="Escriba el tipo de trabajo"
                  className="h-7 text-xs"
                  autoFocus
                />
              )}
            </div>
          ) : (
            <Input
              value={datos.tipoTrabajo}
              onChange={(e) => setDatos({ ...datos, tipoTrabajo: e.target.value })}
              placeholder="Tipo de trabajo"
              className="h-7 text-xs"
              autoFocus
            />
          )}
        </td>
        <td className="px-2 py-1.5">
          <Select
            value={datos.especialidad}
            onValueChange={(v) => setDatos({ ...datos, especialidad: v })}
          >
            <SelectTrigger className="h-7 text-xs w-16">
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">—</SelectItem>
              {ESPECIALIDADES_CARTA_LIMITE.map((e) => (
                <SelectItem key={e.value} value={e.value}>
                  {e.codigo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
        <td className="px-2 py-1.5">
          <Select
            value={datos.unidad}
            onValueChange={(v) => setDatos({ ...datos, unidad: v })}
          >
            <SelectTrigger className="h-7 text-xs w-16">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNIDADES_MEDIDA.map((u) => (
                <SelectItem key={u} value={u}>{u}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
        <td className="px-2 py-1.5">
          <Input
            value={datos.cantidad}
            onChange={(e) => setDatos({ ...datos, cantidad: e.target.value })}
            className="h-7 text-xs text-right font-mono"
          />
        </td>
        <td className="px-2 py-1.5">
          <Input
            value={datos.precioUnit}
            onChange={(e) => setDatos({ ...datos, precioUnit: e.target.value })}
            className="h-7 text-xs text-right font-mono"
          />
        </td>
        <td className="px-2 py-1.5 text-right font-mono text-muted-foreground text-xs">—</td>
        <td className="px-2 py-1.5">
          <div className="flex items-center gap-1">
            <Button
              size="sm" variant="ghost"
              className="h-6 w-6 p-0 text-emerald-500"
              onClick={guardar}
            >
              <Save className="h-3 w-3" />
            </Button>
            <Button
              size="sm" variant="ghost"
              className="h-6 w-6 p-0"
              onClick={cancelar}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </td>
      </tr>
    )
  }

  return (
    <tr className="border-t border-border/30 hover:bg-muted/20">
      <td className="px-2 py-1.5 text-xs font-medium">{cantidad.tipoTrabajo}</td>
      <td className="px-2 py-1.5 text-center text-xs">
        {especialidadInfo ? (
          <span title={especialidadInfo.label} className="text-muted-foreground">
            {especialidadInfo.codigo}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-2 py-1.5 text-center text-xs">{cantidad.unidad}</td>
      <td className="px-2 py-1.5 text-right font-mono text-xs">{formatCantidad(cantidad.cantidad)}</td>
      <td className="px-2 py-1.5 text-right font-mono text-xs">
        {cantidad.precioUnit ? formatNumber(cantidad.precioUnit) : '—'}
      </td>
      <td className="px-2 py-1.5 text-right font-mono text-xs font-medium text-emerald-500">
        {cantidad.valorTotal ? formatNumber(cantidad.valorTotal) : '—'}
      </td>
      {puedeModificar && (
        <td className="px-2 py-1.5">
          <div className="flex items-center gap-1 justify-end">
            <Button
              size="sm" variant="ghost"
              className="h-6 w-6 p-0"
              onClick={() => setEditando(true)}
            >
              <Pencil className="h-3 w-3" />
            </Button>
            <Button
              size="sm" variant="ghost"
              className="h-6 w-6 p-0 text-destructive"
              onClick={onEliminar}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </td>
      )}
    </tr>
  )
}

// ===================================================================
// Diálogo: Crear área (raíz o sub-área)
// ===================================================================

interface CrearAreaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tituloPadre: string
  descripcionPadre: string
  cargando: boolean
  onCrear: (nombre: string, descripcion: string | null) => Promise<void>
}

function CrearAreaDialog({
  open, onOpenChange, tituloPadre, descripcionPadre, cargando, onCrear,
}: CrearAreaDialogProps) {
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')

  async function handleSubmit() {
    if (!nombre.trim()) {
      toast.error('El nombre es obligatorio')
      return
    }
    await onCrear(nombre.trim(), descripcion.trim() || null)
    setNombre('')
    setDescripcion('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-indigo-500" />
            {tituloPadre}
          </DialogTitle>
          <DialogDescription>{descripcionPadre}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Habitación 1 Bloque 1 / Baño / Closet..."
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !cargando) handleSubmit()
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>Descripción (opcional)</Label>
            <Textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Notas o detalles adicionales..."
              rows={2}
              className="text-xs"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={cargando}>
            {cargando ? 'Creando...' : 'Crear'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ===================================================================
// Diálogo: Editar área
// ===================================================================

interface EditarAreaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  area: AreaEjecucionDTO
  cargando: boolean
  onGuardar: (input: {
    nombre: string
    descripcion: string | null
  }) => Promise<void>
}

function EditarAreaDialog({
  open, onOpenChange, area, cargando, onGuardar,
}: EditarAreaDialogProps) {
  const [nombre, setNombre] = useState(area.nombre)
  const [descripcion, setDescripcion] = useState(area.descripcion ?? '')

  async function handleSubmit() {
    if (!nombre.trim()) {
      toast.error('El nombre es obligatorio')
      return
    }
    await onGuardar({
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5" />
            Editar {area.tipo === 'AREA' ? 'Área' : 'Sub-área'}
          </DialogTitle>
          <DialogDescription>
            Modifique el nombre y la descripción del área.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-2">
            <Label>Nombre</Label>
            <Input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label>Descripción</Label>
            <Textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={2}
              className="text-xs"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={cargando}>
            {cargando ? 'Guardando...' : 'Guardar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// (Sin componentes auxiliares: FolderPlus se importa de lucide-react)
