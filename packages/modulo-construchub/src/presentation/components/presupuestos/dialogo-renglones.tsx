// ===================================================================
// COMPONENTE: DialogoRenglones — renglones oficiales del presupuesto
// (F-E.2 · FD-4)
// ===================================================================
// «Los renglones oficiales rellenan PresupuestoObra/ModeloPrecons3 sin
// digitar precios»: buscador del catálogo PRECONS III vigente + lista
// de renglones capturados con su precio oficial y su base. El precio
// NUNCA se edita; la cantidad sí. Solo se renderiza cuando FD-4 está
// habilitado en el despliegue (bandera por flujo).
// ===================================================================

'use client'

import { useState } from 'react'
import { Search, Loader2, TableProperties, Plus, Trash2, Pencil, Check, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { formatCUP } from '../../../lib/format'
import { toast } from 'sonner'
import { fdHabilitado } from '../../../flags'
import {
  useRenglonesPresupuesto,
  useAgregarRenglonPresupuesto,
  useActualizarRenglonPresupuesto,
  useEliminarRenglonPresupuesto,
  useBuscarRenglonesOficiales,
  type RenglonPresupuesto,
} from '../../viewmodels/renglones-presupuesto.viewmodel'

interface DialogoRenglonesProps {
  presupuesto: {
    id: string
    numeroContrato: string | null
    obra: { nombre: string }
  } | null
  onOpenChange: (open: boolean) => void
}

export function DialogoRenglones({ presupuesto, onOpenChange }: DialogoRenglonesProps) {
  const abierto = !!presupuesto && fdHabilitado('FD-4')
  const id = presupuesto?.id ?? ''
  const { data, isLoading, error } = useRenglonesPresupuesto(abierto ? id : null)
  const agregar = useAgregarRenglonPresupuesto(abierto ? id : null)
  const actualizar = useActualizarRenglonPresupuesto(abierto ? id : null)
  const eliminar = useEliminarRenglonPresupuesto(abierto ? id : null)

  const [busqueda, setBusqueda] = useState('')
  const resultados = useBuscarRenglonesOficiales(abierto ? busqueda : '')
  const [anadiendo, setAnadiendo] = useState<string | null>(null)
  const [cantidadNueva, setCantidadNueva] = useState('1')
  const [editando, setEditando] = useState<string | null>(null)
  const [cantidadEdit, setCantidadEdit] = useState('')

  const renglones: RenglonPresupuesto[] = data?.renglones ?? []
  const total = data?.total ?? 0

  function anadir(codigo: string, descripcion: string) {
    const cantidad = Number(cantidadNueva)
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      toast.error('La cantidad debe ser un número mayor que cero')
      return
    }
    agregar.mutate(
      { codigo, cantidad },
      {
        onSuccess: () => toast.success(`Renglón ${codigo} añadido (${descripcion})`),
        onError: (e) => toast.error((e as Error).message),
      },
    )
    setAnadiendo(null)
    setCantidadNueva('1')
  }

  return (
    <Dialog open={abierto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TableProperties className="h-5 w-5 text-primary" />
            Renglones oficiales del presupuesto
          </DialogTitle>
          <DialogDescription>
            {presupuesto
              ? `${presupuesto.obra.nombre}${presupuesto.numeroContrato ? ` · contrato ${presupuesto.numeroContrato}` : ''} — el precio llega del PRECONS vigente, sin digitar (FD-4).`
              : ''}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {(error as Error).message}
          </p>
        )}

        {/* Buscador oficial (FD-4) */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar renglón oficial: código (010101…) o texto («excavación»)"
              className="pl-9"
              aria-label="Buscar renglón oficial"
            />
          </div>

          {busqueda.trim().length >= 2 && (
            <div className="max-h-56 overflow-y-auto rounded-lg border border-border divide-y divide-border/50">
              {resultados.isLoading && (
                <p className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" /> Buscando…
                </p>
              )}
              {resultados.data && !resultados.data.disponible && (
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  {resultados.data.mensaje ?? 'Catálogo PRECONS no disponible en esta base.'}
                </p>
              )}
              {resultados.data?.renglones.length === 0 && !resultados.isLoading && (
                <p className="px-3 py-2 text-xs text-muted-foreground">
                  Sin resultados para «{busqueda}».
                </p>
              )}
              {resultados.data?.renglones.slice(0, 12).map((r) => (
                <div key={r.codigo} className="flex items-center gap-2 px-3 py-2">
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {r.codigo}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs" title={r.descripcion}>
                    {r.descripcion}
                    {r.unidad && <span className="text-muted-foreground"> · {r.unidad}</span>}
                  </span>
                  <span className="text-xs tabular-nums font-medium">
                    {formatCUP(r.total ?? 0)}
                  </span>
                  {anadiendo === r.codigo ? (
                    <span className="flex items-center gap-1">
                      <Input
                        className="h-7 w-20"
                        value={cantidadNueva}
                        onChange={(e) => setCantidadNueva(e.target.value)}
                        aria-label={`Cantidad de ${r.codigo}`}
                        inputMode="decimal"
                      />
                      <Button
                        size="sm"
                        className="h-7 px-2"
                        onClick={() => anadir(r.codigo, r.descripcion)}
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2"
                        onClick={() => setAnadiendo(null)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      title="Añadir al presupuesto"
                      onClick={() => {
                        setAnadiendo(r.codigo)
                        setCantidadNueva('1')
                      }}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
              {resultados.data?.versionBaseVigente && (
                <p className="px-3 py-1.5 text-[10px] text-muted-foreground">
                  Base PRECONS vigente: v{resultados.data.versionBaseVigente}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Renglones capturados */}
        <div className="rounded-lg border border-border overflow-hidden">
          {isLoading ? (
            <p className="p-3 text-xs text-muted-foreground">Cargando renglones…</p>
          ) : renglones.length === 0 ? (
            <p className="p-3 text-xs text-muted-foreground">
              Sin renglones todavía: busque arriba y añada con el botón +.
            </p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Código</th>
                  <th className="px-3 py-2 font-medium">Descripción</th>
                  <th className="px-3 py-2 font-medium text-right">Cant.</th>
                  <th className="px-3 py-2 font-medium text-right">Precio oficial</th>
                  <th className="px-3 py-2 font-medium text-right">Importe</th>
                  <th className="px-3 py-2 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {renglones.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-mono font-semibold tabular-nums">{r.codigo}</td>
                    <td className="max-w-52 truncate px-3 py-2" title={r.descripcion}>
                      {r.descripcion}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {editando === r.id ? (
                        <Input
                          className="ml-auto h-7 w-20 text-right"
                          value={cantidadEdit}
                          onChange={(e) => setCantidadEdit(e.target.value)}
                          aria-label="Nueva cantidad"
                          inputMode="decimal"
                        />
                      ) : (
                        r.cantidad
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.precioOficial.toFixed(4)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium">
                      {formatCUP(r.importe)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        {editando === r.id ? (
                          <>
                            <Button
                              size="sm"
                              className="h-7 px-2"
                              onClick={() => {
                                const c = Number(cantidadEdit)
                                if (!Number.isFinite(c) || c <= 0) {
                                  toast.error('Cantidad inválida')
                                  return
                                }
                                actualizar.mutate(
                                  { renglonId: r.id, cantidad: c },
                                  {
                                    onSuccess: () => {
                                      toast.success('Cantidad actualizada')
                                      setEditando(null)
                                    },
                                    onError: (e) => toast.error((e as Error).message),
                                  },
                                )
                              }}
                            >
                              <Check className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2"
                              onClick={() => setEditando(null)}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2"
                              title="Editar cantidad"
                              onClick={() => {
                                setEditando(r.id)
                                setCantidadEdit(String(r.cantidad))
                              }}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-destructive hover:text-destructive"
                              title="Quitar renglón"
                              onClick={() =>
                                eliminar.mutate(r.id, {
                                  onSuccess: () => toast.success('Renglón quitado'),
                                  onError: (e) => toast.error((e as Error).message),
                                })
                              }
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t bg-muted/40">
                  <td colSpan={4} className="px-3 py-2 text-right font-semibold">
                    Total de renglones
                  </td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums">
                    {formatCUP(total)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
