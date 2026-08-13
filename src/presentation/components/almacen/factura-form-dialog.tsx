// ===================================================================
// COMPONENTE: Formulario de Factura Comercial (crear/editar)
// ===================================================================

'use client'

import { useState, useRef } from 'react'
import { Calendar, Save, X, Loader2, Receipt, Link2 } from 'lucide-react'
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
import { useOfertasDisponibles } from '@/presentation/viewmodels/almacen-ofertas.viewmodel'
import {
  SubirEscanerFacturaPendiente,
  type SubirEscanerPendienteRef,
} from '@/presentation/components/compartidos/subir-escaner-pendiente'
import { SubirEscanerFactura } from '@/presentation/components/compartidos/subir-escaner-factura'

interface FacturaFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    fecha: string
    observaciones?: string
    ofertaId: string
    clienteId?: string
    elaboradoPorId?: string
    aprobadoPorId?: string
    obraId: string
    objetoObraId?: string
  }) => Promise<{ id?: string } | void>
  cargando: boolean
  facturaInicial?: {
    id: string
    fecha: string
    observaciones: string | null
    ofertaId: string
    clienteId: string | null
    elaboradoPorId: string | null
    aprobadoPorId: string | null
    obraId: string
    objetoObraId: string | null
  } | null
}

export function FacturaFormDialog(props: FacturaFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {open && (
          <FacturaFormContent
            key={`factura-${props.facturaInicial?.id ?? 'new'}`}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function FacturaFormContent({
  onGuardar,
  cargando,
  facturaInicial,
  onOpenChange,
}: FacturaFormDialogProps) {
  const [fecha, setFecha] = useState(
    facturaInicial?.fecha
      ? new Date(facturaInicial.fecha).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  )
  const [observaciones, setObservaciones] = useState(facturaInicial?.observaciones ?? '')
  const [ofertaId, setOfertaId] = useState(facturaInicial?.ofertaId ?? '')
  const [clienteId, setClienteId] = useState(facturaInicial?.clienteId ?? '')
  const [elaboradoPorId, setElaboradoPorId] = useState(facturaInicial?.elaboradoPorId ?? '')
  const [aprobadoPorId, setAprobadoPorId] = useState(facturaInicial?.aprobadoPorId ?? '')
  const [obraId, setObraId] = useState(facturaInicial?.obraId ?? '')
  const [objetoObraId, setObjetoObraId] = useState(facturaInicial?.objetoObraId ?? '')

  const { data: ofertasDisponibles = [] } = useOfertasDisponibles()
  const { data: obras = [] } = useObras()
  const { data: objetosObra = [] } = useObjetosObra(obraId || null)
  const { data: clientes = [] } = useConfiguracionPorTipo('CLIENTE')
  const { data: elaboradoPor = [] } = useConfiguracionPorTipo('ELABORADO_POR')
  const { data: aprobadoPor = [] } = useConfiguracionPorTipo('APROBADO_POR')
  const escanerRef = useRef<SubirEscanerPendienteRef>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fecha || !ofertaId || !obraId) return
    const result = await onGuardar({
      fecha,
      observaciones: observaciones.trim() || undefined,
      ofertaId,
      clienteId: clienteId || undefined,
      elaboradoPorId: elaboradoPorId || undefined,
      aprobadoPorId: aprobadoPorId || undefined,
      obraId,
      objetoObraId: objetoObraId || undefined,
    })
    const facturaId = (result as { id?: string })?.id
    if (facturaId && escanerRef.current) {
      try {
        await escanerRef.current.commit(facturaId)
      } catch {
        // No fallar el guardado si los adjuntos fallan
      }
    }
  }

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-primary" />
          {facturaInicial ? 'Editar Factura Comercial' : 'Nueva Factura Comercial'}
        </DialogTitle>
        <DialogDescription>
          La factura se asocia a una oferta comercial disponible. Al crearla,
          la oferta quedará marcada como asociada.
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
              <Label htmlFor="factura-fecha" className="text-xs">Fecha *</Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  id="factura-fecha"
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="factura-cliente" className="text-xs">Cliente</Label>
              <Select value={clienteId} onValueChange={setClienteId}>
                <SelectTrigger id="factura-cliente">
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
            Oferta asociada *
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="factura-oferta" className="text-xs">
              Oferta comercial disponible
            </Label>
            <Select value={ofertaId} onValueChange={setOfertaId}>
              <SelectTrigger id="factura-oferta">
                <SelectValue placeholder="Seleccionar oferta..." />
              </SelectTrigger>
              <SelectContent>
                {ofertasDisponibles.length === 0 ? (
                  <SelectItem value="_no" disabled>
                    No hay ofertas disponibles
                  </SelectItem>
                ) : (
                  ofertasDisponibles.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      <span className="flex flex-col">
                        <span>{o.obra.nombre} - {formatDate(o.fecha)}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {o.cliente?.nombre ?? 'Sin cliente'}
                        </span>
                      </span>
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Link2 className="h-3 w-3" />
              Solo aparecen ofertas sin factura asociada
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
              <Label htmlFor="factura-obra" className="text-xs">Obra *</Label>
              <Select
                value={obraId}
                onValueChange={(v) => {
                  setObraId(v)
                  setObjetoObraId('')
                }}
              >
                <SelectTrigger id="factura-obra">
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
              <Label htmlFor="factura-objeto" className="text-xs">Objeto de obra</Label>
              <Select
                value={objetoObraId}
                onValueChange={setObjetoObraId}
                disabled={!obraId}
              >
                <SelectTrigger id="factura-objeto">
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
              <Label htmlFor="factura-elaborado" className="text-xs">Elaborado por</Label>
              <Select value={elaboradoPorId} onValueChange={setElaboradoPorId}>
                <SelectTrigger id="factura-elaborado">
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
              <Label htmlFor="factura-aprobado" className="text-xs">Aprobado por</Label>
              <Select value={aprobadoPorId} onValueChange={setAprobadoPorId}>
                <SelectTrigger id="factura-aprobado">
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

        {/* Escáner de factura (PDF o imagen) */}
        {facturaInicial ? (
          <SubirEscanerFactura
            refTipo="FACTURA_COMERCIAL"
            refId={facturaInicial.id}
            compacto
          />
        ) : (
          <SubirEscanerFacturaPendiente
            ref={escanerRef}
            refTipo="FACTURA_COMERCIAL"
            carpeta="construchub/facturas-comerciales"
            compacto
          />
        )}
      </form>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
          <X className="mr-2 h-4 w-4" />
          Cancelar
        </Button>
        <Button type="button" onClick={handleSubmit} disabled={cargando || !fecha || !ofertaId || !obraId}>
          {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {facturaInicial ? 'Guardar cambios' : 'Crear factura'}
        </Button>
      </DialogFooter>
    </>
  )
}
