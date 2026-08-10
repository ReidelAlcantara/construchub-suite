// ===================================================================
// COMPONENTE: Formulario de Vale de Salida (crear/editar)
// ===================================================================

'use client'

import { useState } from 'react'
import { Calendar, Save, X, Loader2, FileText } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import { useObjetosObra } from '@/presentation/viewmodels/objetos.viewmodel'
import { useConfiguracionPorTipo } from '@/presentation/viewmodels/configuracion.viewmodel'
import type { EstadoDocumento } from '@/domain/types'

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {open && (
          <ValeFormContent
            key={`vale-${props.valeInicial?.id ?? 'new'}`}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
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
      : new Date().toISOString().slice(0, 10),
  )
  const [observaciones, setObservaciones] = useState(valeInicial?.observaciones ?? '')
  const [clienteId, setClienteId] = useState(valeInicial?.clienteId ?? '')
  const [entregadoAId, setEntregadoAId] = useState(valeInicial?.entregadoAId ?? '')
  const [solicitadoPorId, setSolicitadoPorId] = useState(valeInicial?.solicitadoPorId ?? '')
  const [elaboradoPorId, setElaboradoPorId] = useState(valeInicial?.elaboradoPorId ?? '')
  const [aprobadoPorId, setAprobadoPorId] = useState(valeInicial?.aprobadoPorId ?? '')
  const [obraId, setObraId] = useState(valeInicial?.obraId ?? '')
  const [objetoObraId, setObjetoObraId] = useState(valeInicial?.objetoObraId ?? '')

  const { data: obras = [] } = useObras()
  const { data: objetosObra = [] } = useObjetosObra(obraId || null)
  const { data: clientes = [] } = useConfiguracionPorTipo('CLIENTE')
  const { data: entregadosA = [] } = useConfiguracionPorTipo('ENTREGADO_A')
  const { data: solicitadoPor = [] } = useConfiguracionPorTipo('SOLICITADO_POR')
  const { data: elaboradoPor = [] } = useConfiguracionPorTipo('ELABORADO_POR')
  const { data: aprobadoPor = [] } = useConfiguracionPorTipo('APROBADO_POR')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fecha || !obraId) return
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
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          {valeInicial ? 'Editar Vale de Salida' : 'Nuevo Vale de Salida'}
        </DialogTitle>
        <DialogDescription>
          Complete la información general del vale. Los materiales se agregan
          después de crear el vale.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-5 py-2">
        {/* Sección 1: Información general */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Información general
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="vale-fecha" className="text-xs">
                Fecha del vale *
              </Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  id="vale-fecha"
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vale-cliente" className="text-xs">
                Cliente
              </Label>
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
            </div>
          </div>
        </div>

        {/* Sección 2: Obra destino */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Obra destino
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="vale-obra" className="text-xs">
                Obra destino *
              </Label>
              <Select
                value={obraId}
                onValueChange={(v) => {
                  setObraId(v)
                  setObjetoObraId('')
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vale-objeto" className="text-xs">
                Objeto de obra
              </Label>
              <Select
                value={objetoObraId}
                onValueChange={setObjetoObraId}
                disabled={!obraId}
              >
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
            </div>
          </div>
        </div>

        {/* Sección 3: Personas involucradas */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Personas involucradas
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="vale-entregado" className="text-xs">
                Entregado a
              </Label>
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vale-solicitado" className="text-xs">
                Solicitado por
              </Label>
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vale-elaborado" className="text-xs">
                Elaborado por
              </Label>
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vale-aprobado" className="text-xs">
                Aprobado por
              </Label>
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
            </div>
          </div>
        </div>

        {/* Sección 4: Observaciones */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Observaciones
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vale-obs" className="text-xs">
              Observaciones generales
            </Label>
            <Textarea
              id="vale-obs"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Información adicional sobre este vale..."
              rows={3}
            />
          </div>
        </div>
      </form>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={cargando}
        >
          <X className="mr-2 h-4 w-4" />
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={cargando || !fecha || !obraId}
        >
          {cargando ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          {valeInicial ? 'Guardar cambios' : 'Crear vale'}
        </Button>
      </DialogFooter>
    </>
  )
}
