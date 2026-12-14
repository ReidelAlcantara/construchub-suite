// ===================================================================
// COMPONENTE: Formulario de Presupuesto de Obra (crear/editar)
// ===================================================================

'use client'

import { useState } from 'react'
import { Calendar, Save, X, Loader2, FileText, Calculator } from 'lucide-react'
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
import type { EstadoDocumento } from '../../../domain/types'

interface PresupuestoFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    obraId: string
    objetoObraId: string
    constructorId?: string
    numeroContrato?: string
    valorContratoInicial?: number
    suplemento1?: number
    suplemento2?: number
    suplemento3?: number
    suplemento4?: number
    elaboradoPorId?: string
    aprobadoPorId?: string
    observaciones?: string
    estado?: EstadoDocumento
  }) => Promise<void>
  cargando: boolean
  presupuestoInicial?: {
    id: string
    obraId: string
    objetoObraId: string
    constructorId: string | null
    numeroContrato: string | null
    valorContratoInicial: number | null
    suplemento1: number | null
    suplemento2: number | null
    suplemento3: number | null
    suplemento4: number | null
    elaboradoPorId: string | null
    aprobadoPorId: string | null
    observaciones: string | null
  } | null
}

export function PresupuestoFormDialog(props: PresupuestoFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {open && (
          <PresupuestoFormContent
            key={`presupuesto-${props.presupuestoInicial?.id ?? 'new'}`}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PresupuestoFormContent({
  onGuardar,
  cargando,
  presupuestoInicial,
  onOpenChange,
}: PresupuestoFormDialogProps) {
  const fmt = (v?: number | null) => (v !== null && v !== undefined ? String(v) : '')
  const [obraId, setObraId] = useState(presupuestoInicial?.obraId ?? '')
  const [objetoObraId, setObjetoObraId] = useState(presupuestoInicial?.objetoObraId ?? '')
  const [constructorId, setConstructorId] = useState(presupuestoInicial?.constructorId ?? '')
  const [numeroContrato, setNumeroContrato] = useState(presupuestoInicial?.numeroContrato ?? '')
  const [valorContratoInicial, setValorContratoInicial] = useState(fmt(presupuestoInicial?.valorContratoInicial))
  const [suplemento1, setSuplemento1] = useState(fmt(presupuestoInicial?.suplemento1))
  const [suplemento2, setSuplemento2] = useState(fmt(presupuestoInicial?.suplemento2))
  const [suplemento3, setSuplemento3] = useState(fmt(presupuestoInicial?.suplemento3))
  const [suplemento4, setSuplemento4] = useState(fmt(presupuestoInicial?.suplemento4))
  const [elaboradoPorId, setElaboradoPorId] = useState(presupuestoInicial?.elaboradoPorId ?? '')
  const [aprobadoPorId, setAprobadoPorId] = useState(presupuestoInicial?.aprobadoPorId ?? '')
  const [observaciones, setObservaciones] = useState(presupuestoInicial?.observaciones ?? '')

  const { data: obras = [] } = useObras()
  const { data: objetosObra = [] } = useObjetosObra(obraId || null)
  const { data: constructores = [] } = useConfiguracionPorTipo('CONSTRUCTOR')
  const { data: elaboradoPor = [] } = useConfiguracionPorTipo('ELABORADO_POR')
  const { data: aprobadoPor = [] } = useConfiguracionPorTipo('APROBADO_POR')

  const parse = (s: string): number | undefined => {
    if (s.trim() === '') return undefined
    const n = parseFloat(s)
    return Number.isNaN(n) ? undefined : n
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!obraId || !objetoObraId) return
    await onGuardar({
      obraId,
      objetoObraId,
      constructorId: constructorId || undefined,
      numeroContrato: numeroContrato.trim() || undefined,
      valorContratoInicial: parse(valorContratoInicial),
      suplemento1: parse(suplemento1),
      suplemento2: parse(suplemento2),
      suplemento3: parse(suplemento3),
      suplemento4: parse(suplemento4),
      elaboradoPorId: elaboradoPorId || undefined,
      aprobadoPorId: aprobadoPorId || undefined,
      observaciones: observaciones.trim() || undefined,
    })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-primary" />
          {presupuestoInicial ? 'Editar Presupuesto' : 'Nuevo Presupuesto'}
        </DialogTitle>
        <DialogDescription>
          Complete los datos del presupuesto vinculado a un objeto de obra.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-5 py-2">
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

        {/* Sección: Constructor */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Constructor y contrato
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          </div>
        </div>

        {/* Sección: Valores financieros */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            <span className="h-px flex-1 bg-border" />
            Valores y suplementos (CUP)
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="space-y-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Valor contrato inicial</Label>
              <Input type="number" min={0} step="0.01" value={valorContratoInicial} onChange={(e) => setValorContratoInicial(e.target.value)} placeholder="0.00" inputMode="decimal" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Suplemento 1', val: suplemento1, set: setSuplemento1 },
              { label: 'Suplemento 2', val: suplemento2, set: setSuplemento2 },
              { label: 'Suplemento 3', val: suplemento3, set: setSuplemento3 },
              { label: 'Suplemento 4', val: suplemento4, set: setSuplemento4 },
            ].map((s) => (
              <div key={s.label} className="space-y-1.5">
                <Label className="text-xs">{s.label}</Label>
                <Input type="number" min={0} step="0.01" value={s.val} onChange={(e) => s.set(e.target.value)} placeholder="0.00" inputMode="decimal" />
              </div>
            ))}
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
        <Button type="button" onClick={handleSubmit} disabled={cargando || !obraId || !objetoObraId}>
          {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {presupuestoInicial ? 'Guardar cambios' : 'Crear presupuesto'}
        </Button>
      </DialogFooter>
    </>
  )
}
