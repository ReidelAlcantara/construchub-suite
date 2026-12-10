// ===================================================================
// COMPONENTE: InventarioPanel — gestión del inventario del almacén
// ===================================================================

'use client'

import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload, Search, Trash2, Loader2, Package, FileSpreadsheet,
  CheckCircle2, AlertCircle, Boxes, Download,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  useInventario, useImportarInventario, useEliminarInventarioItem, useVaciarInventario,
} from '@/presentation/viewmodels/almacen-inventario.viewmodel'
import { GradientText, GlowBadge } from '@/presentation/components/ui-futurista'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { toast } from 'sonner'

function formatCUP(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
}

export function InventarioPanel() {
  const { data: items = [], isLoading } = useInventario()
  const importar = useImportarInventario()
  const eliminarItem = useEliminarInventarioItem()
  const vaciar = useVaciarInventario()
  const { offline } = usePuedeEscribir()

  const [busqueda, setBusqueda] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [vaciarDialog, setVaciarDialog] = useState(false)
  const [resultadoImport, setResultadoImport] = useState<{
    creados: number; actualizados: number; totalProcesados: number; filasOmitidas: number
  } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const filtrados = items.filter((item) => {
    const q = busqueda.toLowerCase()
    return (
      item.referencia.toLowerCase().includes(q) ||
      item.descripcion.toLowerCase().includes(q) ||
      item.um.toLowerCase().includes(q)
    )
  })

  const manejarArchivo = async (archivo: File) => {
    if (!archivo.name.match(/\.(xlsx|xls|csv)$/i)) {
      toast.error('El archivo debe ser Excel (.xlsx, .xls) o CSV')
      return
    }

    try {
      const resultado = await importar.mutateAsync(archivo)
      setResultadoImport(resultado)
      toast.success(`Inventario importado: ${resultado.creados} nuevos, ${resultado.actualizados} actualizados`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al importar')
    }
  }

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    if (archivo) manejarArchivo(archivo)
    if (inputRef.current) inputRef.current.value = ''
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (offline) return
    const archivo = e.dataTransfer.files?.[0]
    if (archivo) manejarArchivo(archivo)
  }

  // Stats
  const totalItems = items.length
  const totalValor = items.reduce((s, i) => s + i.cantidad * i.costoMN, 0)
  const totalDisponible = items.reduce((s, i) => s + i.disponible, 0)
  const agotados = items.filter((i) => i.disponible <= 0).length

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
            <Boxes className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              Inventario del <GradientText>Almacén</GradientText>
            </h1>
            <p className="text-sm text-muted-foreground">
              {totalItems === 0 ? 'Importe su inventario desde Excel' : `${totalItems} item(s) registrado(s)`}
            </p>
          </div>
        </div>
        {totalItems > 0 && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                import('@/lib/export-excel').then(({ exportarExcelSimple }) => {
                  exportarExcelSimple(
                    'inventario',
                    'Inventario',
                    items.map((it) => ({
                      referencia: it.referencia,
                      descripcion: it.descripcion,
                      um: it.um,
                      cantidad: it.cantidad,
                      disponible: it.disponible,
                      costoMN: it.costoMN,
                    })),
                    [
                      { header: 'Referencia', key: 'referencia', width: 15 },
                      { header: 'Descripción', key: 'descripcion', width: 40 },
                      { header: 'UM', key: 'um', width: 8 },
                      { header: 'Cantidad', key: 'cantidad', format: 'number', width: 12 },
                      { header: 'Disponible', key: 'disponible', format: 'number', width: 12 },
                      { header: 'Costo MN', key: 'costoMN', format: 'currency', width: 14 },
                    ],
                  )
                  toast.success('Excel exportado')
                })
              }}
              title="Exportar inventario a Excel"
            >
              <Download className="mr-2 h-4 w-4" />
              Excel
            </Button>
            <Button
              variant="outline"
              className="text-destructive hover:text-destructive"
              disabled={offline || vaciar.isPending}
              onClick={() => setVaciarDialog(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Vaciar inventario
            </Button>
          </div>
        )}
      </motion.div>

      {/* Stats */}
      {totalItems > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="grid grid-cols-2 sm:grid-cols-4 gap-3"
        >
          <StatBox icon={<Package className="h-4 w-4" />} label="Items" value={String(totalItems)} color="primary" />
          <StatBox icon={<Boxes className="h-4 w-4" />} label="Disponible" value={formatNumber(totalDisponible)} color="accent" />
          <StatBox icon={<FileSpreadsheet className="h-4 w-4" />} label="Valor total" value={formatCUP(totalValor)} color="green" />
          <StatBox icon={<AlertCircle className="h-4 w-4" />} label="Agotados" value={String(agotados)} color={agotados > 0 ? 'red' : 'muted'} />
        </motion.div>
      )}

      {/* Zona de importación */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.15 }}
      >
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              <h3 className="font-display font-semibold">Importar desde Excel</h3>
            </div>

            <div
              onDrop={onDrop}
              onDragOver={(e) => { e.preventDefault(); if (!offline && !importar.isPending) setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onClick={() => !offline && !importar.isPending && inputRef.current?.click()}
              className={`relative rounded-xl border-2 border-dashed transition-all p-8 text-center cursor-pointer ${
                offline || importar.isPending
                  ? 'border-border/40 opacity-60 cursor-not-allowed'
                  : dragOver
                    ? 'border-primary bg-primary/5 scale-[1.01]'
                    : 'border-border hover:border-primary/50 hover:bg-muted/30'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={onInputChange}
                disabled={offline || importar.isPending}
                className="hidden"
              />

              {importar.isPending ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p className="text-sm font-medium text-primary">Importando...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Upload className="h-6 w-6 text-primary" />
                  </div>
                  <p className="text-sm font-medium">
                    Arrastre su archivo Excel aquí o haga clic
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Formatos: .xlsx, .xls, .csv
                  </p>
                </div>
              )}
            </div>

            {/* Columnas esperadas */}
            <div className="mt-4 pt-4 border-t border-border/30">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2">
                Columnas que se detectan automáticamente:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {['REFERENCIA', 'DESCRIPCION', 'UM', 'CANTIDAD', 'DISP.', 'COSTO MN'].map((col) => (
                  <Badge key={col} variant="outline" className="text-[10px] font-mono">
                    {col}
                  </Badge>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground/60 mt-2">
                El importador detecta las columnas por nombre, sin importar el orden.
                Acepta variaciones (ej: CÓDIGO = REFERENCIA, STOCK = DISP.).
              </p>
            </div>

            {/* Resultado de importación */}
            <AnimatePresence>
              {resultadoImport && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-4 rounded-xl bg-green-500/10 border border-green-500/20 p-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <span className="text-sm font-medium text-green-600 dark:text-green-400">
                      Importación completada
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">Nuevos</p>
                      <p className="font-bold text-green-600 dark:text-green-400">{resultadoImport.creados}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Actualizados</p>
                      <p className="font-bold text-blue-500">{resultadoImport.actualizados}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Procesados</p>
                      <p className="font-bold">{resultadoImport.totalProcesados}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Omitidos</p>
                      <p className="font-bold text-muted-foreground">{resultadoImport.filasOmitidas}</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </motion.div>

      {/* Búsqueda */}
      {totalItems > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por referencia, descripción..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {/* Lista de items */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : totalItems === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <Boxes className="h-16 w-16 mx-auto mb-4 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No hay items en el inventario. Importe un archivo Excel para comenzar.
            </p>
          </CardContent>
        </Card>
      ) : filtrados.length === 0 ? (
        <Card className="border-dashed border-2 border-border bg-card/30">
          <CardContent className="p-12 text-center">
            <p className="text-sm text-muted-foreground">
              No se encontraron items con "{busqueda}"
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="glass border-border/50">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-border/50 text-muted-foreground">
                    <th className="p-3 font-medium">Referencia</th>
                    <th className="p-3 font-medium">Descripción</th>
                    <th className="p-3 font-medium text-center">UM</th>
                    <th className="p-3 font-medium text-right">Cantidad</th>
                    <th className="p-3 font-medium text-right">Disponible</th>
                    <th className="p-3 font-medium text-right">Costo MN</th>
                    <th className="p-3 font-medium text-right">Valor</th>
                    <th className="p-3 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((item, idx) => {
                    const valorTotal = item.cantidad * item.costoMN
                    const agotado = item.disponible <= 0
                    const bajoStock = item.disponible > 0 && item.disponible < item.cantidad * 0.2
                    return (
                      <tr
                        key={item.id}
                        className="border-b border-border/20 hover:bg-muted/20"
                      >
                        <td className="p-3 font-mono font-medium">{item.referencia}</td>
                        <td className="p-3">
                          <p className="truncate max-w-[300px]" title={item.descripcion}>{item.descripcion}</p>
                        </td>
                        <td className="p-3 text-center">
                          <Badge variant="outline" className="text-[10px]">{item.um}</Badge>
                        </td>
                        <td className="p-3 text-right font-mono">{formatNumber(item.cantidad)}</td>
                        <td className="p-3 text-right font-mono">
                          <span className={agotado ? 'text-destructive font-bold' : bajoStock ? 'text-amber-500 font-bold' : ''}>
                            {formatNumber(item.disponible)}
                          </span>
                          {agotado && <span className="ml-1 text-[10px] text-destructive">●</span>}
                          {bajoStock && !agotado && <span className="ml-1 text-[10px] text-amber-500">●</span>}
                        </td>
                        <td className="p-3 text-right font-mono">{formatCUP(item.costoMN)}</td>
                        <td className="p-3 text-right font-mono font-semibold">{formatCUP(valorTotal)}</td>
                        <td className="p-3">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            disabled={offline || eliminarItem.isPending}
                            onClick={() => {
                              eliminarItem.mutateAsync(item.id)
                                .then(() => toast.success('Item eliminado'))
                                .catch(() => toast.error('Error al eliminar'))
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-border/50 font-semibold">
                    <td colSpan={5} className="p-3 text-right">TOTALES</td>
                    <td className="p-3 text-right font-mono">{formatCUP(items.reduce((s, i) => s + i.costoMN, 0))}</td>
                    <td className="p-3 text-right font-mono text-primary">{formatCUP(totalValor)}</td>
                    <td className="p-3"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Diálogo vaciar inventario */}
      <AlertDialog open={vaciarDialog} onOpenChange={setVaciarDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              ¿Vaciar todo el inventario?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminarán los <strong>{totalItems}</strong> items del inventario.
              <br /><br />
              <span className="text-destructive font-medium">
                ⚠ Esta acción es irreversible.
              </span>{' '}
              Una vez eliminados, no se podrán recuperar.
              Las cantidades descontadas en vales existentes no se verán afectadas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                try {
                  await vaciar.mutateAsync()
                  toast.success('Inventario vaciado')
                  setVaciarDialog(false)
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : 'Error')
                }
              }}
            >
              Sí, vaciar todo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// === Subcomponentes ===

function StatBox({
  icon, label, value, color,
}: {
  icon: React.ReactNode
  label: string
  value: string
  color: 'primary' | 'accent' | 'green' | 'red' | 'muted'
}) {
  const colorMap = {
    primary: 'text-primary bg-primary/5 border-primary/20',
    accent: 'text-accent bg-accent/5 border-accent/20',
    green: 'text-green-500 bg-green-500/5 border-green-500/20',
    red: 'text-destructive bg-destructive/5 border-destructive/20',
    muted: 'text-muted-foreground bg-muted/20 border-border',
  }
  return (
    <div className={`rounded-xl border px-4 py-3 ${colorMap[color]}`}>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className="text-base font-display font-bold font-mono truncate">{value}</p>
    </div>
  )
}
