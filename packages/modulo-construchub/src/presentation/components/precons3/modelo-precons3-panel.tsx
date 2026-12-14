// ===================================================================
// COMPONENTE: ModeloPrecons3Panel — modelo PRECONS 3 por objeto
// ===================================================================
// Muestra la tabla de 19 filas del modelo PRECONS 3 (Resolución
// 153/2025 de Cuba) vinculado a un objeto de obra.
//
// Permite:
//   - Importar desde Excel
//   - Editar manualmente
//   - Validar que el total (fila 19) coincida con el valor contratado
//   - Manejar suplementos (SUPLEMENTO_1..4)
// ===================================================================

'use client'

import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  Upload, Save, Loader2, Trash2, Calculator, FileSpreadsheet,
  CheckCircle2, AlertTriangle, Download, Pencil, X, ChevronDown,
} from 'lucide-react'
import { Card, CardContent } from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Badge } from '../../../components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../../../components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '../../../components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '../../../components/ui/alert-dialog'
import {
  useModelosPrecons3, useGuardarModeloPrecons3, useImportarPrecons3,
  useEliminarModeloPrecons3, FILAS_PRECONS3,
  type ModeloPrecons3Item, type TipoModeloPrecons3,
} from '../../viewmodels/precons3.viewmodel'
import { GradientText, GlowBadge } from '../ui-futurista'
import { toast } from 'sonner'
import { cn } from '../../../lib/utils'

function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

const TIPO_LABELS: Record<TipoModeloPrecons3, string> = {
  CONTRATO_INICIAL: 'Contrato Inicial',
  SUPLEMENTO_1: 'Suplemento 1',
  SUPLEMENTO_2: 'Suplemento 2',
  SUPLEMENTO_3: 'Suplemento 3',
  SUPLEMENTO_4: 'Suplemento 4',
}

const FILA_TIPO_STYLES: Record<string, string> = {
  directo: 'text-foreground',
  subtotal: 'text-primary font-bold bg-primary/5',
  indirecto: 'text-foreground',
  margen: 'text-accent font-semibold',
  impuesto: 'text-muted-foreground',
  varios: 'text-muted-foreground',
  total: 'text-primary font-bold text-base bg-primary/10 border-y-2 border-primary/30',
}

interface ModeloPrecons3PanelProps {
  objetoObraId: string
  valorContratado: number | null
  suplementos: {
    suplemento1?: number | null
    suplemento2?: number | null
    suplemento3?: number | null
    suplemento4?: number | null
  }
}

export function ModeloPrecons3Panel({
  objetoObraId, valorContratado, suplementos,
}: ModeloPrecons3PanelProps) {
  const { data: modelos = [], isLoading } = useModelosPrecons3(objetoObraId)
  const guardar = useGuardarModeloPrecons3()
  const importar = useImportarPrecons3()
  const eliminar = useEliminarModeloPrecons3()

  const [tipoSeleccionado, setTipoSeleccionado] = useState<TipoModeloPrecons3>('CONTRATO_INICIAL')
  const [editando, setEditando] = useState(false)
  const [modalImportar, setModalImportar] = useState(false)
  const [eliminarTarget, setEliminarTarget] = useState<ModeloPrecons3Item | null>(null)
  const [filasEdit, setFilasEdit] = useState<Record<string, number | null>>({})

  const modeloActual = modelos.find((m) => m.tipo === tipoSeleccionado)

  // Valor esperado según el tipo
  const valorEsperado = tipoSeleccionado === 'CONTRATO_INICIAL'
    ? (valorContratado ?? null)
    : (suplementos[`suplemento${tipoSeleccionado.split('_')[1]}` as keyof typeof suplementos] ?? null)

  // Total de la fila 19
  const totalFila22 = modeloActual?.filas?.fila22 ?? filasEdit.fila22 ?? null

  // Validación: ¿coincide la fila 22 con el valor contratado?
  const coincide = totalFila22 !== null && valorEsperado !== null && Math.abs(totalFila22 - valorEsperado) < 0.01

  const handleEditar = () => {
    if (modeloActual) {
      setFilasEdit({ ...modeloActual.filas })
    } else {
      setFilasEdit({})
    }
    setEditando(true)
  }

  const handleGuardar = async () => {
    try {
      await guardar.mutateAsync({
        objetoObraId,
        tipo: tipoSeleccionado,
        filas: filasEdit,
      })
      toast.success('Modelo PRECONS 3 guardado correctamente')
      setEditando(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar')
    }
  }

  const handleImportar = async (archivo: File, tipo: TipoModeloPrecons3) => {
    try {
      const resultado = await importar.mutateAsync({ archivo, objetoObraId, tipo })
      toast.success(`Modelo importado: ${resultado.filasDetectadas} filas detectadas`)
      setModalImportar(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al importar')
    }
  }

  const handleEliminar = async () => {
    if (!eliminarTarget) return
    try {
      await eliminar.mutateAsync(eliminarTarget.id)
      toast.success('Modelo eliminado')
      setEliminarTarget(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error')
    }
  }

  const getValorFila = (num: number): number | null => {
    const key = `fila${num}`
    if (editando) return filasEdit[key] ?? null
    return modeloActual?.filas?.[key] ?? null
  }

  const setValorFila = (num: number, valor: string) => {
    const key = `fila${num}`
    const numVal = valor === '' ? null : parseFloat(valor.replace(/[,\s]/g, ''))
    setFilasEdit((prev) => ({ ...prev, [key]: Number.isNaN(numVal as number) ? null : numVal }))
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 flex items-center justify-center">
            <Calculator className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold">
              Modelo <GradientText>PRECONS 3</GradientText>
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Resolución 153/2025 · 19 filas · Cálculo de precio de construcción y montaje
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Selector de tipo */}
          <Select value={tipoSeleccionado} onValueChange={(v) => { setTipoSeleccionado(v as TipoModeloPrecons3); setEditando(false) }}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(TIPO_LABELS).map(([value, label]) => {
                const existe = modelos.find((m) => m.tipo === value)
                const suplementoVal = value !== 'CONTRATO_INICIAL'
                  ? suplementos[`suplemento${value.split('_')[1]}` as keyof typeof suplementos]
                  : null
                const disabled = value !== 'CONTRATO_INICIAL' && !suplementoVal
                return (
                  <SelectItem key={value} value={value} disabled={disabled}>
                    <span className="flex items-center gap-2">
                      {label}
                      {existe && <CheckCircle2 className="h-3 w-3 text-green-500" />}
                      {disabled && <span className="text-[10px] text-muted-foreground">(sin suplemento)</span>}
                    </span>
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>

          {/* Importar */}
          <Button variant="outline" size="sm" onClick={() => setModalImportar(true)} disabled={editando}>
            <Upload className="mr-1 h-3.5 w-3.5" />
            Importar
          </Button>
        </div>
      </div>

      {/* Validación */}
      {totalFila22 !== null && valorEsperado !== null && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2 text-sm border',
            coincide
              ? 'bg-green-500/10 border-green-500/20 text-green-600 dark:text-green-400'
              : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
          )}
        >
          {coincide ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          <span>
            {coincide
              ? `✓ El total PRECONS 3 (fila 22: ${formatCUP(totalFila22)}) coincide con el valor contratado (${formatCUP(valorEsperado)})`
              : `⚠ El total PRECONS 3 (fila 22: ${formatCUP(totalFila22)}) NO coincide con el valor contratado (${formatCUP(valorEsperado)}). Diferencia: ${formatCUP(Math.abs(totalFila22 - valorEsperado))}`
            }
          </span>
        </motion.div>
      )}

      {/* Tabla de 19 filas */}
      <Card className="glass border-border/50">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-border/50 text-muted-foreground">
                    <th className="p-3 font-medium w-12">Fila</th>
                    <th className="p-3 font-medium">Componente</th>
                    <th className="p-3 font-medium text-right w-48">Valor (CUP)</th>
                    {editando && <th className="p-3 w-10"></th>}
                  </tr>
                </thead>
                <tbody>
                  {FILAS_PRECONS3.map((fila) => {
                    const valor = getValorFila(fila.num)
                    const style = FILA_TIPO_STYLES[fila.tipo] || ''
                    return (
                      <tr
                        key={fila.num}
                        className={cn(
                          'border-b border-border/20 hover:bg-muted/10',
                          fila.tipo === 'subtotal' && 'bg-primary/5',
                          fila.tipo === 'total' && 'bg-primary/10 font-bold',
                        )}
                      >
                        <td className="p-3 text-center font-mono text-muted-foreground">{fila.num}</td>
                        <td className="p-3">
                          <span className={cn('text-xs', style)}>{fila.label}</span>
                          {fila.tipo === 'subtotal' && (
                            <Badge variant="outline" className="ml-2 text-[9px]">Subtotal</Badge>
                          )}
                          {fila.tipo === 'total' && (
                            <GlowBadge variant="success" className="ml-2 text-[9px]">TOTAL</GlowBadge>
                          )}
                        </td>
                        <td className={cn('p-3 text-right font-mono', style)}>
                          {editando && fila.tipo !== 'subtotal' && fila.tipo !== 'total' ? (
                            <Input
                              type="text"
                              value={valor !== null ? String(valor) : ''}
                              onChange={(e) => setValorFila(fila.num, e.target.value)}
                              placeholder="0.00"
                              inputMode="decimal"
                              className="h-7 text-right text-xs"
                            />
                          ) : (
                            formatCUP(valor)
                          )}
                        </td>
                        {editando && <td className="p-3"></td>}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Acciones */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground">
          {modeloActual
            ? `Actualizado: ${new Date(modeloActual.updatedAt).toLocaleDateString('es-CU')}`
            : 'No hay modelo creado para este tipo'
          }
        </div>
        <div className="flex items-center gap-2">
          {modeloActual && !editando && (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive"
              onClick={() => setEliminarTarget(modeloActual)}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Eliminar
            </Button>
          )}
          {editando ? (
            <>
              <Button variant="outline" size="sm" onClick={() => { setEditando(false); setFilasEdit({}) }}>
                <X className="mr-1 h-3.5 w-3.5" />
                Cancelar
              </Button>
              <Button
                size="sm"
                className="bg-gradient-to-r from-primary to-accent text-primary-foreground"
                onClick={handleGuardar}
                disabled={guardar.isPending}
              >
                {guardar.isPending ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />}
                Guardar
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={handleEditar}>
              <Pencil className="mr-1 h-3.5 w-3.5" />
              {modeloActual ? 'Editar' : 'Crear manualmente'}
            </Button>
          )}
        </div>
      </div>

      {/* Modal importar */}
      <ImportarPrecons3Dialog
        open={modalImportar}
        onOpenChange={setModalImportar}
        onImportar={handleImportar}
        cargando={importar.isPending}
        tipoDefault={tipoSeleccionado}
        suplementos={suplementos}
      />

      {/* Confirmar eliminación */}
      <AlertDialog open={!!eliminarTarget} onOpenChange={(open) => !open && setEliminarTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              ¿Eliminar modelo PRECONS 3?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente el modelo de {eliminarTarget ? TIPO_LABELS[eliminarTarget.tipo] : ''}.
              <br /><br />
              <span className="text-destructive font-medium">⚠ Esta acción es irreversible.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleEliminar}>
              Sí, eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ===================================================================
// Subcomponente: Modal importar
// ===================================================================

function ImportarPrecons3Dialog({
  open, onOpenChange, onImportar, cargando, tipoDefault, suplementos,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImportar: (archivo: File, tipo: TipoModeloPrecons3) => void
  cargando: boolean
  tipoDefault: TipoModeloPrecons3
  suplementos: Record<string, number | null | undefined>
}) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [tipo, setTipo] = useState<TipoModeloPrecons3>(tipoDefault)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleImportar = () => {
    if (!archivo) return
    onImportar(archivo, tipo)
    setArchivo(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            Importar Modelo PRECONS 3
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs">Tipo de modelo</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoModeloPrecons3)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(TIPO_LABELS).map(([value, label]) => {
                  const suplementoVal = value !== 'CONTRATO_INICIAL'
                    ? suplementos[`suplemento${value.split('_')[1]}`]
                    : null
                  const disabled = value !== 'CONTRATO_INICIAL' && !suplementoVal
                  return (
                    <SelectItem key={value} value={value} disabled={disabled}>
                      {label}
                      {disabled && ' (sin suplemento)'}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </div>

          <div
            onClick={() => inputRef.current?.click()}
            className="rounded-xl border-2 border-dashed border-border hover:border-primary/50 hover:bg-muted/30 transition-all p-6 text-center cursor-pointer"
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) setArchivo(f)
              }}
              className="hidden"
            />
            {archivo ? (
              <div className="flex items-center gap-2 justify-center">
                <FileSpreadsheet className="h-5 w-5 text-primary" />
                <span className="text-xs font-medium">{archivo.name}</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <Upload className="h-6 w-6 text-muted-foreground" />
                <p className="text-xs">Arrastre o haga clic para seleccionar Excel</p>
                <p className="text-[10px] text-muted-foreground">.xlsx, .xls, .csv</p>
              </div>
            )}
          </div>

          <div className="text-[10px] text-muted-foreground/60 bg-muted/20 rounded-lg p-3">
            <p className="font-medium mb-1">Formato esperado:</p>
            <p>El Excel debe tener columnas identificables como "Fila 1", "Fila 2", ... "Fila 19"</p>
            <p className="mt-1">o simplemente "F1", "F2", ... "F19".</p>
            <p className="mt-1">El importador detecta las columnas automáticamente.</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
            Cancelar
          </Button>
          <Button
            className="bg-gradient-to-r from-primary to-accent text-primary-foreground"
            onClick={handleImportar}
            disabled={cargando || !archivo}
          >
            {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Importar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
