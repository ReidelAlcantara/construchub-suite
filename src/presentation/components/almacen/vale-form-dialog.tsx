// ===================================================================
// COMPONENTE: Formulario de Vale de Salida (crear/editar)
// ===================================================================
// Sprint 3 · Capa 4 — migrado al kit estándar: secciones y campos con
// CampoFormulario/SeccionFormulario, errores inline (fecha, obra y
// cantidades por material, antes solo se deshabilitaba el botón),
// total con tipografía tabular (Monto) y PieFormulario.
// ===================================================================

'use client'

import { useState, useMemo } from 'react'
import { Calendar, FileText, Package, Search, Plus, Trash2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  CampoFormulario,
  DialogoFormulario,
  PieFormulario,
  SeccionFormulario,
} from '@/presentation/components/compartidos/formulario'
import { Monto } from '@/presentation/components/compartidos/monto'
import { useErroresFormulario } from '@/presentation/components/compartidos/use-errores'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import { useObjetosObra } from '@/presentation/viewmodels/objetos.viewmodel'
import { useConfiguracionPorTipo } from '@/presentation/viewmodels/configuracion.viewmodel'
import { useInventario } from '@/presentation/viewmodels/almacen-inventario.viewmodel'
import type { EstadoDocumento } from '@/domain/types'
import { fechaHoyLocal } from '@/lib/format'
import { cn } from '@/lib/utils'

interface ValeFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    fecha: string
    observaciones?: string
    clienteId?: string
    entregadoAId?: string
    solicitadoPorId?: string
    elaboradoPorId?: string
    aprobadoPorId?: string
    obraId: string
    objetoObraId?: string
    estado?: EstadoDocumento
    materiales?: Array<{
      referencia: string
      descripcion: string
      um: string
      cantidad: number
      costoMN: number
    }>
  }) => Promise<void>
  cargando: boolean
  valeInicial?: {
    id: string
    fecha: string
    observaciones: string | null
    clienteId: string | null
    entregadoAId: string | null
    solicitadoPorId: string | null
    elaboradoPorId: string | null
    aprobadoPorId: string | null
    obraId: string
    objetoObraId: string | null
    estado: EstadoDocumento
  } | null
}

export function ValeFormDialog(props: ValeFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <DialogoFormulario
      open={open}
      onOpenChange={onOpenChange}
      anchura="amplio"
      titulo={props.valeInicial ? 'Editar Vale de Salida' : 'Nuevo Vale de Salida'}
      descripcion="Complete la información general del vale y seleccione los suministros del inventario que se descontarán automáticamente."
      icono={<FileText className="h-5 w-5 text-primary" />}
    >
      {open && (
        <ValeFormContent
          key={`vale-${props.valeInicial?.id ?? 'new'}`}
          {...props}
        />
      )}
    </DialogoFormulario>
  )
}

function ValeFormContent({
  onGuardar,
  cargando,
  valeInicial,
  onOpenChange,
}: ValeFormDialogProps) {
  const [fecha, setFecha] = useState(
    valeInicial?.fecha
      ? new Date(valeInicial.fecha).toISOString().slice(0, 10)
      : fechaHoyLocal(),
  )
  const [observaciones, setObservaciones] = useState(valeInicial?.observaciones ?? '')
  const [clienteId, setClienteId] = useState(valeInicial?.clienteId ?? '')
  const [entregadoAId, setEntregadoAId] = useState(valeInicial?.entregadoAId ?? '')
  const [solicitadoPorId, setSolicitadoPorId] = useState(valeInicial?.solicitadoPorId ?? '')
  const [elaboradoPorId, setElaboradoPorId] = useState(valeInicial?.elaboradoPorId ?? '')
  const [aprobadoPorId, setAprobadoPorId] = useState(valeInicial?.aprobadoPorId ?? '')
  const [obraId, setObraId] = useState(valeInicial?.obraId ?? '')
  const [objetoObraId, setObjetoObraId] = useState(valeInicial?.objetoObraId ?? '')

  // === Estado de materiales seleccionados desde inventario ===
  const [materialesSel, setMaterialesSel] = useState<Array<{
    referencia: string
    descripcion: string
    um: string
    cantidad: number
    costoMN: number
    disponible: number
  }>>([])
  const [busquedaInv, setBusquedaInv] = useState('')

  const { errores, validar, limpiar } = useErroresFormulario()

  const { data: obras = [] } = useObras()
  const { data: objetosObra = [] } = useObjetosObra(obraId || null)
  const { data: clientes = [] } = useConfiguracionPorTipo('CLIENTE')
  const { data: entregadosA = [] } = useConfiguracionPorTipo('ENTREGADO_A')
  const { data: solicitadoPor = [] } = useConfiguracionPorTipo('SOLICITADO_POR')
  const { data: elaboradoPor = [] } = useConfiguracionPorTipo('ELABORADO_POR')
  const { data: aprobadoPor = [] } = useConfiguracionPorTipo('APROBADO_POR')
  const { data: inventario = [] } = useInventario()

  // Filtrar inventario por búsqueda y excluir ya seleccionados
  const inventarioFiltrado = useMemo(() => {
    const refsSeleccionadas = new Set(materialesSel.map((m) => m.referencia))
    const q = busquedaInv.toLowerCase()
    return inventario
      .filter((item) => item.disponible > 0)
      .filter((item) => !refsSeleccionadas.has(item.referencia))
      .filter((item) =>
        !q ||
        item.referencia.toLowerCase().includes(q) ||
        item.descripcion.toLowerCase().includes(q)
      )
      .slice(0, 20)
  }, [inventario, busquedaInv, materialesSel])

  const totalMateriales = materialesSel.reduce((s, m) => s + m.cantidad * m.costoMN, 0)

  // Primer material inválido (para el foco al enviar)
  const primerMaterialInvalido = useMemo(() => {
    for (let i = 0; i < materialesSel.length; i++) {
      const m = materialesSel[i]
      if (m.cantidad <= 0 || m.cantidad > m.disponible) return i
    }
    return -1
  }, [materialesSel])

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()

    const esValido = validar([
      {
        campo: 'fecha',
        id: 'vale-fecha',
        error:
          !fecha
            ? 'Seleccione la fecha del vale.'
            : undefined,
      },
      {
        campo: 'obraId',
        id: 'vale-obra',
        error:
          !obraId
            ? 'Seleccione la obra destino.'
            : undefined,
      },
      {
        campo: 'materiales',
        id: primerMaterialInvalido >= 0 ? `vale-mat-${primerMaterialInvalido}` : undefined,
        error:
          primerMaterialInvalido >= 0
            ? 'Revise las cantidades marcadas: deben ser mayores que 0 y no exceder el disponible.'
            : undefined,
      },
    ])
    if (!esValido) return

    await onGuardar({
      fecha,
      observaciones: observaciones.trim() || undefined,
      clienteId: clienteId || undefined,
      entregadoAId: entregadoAId || undefined,
      solicitadoPorId: solicitadoPorId || undefined,
      elaboradoPorId: elaboradoPorId || undefined,
      aprobadoPorId: aprobadoPorId || undefined,
      obraId,
      objetoObraId: objetoObraId || undefined,
      materiales: materialesSel.length > 0
        ? materialesSel.map((m) => ({
            referencia: m.referencia,
            descripcion: m.descripcion,
            um: m.um,
            cantidad: m.cantidad,
            costoMN: m.costoMN,
          }))
        : undefined,
    })
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Sección 1: Información general */}
        <SeccionFormulario titulo="Información general" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CampoFormulario
            id="vale-fecha"
            etiqueta="Fecha del vale"
            requerido
            error={errores.fecha}
          >
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                id="vale-fecha"
                type="date"
                value={fecha}
                onChange={(e) => {
                  setFecha(e.target.value)
                  limpiar('fecha')
                }}
                className="pl-9"
              />
            </div>
          </CampoFormulario>

          <CampoFormulario id="vale-cliente" etiqueta="Cliente">
            <Select value={clienteId} onValueChange={setClienteId}>
              <SelectTrigger id="vale-cliente">
                <SelectValue placeholder="Seleccionar cliente..." />
              </SelectTrigger>
              <SelectContent>
                {clientes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </div>

        {/* Sección 2: Obra destino */}
        <SeccionFormulario titulo="Obra destino" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CampoFormulario
            id="vale-obra"
            etiqueta="Obra destino"
            requerido
            error={errores.obraId}
          >
            <Select
              value={obraId}
              onValueChange={(v) => {
                setObraId(v)
                setObjetoObraId('')
                limpiar('obraId')
              }}
            >
              <SelectTrigger id="vale-obra">
                <SelectValue placeholder="Seleccionar obra..." />
              </SelectTrigger>
              <SelectContent>
                {obras.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>

          <CampoFormulario id="vale-objeto" etiqueta="Objeto de obra">
            <Select value={objetoObraId} onValueChange={setObjetoObraId} disabled={!obraId}>
              <SelectTrigger id="vale-objeto">
                <SelectValue
                  placeholder={
                    obraId
                      ? 'Seleccionar objeto...'
                      : 'Primero seleccione obra'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {objetosObra.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    <span className="flex flex-col">
                      <span>{o.nombre}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {o.numeroContrato} · {o.constructorContratado}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </div>

        {/* Sección 3: Personas involucradas */}
        <SeccionFormulario titulo="Personas involucradas" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CampoFormulario id="vale-entregado" etiqueta="Entregado a">
            <Select value={entregadoAId} onValueChange={setEntregadoAId}>
              <SelectTrigger id="vale-entregado">
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {entregadosA.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>

          <CampoFormulario id="vale-solicitado" etiqueta="Solicitado por">
            <Select value={solicitadoPorId} onValueChange={setSolicitadoPorId}>
              <SelectTrigger id="vale-solicitado">
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {solicitadoPor.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>

          <CampoFormulario id="vale-elaborado" etiqueta="Elaborado por">
            <Select value={elaboradoPorId} onValueChange={setElaboradoPorId}>
              <SelectTrigger id="vale-elaborado">
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {elaboradoPor.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>

          <CampoFormulario id="vale-aprobado" etiqueta="Aprobado por">
            <Select value={aprobadoPorId} onValueChange={setAprobadoPorId}>
              <SelectTrigger id="vale-aprobado">
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {aprobadoPor.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </div>

        {/* Sección: Suministros del inventario */}
        <SeccionFormulario titulo="Suministros del inventario" icono={<Package className="h-3.5 w-3.5" />} />

        {inventario.length === 0 ? (
          <div className="text-center py-4 text-xs text-muted-foreground bg-muted/20 rounded-lg border border-dashed border-border/50">
            <AlertCircle className="h-5 w-5 mx-auto mb-1 text-muted-foreground/50" />
            No hay items en el inventario. Importe un Excel desde la pestaña Inventario.
          </div>
        ) : (
          <>
            {/* Buscador de inventario */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Buscar suministro por referencia o descripción..."
                value={busquedaInv}
                onChange={(e) => setBusquedaInv(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Resultados de búsqueda */}
            {busquedaInv && inventarioFiltrado.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded-lg border border-border/50 divide-y divide-border/20">
                {inventarioFiltrado.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMaterialesSel((prev) => [...prev, {
                        referencia: item.referencia,
                        descripcion: item.descripcion,
                        um: item.um,
                        cantidad: 1,
                        costoMN: item.costoMN,
                        disponible: item.disponible,
                      }])
                      setBusquedaInv('')
                      limpiar('materiales')
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/30 transition-colors text-left"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{item.descripcion}</p>
                      <p className="text-[10px] text-muted-foreground font-mono num-tabular">
                        {item.referencia} · {item.um} · Disp: {item.disponible}
                      </p>
                    </div>
                    <Plus className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Lista de suministros seleccionados */}
            {materialesSel.length > 0 && (
              <div className="space-y-2">
                {materialesSel.map((mat, idx) => {
                  const excede = mat.cantidad > mat.disponible
                  const vacio = mat.cantidad <= 0
                  return (
                    <div
                      key={idx}
                      className={cn(
                        'rounded-lg border px-3 py-2',
                        (excede || vacio) ? 'border-destructive/40 bg-destructive/5' : 'border-border/50 bg-muted/20',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{mat.descripcion}</p>
                          <p className="text-[10px] text-muted-foreground font-mono num-tabular">
                            {mat.referencia} · {mat.um} · <Monto valor={mat.costoMN} />
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <Input
                            id={`vale-mat-${idx}`}
                            type="number"
                            min={0}
                            step="0.01"
                            value={mat.cantidad}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0
                              setMaterialesSel((prev) =>
                                prev.map((m, i) =>
                                  i === idx ? { ...m, cantidad: val } : m
                                )
                              )
                              limpiar('materiales')
                            }}
                            className={cn(
                              'h-7 w-20 text-xs text-right',
                              (excede || vacio) && 'border-destructive text-destructive',
                            )}
                          />
                          <span className="text-[10px] text-muted-foreground whitespace-nowrap num-tabular">
                            / {mat.disponible}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-destructive hover:text-destructive"
                            onClick={() => setMaterialesSel((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      {(excede || vacio) && (
                        <p role="alert" className="mt-1 text-[10px] font-medium text-destructive">
                          {excede
                            ? `Excede el disponible (${mat.disponible}).`
                            : 'La cantidad debe ser mayor que 0.'}
                        </p>
                      )}
                    </div>
                  )
                })}

                {/* Total */}
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-primary/5 border border-primary/20">
                  <span className="text-xs font-medium text-muted-foreground">
                    Total: {materialesSel.length} item(s)
                  </span>
                  <Monto
                    valor={totalMateriales}
                    className="text-sm font-bold text-primary"
                  />
                </div>
              </div>
            )}

            {errores.materiales && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {errores.materiales}
              </p>
            )}
          </>
        )}

        {/* Sección 4: Observaciones */}
        <SeccionFormulario titulo="Observaciones" />
        <CampoFormulario id="vale-obs" etiqueta="Observaciones generales">
          <Textarea
            id="vale-obs"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Información adicional sobre este vale..."
            rows={3}
          />
        </CampoFormulario>
      </form>

      <PieFormulario
        onCancelar={() => onOpenChange(false)}
        onGuardar={() => void handleSubmit()}
        cargando={cargando}
        etiquetaGuardar={valeInicial ? 'Guardar cambios' : 'Crear vale'}
      />
    </>
  )
}
