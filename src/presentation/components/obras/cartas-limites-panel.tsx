// ===================================================================
// COMPONENTE: CartasLimitesPanel
// ===================================================================
// Panel para gestionar cartas límites por especialidad asociadas
// a un objeto de obra.
//
// Una carta límite es un documento técnico-normativo (NC 1134:2012,
// Resolución 153/2025) que establece el valor límite de gasto por
// especialidad.
//
// Funcionalidades:
//   - Listar cartas existentes (una por especialidad)
//   - Crear nueva carta (selección de especialidad)
//   - Editar datos de la carta (código, título, responsables, etc.)
//   - Eliminar carta con confirmación
//   - Gestionar ítems de cada carta (partidas) con tabla inline:
//     - Código, descripción, unidad, cantidad, precio unit, valor total
//   - Editar ítems inline (campos editables directamente en la tabla)
//   - Eliminar ítems individuales
//   - Ver valor total calculado (suma de valorTotal de los ítems)
//
// UI:
//   - Acordeón vertical de cartas (una por especialidad)
//   - Cada carta expandible muestra la tabla de ítems
//   - Botón "Nueva carta" cuando no existe carta para alguna especialidad
//   - Diseño glassmorphism consistente con el resto de la app
// ===================================================================

'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Trash2, Pencil, Save, X, ChevronDown, ChevronRight,
  FileText, Layers, ScrollText, Shield, Calendar, User,
  CheckCircle2, Clock, AlertCircle, Calculator, Copy, Download,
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
  useCartasLimites,
  useCrearCartaLimite,
  useActualizarCartaLimite,
  useEliminarCartaLimite,
  useCrearItemCarta,
  useActualizarItemCarta,
  useEliminarItemCarta,
  ESPECIALIDADES_CARTA_LIMITE,
  type EspecialidadCartaLimite,
  type CartaLimiteDTO,
  type CartaLimiteItemDTO,
} from '@/presentation/viewmodels/cartas-limites.viewmodel'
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

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-CU', {
    day: '2-digit', month: 'short', year: 'numeric',
  })
}

const ESTADOS_CARTA = [
  { value: 'BORRADOR', label: 'Borrador', color: 'bg-muted text-muted-foreground', icon: Clock },
  { value: 'EMITIDO', label: 'Emitido', color: 'bg-blue-500/15 text-blue-500', icon: AlertCircle },
  { value: 'APROBADO', label: 'Aprobado', color: 'bg-emerald-500/15 text-emerald-500', icon: CheckCircle2 },
]

function getEspecialidadInfo(esp: EspecialidadCartaLimite) {
  return ESPECIALIDADES_CARTA_LIMITE.find((e) => e.value === esp)
    ?? ESPECIALIDADES_CARTA_LIMITE[ESPECIALIDADES_CARTA_LIMITE.length - 1]
}

function getEstadoInfo(estado: string) {
  return ESTADOS_CARTA.find((e) => e.value === estado) ?? ESTADOS_CARTA[0]
}

// ===================================================================
// Componente principal
// ===================================================================

interface CartasLimitesPanelProps {
  objetoObraId: string
  nombreObjeto?: string
  nombreObra?: string
}

export function CartasLimitesPanel({
  objetoObraId,
  nombreObjeto = 'Objeto',
  nombreObra = 'Obra',
}: CartasLimitesPanelProps) {
  const { sesion } = useAuthViewModel()
  const { offline } = usePuedeEscribir()
  const { data: cartas = [], isLoading } = useCartasLimites(objetoObraId)
  const crear = useCrearCartaLimite()

  const [modalCrear, setModalCrear] = useState(false)
  const [cartaExpandida, setCartaExpandida] = useState<string | null>(null)

  const esAdmin = sesion?.rol === 'DUEÑO' || sesion?.rol === 'ADMINISTRADOR'

  // Especialidades sin carta creada todavía
  const especialidadesDisponibles = useMemo(() => {
    const usadas = new Set(cartas.map((c) => c.especialidad))
    return ESPECIALIDADES_CARTA_LIMITE.filter((e) => !usadas.has(e.value))
  }, [cartas])

  const valorTotalAcumulado = cartas.reduce(
    (sum, c) => sum + c.valorTotalCalculado,
    0,
  )

  return (
    <div className="space-y-4">
      {/* === Header del panel === */}
      <Card className="border-border/50 bg-card/40">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="h-11 w-11 rounded-xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                <ScrollText className="h-6 w-6 text-amber-500" />
              </div>
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <GradientText variant="neon">Cartas Límites por Especialidad</GradientText>
                </CardTitle>
                <CardDescription className="mt-0.5">
                  Documentos técnicos-normativos (NC 1134:2012) que establecen
                  el valor límite de gasto por especialidad del objeto.
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Badge variant="outline" className="bg-amber-500/5 text-amber-500 border-amber-500/20">
                <Layers className="h-3 w-3 mr-1" />
                {cartas.length} {cartas.length === 1 ? 'carta' : 'cartas'}
              </Badge>
              {cartas.length > 0 && (
                <Badge variant="outline" className="bg-emerald-500/5 text-emerald-500 border-emerald-500/20">
                  <Calculator className="h-3 w-3 mr-1" />
                  {formatCUP(valorTotalAcumulado)}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        {esAdmin && !offline && (
          <CardContent className="pt-0 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => setModalCrear(true)}
              disabled={especialidadesDisponibles.length === 0}
              className="w-full sm:w-auto"
            >
              <Plus className="mr-2 h-4 w-4" />
              Nueva Carta Límite
            </Button>
            {cartas.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    const { exportarCartasLimitesPDF } = await import(
                      '@/presentation/components/informes/export-cartas-pdf'
                    )
                    await exportarCartasLimitesPDF({
                      cartas,
                      nombreObjeto,
                      nombreObra,
                    })
                    toast.success('PDF generado')
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : 'Error al generar PDF',
                    )
                  }
                }}
              >
                <Download className="mr-2 h-4 w-4" />
                Exportar PDF
              </Button>
            )}
            {especialidadesDisponibles.length === 0 && cartas.length > 0 && (
              <p className="text-xs text-muted-foreground mt-2 w-full">
                Ya existe una carta por cada especialidad disponible.
                Elimine una existente para crear una nueva.
              </p>
            )}
          </CardContent>
        )}
      </Card>

      {/* === Lista de cartas (acordeón) === */}
      {isLoading ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          Cargando cartas límite...
        </CardContent></Card>
      ) : cartas.length === 0 ? (
        <Card><CardContent className="py-12 text-center">
          <ScrollText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground mb-1">No hay cartas límite creadas</p>
          <p className="text-xs text-muted-foreground/70">
            Cree una carta por especialidad para definir los valores límite
            de gasto del objeto.
          </p>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {cartas.map((carta) => (
              <CartaLimiteCard
                key={carta.id}
                carta={carta}
                objetoObraId={objetoObraId}
                expandida={cartaExpandida === carta.id}
                onToggleExpand={() =>
                  setCartaExpandida(
                    cartaExpandida === carta.id ? null : carta.id,
                  )
                }
                esAdmin={esAdmin}
                offline={offline}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* === Modal: Crear nueva carta === */}
      <CrearCartaDialog
        open={modalCrear}
        onOpenChange={setModalCrear}
        especialidadesDisponibles={especialidadesDisponibles.map((e) => e.value)}
        cargando={crear.isPending}
        onCrear={async (input) => {
          try {
            await crear.mutateAsync({
              objetoObraId,
              ...input,
            })
            toast.success('Carta límite creada')
            setModalCrear(false)
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : 'Error al crear carta',
            )
          }
        }}
      />
    </div>
  )
}

// ===================================================================
// Tarjeta expandible de cada carta límite
// ===================================================================

interface CartaLimiteCardProps {
  carta: CartaLimiteDTO
  objetoObraId: string
  expandida: boolean
  onToggleExpand: () => void
  esAdmin: boolean
  offline: boolean
}

function CartaLimiteCard({
  carta, objetoObraId, expandida, onToggleExpand, esAdmin, offline,
}: CartaLimiteCardProps) {
  const actualizar = useActualizarCartaLimite()
  const eliminar = useEliminarCartaLimite()
  const [modalEditar, setModalEditar] = useState(false)
  const [modalEliminar, setModalEliminar] = useState(false)
  const puedeModificar = esAdmin && !offline

  const espInfo = getEspecialidadInfo(carta.especialidad)
  const estadoInfo = getEstadoInfo(carta.estado)

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -5 }}
      transition={{ duration: 0.2 }}
    >
      <Card className="overflow-hidden border-border/50 bg-card/40">
        {/* === Header de la carta (clickeable) === */}
        <button
          onClick={onToggleExpand}
          className="w-full text-left p-4 hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-3 flex-wrap">
            {/* Icono de especialidad */}
            <div className={cn(
              'h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0 text-xl',
              'bg-amber-500/10',
            )}>
              {espInfo.icon}
            </div>

            {/* Info principal */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                <span className="font-semibold text-foreground">
                  {espInfo.label}
                </span>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {carta.codigo}
                </Badge>
                <Badge className={cn('text-[10px]', estadoInfo.color)}>
                  <estadoInfo.icon className="h-3 w-3 mr-1" />
                  {estadoInfo.label}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground truncate">
                {carta.titulo}
              </p>
            </div>

            {/* Valor total */}
            <div className="text-right flex-shrink-0">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Valor total
              </p>
              <p className="font-display font-bold text-emerald-500">
                {formatCUP(carta.valorTotalCalculado)}
              </p>
            </div>

            {/* Chevron */}
            <div className="flex-shrink-0 text-muted-foreground">
              {expandida ? (
                <ChevronDown className="h-5 w-5" />
              ) : (
                <ChevronRight className="h-5 w-5" />
              )}
            </div>
          </div>
        </button>

        {/* === Contenido expandible === */}
        <AnimatePresence initial={false}>
          {expandida && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-border/50"
            >
              <div className="p-4 space-y-4 bg-muted/10">
                {/* === Metadatos de la carta === */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-md border border-border/50 bg-card/40 p-2.5">
                    <div className="flex items-center gap-1.5 mb-1 text-muted-foreground">
                      <Shield className="h-3 w-3" />
                      <span className="uppercase tracking-wide text-[10px]">Norma</span>
                    </div>
                    <p className="font-mono text-foreground">{carta.normaReferencia}</p>
                  </div>
                  <div className="rounded-md border border-border/50 bg-card/40 p-2.5">
                    <div className="flex items-center gap-1.5 mb-1 text-muted-foreground">
                      <Calendar className="h-3 w-3" />
                      <span className="uppercase tracking-wide text-[10px]">Emisión</span>
                    </div>
                    <p className="font-mono">{formatDate(carta.fechaEmision)}</p>
                  </div>
                  <div className="rounded-md border border-border/50 bg-card/40 p-2.5">
                    <div className="flex items-center gap-1.5 mb-1 text-muted-foreground">
                      <User className="h-3 w-3" />
                      <span className="uppercase tracking-wide text-[10px]">Elaboró</span>
                    </div>
                    <p className="truncate">{carta.elaboradoPor ?? '—'}</p>
                  </div>
                  <div className="rounded-md border border-border/50 bg-card/40 p-2.5">
                    <div className="flex items-center gap-1.5 mb-1 text-muted-foreground">
                      <User className="h-3 w-3" />
                      <span className="uppercase tracking-wide text-[10px]">Aprobó</span>
                    </div>
                    <p className="truncate">{carta.aprobadoPor ?? '—'}</p>
                  </div>
                </div>

                {carta.observaciones && (
                  <div className="rounded-md border border-border/50 bg-muted/20 p-3">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                      Observaciones
                    </p>
                    <p className="text-xs whitespace-pre-wrap">{carta.observaciones}</p>
                  </div>
                )}

                {/* === Acciones === */}
                {puedeModificar && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      size="sm" variant="outline"
                      onClick={() => setModalEditar(true)}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1.5" />
                      Editar
                    </Button>
                    <Button
                      size="sm" variant="outline"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => setModalEliminar(true)}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                      Eliminar
                    </Button>
                  </div>
                )}

                {/* === Tabla de ítems === */}
                <ItemsTable
                  carta={carta}
                  objetoObraId={objetoObraId}
                  esAdmin={esAdmin}
                  offline={offline}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* === Modal: Editar carta === */}
      <EditarCartaDialog
        open={modalEditar}
        onOpenChange={setModalEditar}
        carta={carta}
        cargando={actualizar.isPending}
        onGuardar={async (input) => {
          try {
            await actualizar.mutateAsync({
              id: carta.id,
              objetoObraId,
              ...input,
            })
            toast.success('Carta actualizada')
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
            <AlertDialogTitle>¿Eliminar carta límite?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará la carta de <strong>{espInfo.label}</strong>
              ({carta.codigo}) y todos sus {carta.items.length}{' '}
              {carta.items.length === 1 ? 'ítem' : 'ítems'} asociados.
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                try {
                  await eliminar.mutateAsync({ id: carta.id, objetoObraId })
                  toast.success('Carta eliminada')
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
    </motion.div>
  )
}

// ===================================================================
// Tabla de ítems de una carta
// ===================================================================

interface ItemsTableProps {
  carta: CartaLimiteDTO
  objetoObraId: string
  esAdmin: boolean
  offline: boolean
}

function ItemsTable({ carta, objetoObraId, esAdmin, offline }: ItemsTableProps) {
  const crearItem = useCrearItemCarta(objetoObraId)
  const actualizarItem = useActualizarItemCarta(objetoObraId)
  const eliminarItem = useEliminarItemCarta(objetoObraId)
  const puedeModificar = esAdmin && !offline

  const [nuevoItem, setNuevoItem] = useState({
    codigo: '',
    descripcion: '',
    unidad: 'm²',
    cantidad: '',
    precioUnit: '',
    observaciones: '',
  })
  const [showFormNuevo, setShowFormNuevo] = useState(false)
  const [itemEliminar, setItemEliminar] = useState<CartaLimiteItemDTO | null>(null)

  async function handleCrearItem() {
    const cantidad = parseFloat(nuevoItem.cantidad.replace(',', '.'))
    const precioUnit = parseFloat(nuevoItem.precioUnit.replace(',', '.'))
    if (isNaN(cantidad) || isNaN(precioUnit)) {
      toast.error('Cantidad y precio unitario deben ser números válidos')
      return
    }
    if (!nuevoItem.descripcion.trim()) {
      toast.error('La descripción es obligatoria')
      return
    }
    try {
      await crearItem.mutateAsync({
        cartaId: carta.id,
        codigo: nuevoItem.codigo || '—',
        descripcion: nuevoItem.descripcion,
        unidad: nuevoItem.unidad,
        cantidad,
        precioUnit,
        observaciones: nuevoItem.observaciones || null,
      })
      setNuevoItem({
        codigo: '', descripcion: '', unidad: 'm²',
        cantidad: '', precioUnit: '', observaciones: '',
      })
      setShowFormNuevo(false)
      toast.success('Ítem añadido')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error')
    }
  }

  return (
    <div className="rounded-lg border border-border/50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between bg-muted/30 px-3 py-2 border-b border-border/50">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5" />
          Partidas ({carta.items.length})
        </p>
        {puedeModificar && !showFormNuevo && (
          <Button
            size="sm" variant="ghost"
            className="h-7"
            onClick={() => setShowFormNuevo(true)}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Añadir partida
          </Button>
        )}
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/20 text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 text-left font-medium">Código</th>
              <th className="px-2 py-1.5 text-left font-medium min-w-[200px]">Descripción</th>
              <th className="px-2 py-1.5 text-center font-medium">Und.</th>
              <th className="px-2 py-1.5 text-right font-medium">Cant.</th>
              <th className="px-2 py-1.5 text-right font-medium">Precio Unit.</th>
              <th className="px-2 py-1.5 text-right font-medium">Valor Total</th>
              {puedeModificar && <th className="px-2 py-1.5"></th>}
            </tr>
          </thead>
          <tbody>
            {carta.items.length === 0 && !showFormNuevo ? (
              <tr>
                <td colSpan={puedeModificar ? 7 : 6} className="px-2 py-6 text-center text-muted-foreground">
                  No hay partidas. Añada la primera.
                </td>
              </tr>
            ) : (
              <>
                {carta.items.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    puedeModificar={puedeModificar}
                    onActualizar={async (datos) => {
                      try {
                        await actualizarItem.mutateAsync({
                          cartaId: carta.id,
                          itemId: item.id,
                          ...datos,
                        })
                      } catch (error) {
                        toast.error(
                          error instanceof Error ? error.message : 'Error',
                        )
                      }
                    }}
                    onEliminar={() => setItemEliminar(item)}
                  />
                ))}
              </>
            )}
            {showFormNuevo && (
              <tr className="bg-amber-500/5 border-t-2 border-amber-500/30">
                <td className="px-2 py-1.5">
                  <Input
                    value={nuevoItem.codigo}
                    onChange={(e) => setNuevoItem({ ...nuevoItem, codigo: e.target.value })}
                    placeholder="03.01.01"
                    className="h-8 text-xs font-mono"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={nuevoItem.descripcion}
                    onChange={(e) => setNuevoItem({ ...nuevoItem, descripcion: e.target.value })}
                    placeholder="Descripción de la partida"
                    className="h-8 text-xs"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Select
                    value={nuevoItem.unidad}
                    onValueChange={(v) => setNuevoItem({ ...nuevoItem, unidad: v })}
                  >
                    <SelectTrigger className="h-8 text-xs w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {['m²', 'm³', 'm', 'und', 'kg', 'h', 'jgo'].map((u) => (
                        <SelectItem key={u} value={u}>{u}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={nuevoItem.cantidad}
                    onChange={(e) => setNuevoItem({ ...nuevoItem, cantidad: e.target.value })}
                    placeholder="0.000"
                    className="h-8 text-xs text-right font-mono"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <Input
                    value={nuevoItem.precioUnit}
                    onChange={(e) => setNuevoItem({ ...nuevoItem, precioUnit: e.target.value })}
                    placeholder="0.00"
                    className="h-8 text-xs text-right font-mono"
                  />
                </td>
                <td className="px-2 py-1.5 text-right font-mono text-muted-foreground">
                  —
                </td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm" variant="ghost"
                      className="h-7 w-7 p-0 text-emerald-500"
                      onClick={handleCrearItem}
                      disabled={crearItem.isPending}
                    >
                      <Save className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm" variant="ghost"
                      className="h-7 w-7 p-0"
                      onClick={() => setShowFormNuevo(false)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
          {carta.items.length > 0 && (
            <tfoot>
              <tr className="bg-muted/30 font-medium">
                <td colSpan={5} className="px-2 py-1.5 text-right text-xs uppercase tracking-wide text-muted-foreground">
                  Total carta
                </td>
                <td className="px-2 py-1.5 text-right font-mono text-emerald-500">
                  {formatNumber(carta.valorTotalCalculado)}
                </td>
                {puedeModificar && <td></td>}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Confirmar eliminar item */}
      <AlertDialog open={!!itemEliminar} onOpenChange={() => setItemEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar partida?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará la partida <strong>{itemEliminar?.descripcion}</strong>
              ({itemEliminar?.codigo}) de la carta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!itemEliminar) return
                try {
                  await eliminarItem.mutateAsync({
                    cartaId: carta.id,
                    itemId: itemEliminar.id,
                  })
                  toast.success('Partida eliminada')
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
// Fila de un ítem (editable inline)
// ===================================================================

interface ItemRowProps {
  item: CartaLimiteItemDTO
  puedeModificar: boolean
  onActualizar: (datos: Record<string, unknown>) => Promise<void>
  onEliminar: () => void
}

function ItemRow({ item, puedeModificar, onActualizar, onEliminar }: ItemRowProps) {
  const [editando, setEditando] = useState(false)
  const [datos, setDatos] = useState({
    codigo: item.codigo,
    descripcion: item.descripcion,
    unidad: item.unidad,
    cantidad: String(item.cantidad),
    precioUnit: String(item.precioUnit),
  })

  async function guardar() {
    const cantidad = parseFloat(datos.cantidad.replace(',', '.'))
    const precioUnit = parseFloat(datos.precioUnit.replace(',', '.'))
    if (isNaN(cantidad) || isNaN(precioUnit)) {
      toast.error('Valores numéricos inválidos')
      return
    }
    await onActualizar({
      codigo: datos.codigo,
      descripcion: datos.descripcion,
      unidad: datos.unidad,
      cantidad,
      precioUnit,
    })
    setEditando(false)
  }

  function cancelar() {
    setDatos({
      codigo: item.codigo,
      descripcion: item.descripcion,
      unidad: item.unidad,
      cantidad: String(item.cantidad),
      precioUnit: String(item.precioUnit),
    })
    setEditando(false)
  }

  if (editando) {
    return (
      <tr className="bg-blue-500/5">
        <td className="px-2 py-1.5">
          <Input
            value={datos.codigo}
            onChange={(e) => setDatos({ ...datos, codigo: e.target.value })}
            className="h-8 text-xs font-mono"
          />
        </td>
        <td className="px-2 py-1.5">
          <Input
            value={datos.descripcion}
            onChange={(e) => setDatos({ ...datos, descripcion: e.target.value })}
            className="h-8 text-xs"
          />
        </td>
        <td className="px-2 py-1.5">
          <Select
            value={datos.unidad}
            onValueChange={(v) => setDatos({ ...datos, unidad: v })}
          >
            <SelectTrigger className="h-8 text-xs w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {['m²', 'm³', 'm', 'und', 'kg', 'h', 'jgo'].map((u) => (
                <SelectItem key={u} value={u}>{u}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </td>
        <td className="px-2 py-1.5">
          <Input
            value={datos.cantidad}
            onChange={(e) => setDatos({ ...datos, cantidad: e.target.value })}
            className="h-8 text-xs text-right font-mono"
          />
        </td>
        <td className="px-2 py-1.5">
          <Input
            value={datos.precioUnit}
            onChange={(e) => setDatos({ ...datos, precioUnit: e.target.value })}
            className="h-8 text-xs text-right font-mono"
          />
        </td>
        <td className="px-2 py-1.5 text-right font-mono text-muted-foreground">
          —
        </td>
        <td className="px-2 py-1.5">
          <div className="flex items-center gap-1">
            <Button
              size="sm" variant="ghost"
              className="h-7 w-7 p-0 text-emerald-500"
              onClick={guardar}
            >
              <Save className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm" variant="ghost"
              className="h-7 w-7 p-0"
              onClick={cancelar}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </td>
      </tr>
    )
  }

  return (
    <tr className="border-t border-border/30 hover:bg-muted/20">
      <td className="px-2 py-1.5 font-mono text-xs">{item.codigo}</td>
      <td className="px-2 py-1.5 text-xs">{item.descripcion}</td>
      <td className="px-2 py-1.5 text-center text-xs">{item.unidad}</td>
      <td className="px-2 py-1.5 text-right font-mono text-xs">{formatCantidad(item.cantidad)}</td>
      <td className="px-2 py-1.5 text-right font-mono text-xs">{formatNumber(item.precioUnit)}</td>
      <td className="px-2 py-1.5 text-right font-mono text-xs font-medium text-emerald-500">
        {formatNumber(item.valorTotal)}
      </td>
      {puedeModificar && (
        <td className="px-2 py-1.5">
          <div className="flex items-center gap-1 justify-end">
            <Button
              size="sm" variant="ghost"
              className="h-7 w-7 p-0"
              onClick={() => setEditando(true)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm" variant="ghost"
              className="h-7 w-7 p-0 text-destructive"
              onClick={onEliminar}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </td>
      )}
    </tr>
  )
}

// ===================================================================
// Diálogo: Crear carta
// ===================================================================

interface CrearCartaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  especialidadesDisponibles: EspecialidadCartaLimite[]
  cargando: boolean
  onCrear: (input: {
    especialidad: EspecialidadCartaLimite
    codigo: string
    titulo: string
    normaReferencia: string
    moneda: string
    elaboradoPor: string | null
    aprobadoPor: string | null
    observaciones: string | null
  }) => Promise<void>
}

function CrearCartaDialog({
  open, onOpenChange, especialidadesDisponibles, cargando, onCrear,
}: CrearCartaDialogProps) {
  const [especialidad, setEspecialidad] = useState<EspecialidadCartaLimite | ''>('')
  const [codigo, setCodigo] = useState('')
  const [titulo, setTitulo] = useState('')
  const [normaReferencia, setNormaReferencia] = useState('NC 1134:2012')
  const [moneda, setMoneda] = useState('CUP')
  const [elaboradoPor, setElaboradoPor] = useState('')
  const [aprobadoPor, setAprobadoPor] = useState('')
  const [observaciones, setObservaciones] = useState('')

  // Auto-rellenar al cambiar especialidad
  function onSelectEspecialidad(esp: EspecialidadCartaLimite) {
    setEspecialidad(esp)
    const info = getEspecialidadInfo(esp)
    if (!codigo) setCodigo(`CL-${info.codigo}-${String(Date.now()).slice(-4)}`)
    if (!titulo) setTitulo(`Carta Límite - ${info.label}`)
  }

  async function handleSubmit() {
    if (!especialidad) {
      toast.error('Seleccione una especialidad')
      return
    }
    if (!titulo.trim()) {
      toast.error('El título es obligatorio')
      return
    }
    await onCrear({
      especialidad,
      codigo: codigo || `CL-${getEspecialidadInfo(especialidad).codigo}-${String(Date.now()).slice(-4)}`,
      titulo: titulo.trim(),
      normaReferencia: normaReferencia || 'NC 1134:2012',
      moneda,
      elaboradoPor: elaboradoPor || null,
      aprobadoPor: aprobadoPor || null,
      observaciones: observaciones || null,
    })
    // Reset
    setEspecialidad(''); setCodigo(''); setTitulo('')
    setNormaReferencia('NC 1134:2012'); setMoneda('CUP')
    setElaboradoPor(''); setAprobadoPor(''); setObservaciones('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-amber-500" />
            Nueva Carta Límite
          </DialogTitle>
          <DialogDescription>
            Cree una carta límite por especialidad para definir los valores
            límite de gasto del objeto.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Especialidad */}
          <div className="space-y-2">
            <Label>Especialidad *</Label>
            <Select
              value={especialidad}
              onValueChange={(v) => onSelectEspecialidad(v as EspecialidadCartaLimite)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccione una especialidad" />
              </SelectTrigger>
              <SelectContent>
                {especialidadesDisponibles.map((esp) => {
                  const info = getEspecialidadInfo(esp)
                  return (
                    <SelectItem key={esp} value={esp}>
                      <span className="mr-2">{info.icon}</span>
                      {info.label}
                      <span className="text-xs text-muted-foreground ml-2">— {info.descripcion}</span>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Código</Label>
              <Input
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="CL-ARQ-001"
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label>Moneda</Label>
              <Select value={moneda} onValueChange={setMoneda}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CUP">CUP (Peso cubano)</SelectItem>
                  <SelectItem value="MLC">MLC (Divisa convertible)</SelectItem>
                  <SelectItem value="USD">USD (Dólar)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Título *</Label>
            <Input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Título descriptivo de la carta"
            />
          </div>

          <div className="space-y-2">
            <Label>Norma de referencia</Label>
            <Input
              value={normaReferencia}
              onChange={(e) => setNormaReferencia(e.target.value)}
              placeholder="NC 1134:2012"
              className="font-mono text-xs"
            />
            <p className="text-[11px] text-muted-foreground">
              Norma cubana aplicable. Por defecto: NC 1134:2012 (Sistema de normas para la inversión).
              También puede usar Resolución 153/2025 del MICONS u otra.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Elaborado por</Label>
              <Input
                value={elaboradoPor}
                onChange={(e) => setElaboradoPor(e.target.value)}
                placeholder="Nombre del especialista"
              />
            </div>
            <div className="space-y-2">
              <Label>Aprobado por</Label>
              <Input
                value={aprobadoPor}
                onChange={(e) => setAprobadoPor(e.target.value)}
                placeholder="Nombre del responsable"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Observaciones</Label>
            <Textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Notas adicionales sobre la carta..."
              className="text-xs"
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={cargando}>
            {cargando ? 'Creando...' : 'Crear carta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ===================================================================
// Diálogo: Editar carta
// ===================================================================

interface EditarCartaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  carta: CartaLimiteDTO
  cargando: boolean
  onGuardar: (input: {
    codigo: string
    titulo: string
    normaReferencia: string
    moneda: string
    fechaEmision: string | null
    elaboradoPor: string | null
    aprobadoPor: string | null
    estado: string
    observaciones: string | null
  }) => Promise<void>
}

function EditarCartaDialog({
  open, onOpenChange, carta, cargando, onGuardar,
}: EditarCartaDialogProps) {
  const [codigo, setCodigo] = useState(carta.codigo)
  const [titulo, setTitulo] = useState(carta.titulo)
  const [normaReferencia, setNormaReferencia] = useState(carta.normaReferencia)
  const [moneda, setMoneda] = useState(carta.moneda)
  const [fechaEmision, setFechaEmision] = useState(
    carta.fechaEmision ? carta.fechaEmision.split('T')[0] : '',
  )
  const [elaboradoPor, setElaboradoPor] = useState(carta.elaboradoPor ?? '')
  const [aprobadoPor, setAprobadoPor] = useState(carta.aprobadoPor ?? '')
  const [estado, setEstado] = useState(carta.estado)
  const [observaciones, setObservaciones] = useState(carta.observaciones ?? '')

  async function handleSubmit() {
    if (!titulo.trim()) {
      toast.error('El título es obligatorio')
      return
    }
    await onGuardar({
      codigo: codigo || carta.codigo,
      titulo: titulo.trim(),
      normaReferencia: normaReferencia || 'NC 1134:2012',
      moneda,
      fechaEmision: fechaEmision ? new Date(fechaEmision).toISOString() : null,
      elaboradoPor: elaboradoPor || null,
      aprobadoPor: aprobadoPor || null,
      estado,
      observaciones: observaciones || null,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5" />
            Editar Carta Límite
          </DialogTitle>
          <DialogDescription>
            {getEspecialidadInfo(carta.especialidad).label} — {carta.codigo}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Código</Label>
              <Input
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label>Estado</Label>
              <Select value={estado} onValueChange={setEstado}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ESTADOS_CARTA.map((e) => (
                    <SelectItem key={e.value} value={e.value}>
                      {e.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Título</Label>
            <Input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Norma de referencia</Label>
              <Input
                value={normaReferencia}
                onChange={(e) => setNormaReferencia(e.target.value)}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-2">
              <Label>Moneda</Label>
              <Select value={moneda} onValueChange={setMoneda}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CUP">CUP</SelectItem>
                  <SelectItem value="MLC">MLC</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Fecha de emisión</Label>
            <Input
              type="date"
              value={fechaEmision}
              onChange={(e) => setFechaEmision(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Elaborado por</Label>
              <Input
                value={elaboradoPor}
                onChange={(e) => setElaboradoPor(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Aprobado por</Label>
              <Input
                value={aprobadoPor}
                onChange={(e) => setAprobadoPor(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Observaciones</Label>
            <Textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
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
            {cargando ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
