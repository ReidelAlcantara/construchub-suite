// ===================================================================
// COMPONENTE: Formulario de Oferta Comercial (crear/editar)
// ===================================================================

'use client'

import { useState } from 'react'
import { Calendar, Save, X, Loader2, Receipt, Link2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Textarea } from '../../../components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select'
import { useObras } from '../../viewmodels/obras.viewmodel'
import { useObjetosObra } from '../../viewmodels/objetos.viewmodel'
import { useConfiguracionPorTipo } from '../../viewmodels/configuracion.viewmodel'
import { useValesDisponibles } from '../../viewmodels/almacen-vales.viewmodel'
import { fechaHoyLocal } from '../../../lib/format'
import { formatFechaUTC } from '../../../lib/format'

interface OfertaFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    fecha: string
    observaciones?: string
    valeId: string
    clienteId?: string
    elaboradoPorId?: string
    aprobadoPorId?: string
    obraId: string
    objetoObraId?: string
  }) => Promise<void>
  cargando: boolean
  ofertaInicial?: {
    id: string
    fecha: string
    observaciones: string | null
    valeId: string
    clienteId: string | null
    elaboradoPorId: string | null
    aprobadoPorId: string | null
    obraId: string
    objetoObraId: string | null
  } | null
}

export function OfertaFormDialog(props: OfertaFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {open && (
          <OfertaFormContent
            key={`oferta-${props.ofertaInicial?.id ?? 'new'}`}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function OfertaFormContent({
  onGuardar,
  cargando,
  ofertaInicial,
  onOpenChange,
}: OfertaFormDialogProps) {
  const [fecha, setFecha] = useState(
    ofertaInicial?.fecha
      ? new Date(ofertaInicial.fecha).toISOString().slice(0, 10)
      : fechaHoyLocal(),
  )
  const [observaciones, setObservaciones] = useState(ofertaInicial?.observaciones ?? '')
  const [valeId, setValeId] = useState(ofertaInicial?.valeId ?? '')
  const [clienteId, setClienteId] = useState(ofertaInicial?.clienteId ?? '')
  const [elaboradoPorId, setElaboradoPorId] = useState(ofertaInicial?.elaboradoPorId ?? '')
  const [aprobadoPorId, setAprobadoPorId] = useState(ofertaInicial?.aprobadoPorId ?? '')
  const [obraId, setObraId] = useState(ofertaInicial?.obraId ?? '')
  const [objetoObraId, setObjetoObraId] = useState(ofertaInicial?.objetoObraId ?? '')

  const { data: valesDisponibles = [] } = useValesDisponibles()
  const { data: obras = [] } = useObras()
  const { data: objetosObra = [] } = useObjetosObra(obraId || null)
  const { data: clientes = [] } = useConfiguracionPorTipo('CLIENTE')
  const { data: elaboradoPor = [] } = useConfiguracionPorTipo('ELABORADO_POR')
  const { data: aprobadoPor = [] } = useConfiguracionPorTipo('APROBADO_POR')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fecha || !valeId || !obraId) return
    await onGuardar({
      fecha,
      observaciones: observaciones.trim() || undefined,
      valeId,
      clienteId: clienteId || undefined,
      elaboradoPorId: elaboradoPorId || undefined,
      aprobadoPorId: aprobadoPorId || undefined,
      obraId,
      objetoObraId: objetoObraId || undefined,
    })
  }

  const formatDate = (iso: string) => formatFechaUTC(iso)

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-primary" />
          {ofertaInicial ? 'Editar Oferta Comercial' : 'Nueva Oferta Comercial'}
        </DialogTitle>
        <DialogDescription>
          La oferta se asocia a un vale de salida disponible. Al crearla,
          el vale quedará marcado como asociado.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-5 py-2">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Información general
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="oferta-fecha" className="text-xs">Fecha *</Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  id="oferta-fecha"
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="oferta-cliente" className="text-xs">Cliente</Label>
              <Select value={clienteId} onValueChange={setClienteId}>
                <SelectTrigger id="oferta-cliente">
                  <SelectValue placeholder="Seleccionar..." />
                </SelectTrigger>
                <SelectContent>
                  {clientes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Vale asociado *
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="oferta-vale" className="text-xs">
              Vale de salida disponible
            </Label>
            <Select value={valeId} onValueChange={setValeId}>
              <SelectTrigger id="oferta-vale">
                <SelectValue placeholder="Seleccionar vale..." />
              </SelectTrigger>
              <SelectContent>
                {valesDisponibles.length === 0 ? (
                  <SelectItem value="_no" disabled>
                    No hay vales disponibles
                  </SelectItem>
                ) : (
                  valesDisponibles.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      <span className="flex flex-col">
                        <span>{v.obra.nombre} - {formatDate(v.fecha)}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {v.totalMateriales} material(es)
                        </span>
                      </span>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Link2 className="h-3 w-3" />
              Solo aparecen vales sin oferta asociada
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Obra destino
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="oferta-obra" className="text-xs">Obra *</Label>
              <Select
                value={obraId}
                onValueChange={(v) => {
                  setObraId(v)
                  setObjetoObraId('')
                }}
              >
                <SelectTrigger id="oferta-obra">
                  <SelectValue placeholder="Seleccionar..." />
                </SelectTrigger>
                <SelectContent>
                  {obras.map((o) => (
                    <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="oferta-objeto" className="text-xs">Objeto de obra</Label>
              <Select
                value={objetoObraId}
                onValueChange={setObjetoObraId}
                disabled={!obraId}
              >
                <SelectTrigger id="oferta-objeto">
                  <SelectValue placeholder={obraId ? 'Seleccionar...' : 'Seleccione obra'} />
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

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Personas
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="oferta-elaborado" className="text-xs">Elaborado por</Label>
              <Select value={elaboradoPorId} onValueChange={setElaboradoPorId}>
                <SelectTrigger id="oferta-elaborado">
                  <SelectValue placeholder="Seleccionar..." />
                </SelectTrigger>
                <SelectContent>
                  {elaboradoPor.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="oferta-aprobado" className="text-xs">Aprobado por</Label>
              <Select value={aprobadoPorId} onValueChange={setAprobadoPorId}>
                <SelectTrigger id="oferta-aprobado">
                  <SelectValue placeholder="Seleccionar..." />
                </SelectTrigger>
                <SelectContent>
                  {aprobadoPor.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Observaciones
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-1.5">
            <Textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Información adicional..."
              rows={3}
            />
          </div>
        </div>
      </form>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
          <X className="mr-2 h-4 w-4" />
          Cancelar
        </Button>
        <Button type="button" onClick={handleSubmit} disabled={cargando || !fecha || !valeId || !obraId}>
          {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {ofertaInicial ? 'Guardar cambios' : 'Crear oferta'}
        </Button>
      </DialogFooter>
    </>
  )
}
