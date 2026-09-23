// ===================================================================
// COMPONENTE: Formulario de Certificación de Obra (crear/editar)
// ===================================================================

'use client'

import { useState, useMemo } from 'react'
import { fechaHoyLocal } from '@/lib/format'
import { Calendar, Save, X, Loader2, TrendingUp, Calculator } from 'lucide-react'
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

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

interface CertificacionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    fecha: string
    mes: string
    obraId: string
    objetoObraId: string
    constructorId?: string
    numeroContrato?: string
    numeroFactura?: string
    valorCertificado: number
    descuentoMateriales?: number
    elaboradoPorId?: string
    aprobadoPorId?: string
    observaciones?: string
    estado?: EstadoDocumento
  }) => Promise<void>
  cargando: boolean
  certificacionInicial?: {
    id: string
    fecha: string
    mes: string
    obraId: string
    objetoObraId: string
    constructorId: string | null
    numeroContrato: string | null
    numeroFactura: string | null
    valorCertificado: number
    descuentoMateriales: number
    elaboradoPorId: string | null
    aprobadoPorId: string | null
    observaciones: string | null
  } | null
}

export function CertificacionFormDialog(props: CertificacionFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {open && (
          <CertificacionFormContent
            key={`cert-${props.certificacionInicial?.id ?? 'new'}`}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function CertificacionFormContent({
  onGuardar,
  cargando,
  certificacionInicial,
  onOpenChange,
}: CertificacionFormDialogProps) {
  const [fecha, setFecha] = useState(
    certificacionInicial?.fecha
      ? new Date(certificacionInicial.fecha).toISOString().slice(0, 10)
      : fechaHoyLocal(),
  )
  // El mes se deriva automáticamente de la fecha (no es editable)
  const mes = useMemo(() => {
    const d = new Date(fecha + 'T00:00:00')
    return `${MESES[d.getMonth()]} ${d.getFullYear()}`
  }, [fecha])
  const [obraId, setObraId] = useState(certificacionInicial?.obraId ?? '')
  const [objetoObraId, setObjetoObraId] = useState(certificacionInicial?.objetoObraId ?? '')
  const [constructorId, setConstructorId] = useState(certificacionInicial?.constructorId ?? '')
  const [numeroContrato, setNumeroContrato] = useState(certificacionInicial?.numeroContrato ?? '')
  const [numeroFactura, setNumeroFactura] = useState(certificacionInicial?.numeroFactura ?? '')
  const [valorCertificado, setValorCertificado] = useState(
    certificacionInicial ? String(certificacionInicial.valorCertificado) : '',
  )
  const [descuentoMateriales, setDescuentoMateriales] = useState(
    certificacionInicial ? String(certificacionInicial.descuentoMateriales) : '0',
  )
  const [elaboradoPorId, setElaboradoPorId] = useState(certificacionInicial?.elaboradoPorId ?? '')
  const [aprobadoPorId, setAprobadoPorId] = useState(certificacionInicial?.aprobadoPorId ?? '')
  const [observaciones, setObservaciones] = useState(certificacionInicial?.observaciones ?? '')

  const { data: obras = [] } = useObras()
  const { data: objetosObra = [] } = useObjetosObra(obraId || null)
  const { data: constructores = [] } = useConfiguracionPorTipo('CONSTRUCTOR')
  const { data: elaboradoPor = [] } = useConfiguracionPorTipo('ELABORADO_POR')
  const { data: aprobadoPor = [] } = useConfiguracionPorTipo('APROBADO_POR')

  // Calcular total factura = valorCertificado - descuentoMateriales
  const totalFactura =
    (parseFloat(valorCertificado) || 0) - (parseFloat(descuentoMateriales) || 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fecha || !obraId || !objetoObraId || valorCertificado === '') return
    await onGuardar({
      fecha,
      mes,
      obraId,
      objetoObraId,
      constructorId: constructorId || undefined,
      numeroContrato: numeroContrato.trim() || undefined,
      numeroFactura: numeroFactura.trim() || undefined,
      valorCertificado: parseFloat(valorCertificado) || 0,
      descuentoMateriales: parseFloat(descuentoMateriales) || 0,
      elaboradoPorId: elaboradoPorId || undefined,
      aprobadoPorId: aprobadoPorId || undefined,
      observaciones: observaciones.trim() || undefined,
    })
  }

  const formatCUP = (n: number) =>
    new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          {certificacionInicial ? 'Editar Certificación' : 'Nueva Certificación'}
        </DialogTitle>
        <DialogDescription>
          La certificación descuenta del pendiente por facturar del objeto de obra.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-5 py-2">
        {/* Sección: Información general */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Información general
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Fecha *</Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="pl-9" required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Mes certificado (auto)</Label>
              <div className="rounded-lg bg-primary/5 border border-primary/20 px-3 py-2">
                <p className="text-sm font-medium text-primary">{mes}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Sección: Obra y objeto */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Obra y objeto
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Obra *</Label>
              <Select value={obraId} onValueChange={(v) => { setObraId(v); setObjetoObraId('') }}>
                <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {obras.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Objeto de obra *</Label>
              <Select value={objetoObraId} onValueChange={setObjetoObraId} disabled={!obraId}>
                <SelectTrigger><SelectValue placeholder={obraId ? 'Seleccionar...' : 'Seleccione obra'} /></SelectTrigger>
                <SelectContent>
                  {objetosObra.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      <span className="flex flex-col">
                        <span>{o.nombre}</span>
                        <span className="text-[10px] text-muted-foreground">{o.numeroContrato} · {o.constructorContratado}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Sección: Constructor y facturación */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Constructor y facturación
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Constructor</Label>
              <Select value={constructorId} onValueChange={setConstructorId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {constructores.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">No. de contrato</Label>
              <Input value={numeroContrato} onChange={(e) => setNumeroContrato(e.target.value)} placeholder="Ej. C-2026-001" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">No. de factura</Label>
              <Input value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} placeholder="Ej. F-001" />
            </div>
          </div>
        </div>

        {/* Sección: Valores financieros */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Valores (CUP)
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Valor certificado *</Label>
              <Input type="number" min={0} step="0.01" value={valorCertificado} onChange={(e) => setValorCertificado(e.target.value)} placeholder="0.00" inputMode="decimal" required />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Descuento materiales</Label>
              <Input type="number" min={0} step="0.01" value={descuentoMateriales} onChange={(e) => setDescuentoMateriales(e.target.value)} placeholder="0.00" inputMode="decimal" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Total factura</Label>
              <div className="rounded-lg bg-primary/5 border border-primary/20 px-3 py-2">
                <p className="font-display text-lg font-bold text-primary font-mono">{formatCUP(totalFactura)}</p>
                <p className="text-[10px] text-muted-foreground">Certificado - Descuento</p>
              </div>
            </div>
          </div>
        </div>

        {/* Sección: Personas */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Personas
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Elaborado por</Label>
              <Select value={elaboradoPorId} onValueChange={setElaboradoPorId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {elaboradoPor.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Aprobado por</Label>
              <Select value={aprobadoPorId} onValueChange={setAprobadoPorId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {aprobadoPor.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Sección: Observaciones */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Observaciones
            <span className="h-px flex-1 bg-border" />
          </div>
          <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Información adicional..." rows={3} />
        </div>
      </form>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
          <X className="mr-2 h-4 w-4" />Cancelar
        </Button>
        <Button type="button" onClick={handleSubmit} disabled={cargando || !fecha || !obraId || !objetoObraId || valorCertificado === ''}>
          {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {certificacionInicial ? 'Guardar cambios' : 'Crear certificación'}
        </Button>
      </DialogFooter>
    </>
  )
}
