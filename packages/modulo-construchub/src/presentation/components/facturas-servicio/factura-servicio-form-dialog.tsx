// ===================================================================
// COMPONENTE: Formulario de Factura de Servicio (crear/editar)
// ===================================================================

'use client'

import { useState, useRef } from 'react'
import { fechaHoyLocal } from '../../../lib/format'
import { Calendar, Save, X, Loader2, Receipt, Wallet } from 'lucide-react'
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
import { useConfiguracionPorTipo } from '../../viewmodels/configuracion.viewmodel'
import {
  SubirEscanerFacturaPendiente,
  type SubirEscanerPendienteRef,
} from '../compartidos/subir-escaner-pendiente'
import { SubirEscanerFactura } from '../compartidos/subir-escaner-factura'
import type { CategoriaFacturaServicio } from '../../../domain/types'

const CATEGORIAS: { id: CategoriaFacturaServicio; label: string }[] = [
  { id: 'ALIMENTACION', label: 'Alimentación' },
  { id: 'ALOJAMIENTO', label: 'Alojamiento' },
  { id: 'TAXICUBA', label: 'TaxiCuba' },
  { id: 'TRANSCARGO', label: 'Transcargo' },
  { id: 'EPROB', label: 'EPROB' },
  { id: 'MATERIALES_CONSTRUCCION', label: 'Materiales de Construcción' },
  { id: 'ESCAMBRAY', label: 'Escambray' },
]

interface FacturaServicioFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onGuardar: (input: {
    categoria: CategoriaFacturaServicio
    numeroFactura: string
    fecha: string
    monto: number
    observaciones?: string
    servicioId?: string
  }) => Promise<{ id?: string } | void>
  cargando: boolean
  categoriaPredefinida?: CategoriaFacturaServicio | null
  facturaInicial?: {
    id: string
    categoria: CategoriaFacturaServicio
    numeroFactura: string
    fecha: string
    monto: number
    observaciones: string | null
    servicioId: string | null
  } | null
}

export function FacturaServicioFormDialog(props: FacturaServicioFormDialogProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {open && (
          <FacturaServicioFormContent
            key={`fact-serv-${props.facturaInicial?.id ?? 'new'}`}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function FacturaServicioFormContent({
  onGuardar,
  cargando,
  categoriaPredefinida,
  facturaInicial,
  onOpenChange,
}: FacturaServicioFormDialogProps) {
  const [categoria, setCategoria] = useState<CategoriaFacturaServicio>(
    facturaInicial?.categoria ?? categoriaPredefinida ?? 'ALIMENTACION',
  )
  const [numeroFactura, setNumeroFactura] = useState(facturaInicial?.numeroFactura ?? '')
  const [fecha, setFecha] = useState(
    facturaInicial?.fecha
      ? new Date(facturaInicial.fecha).toISOString().slice(0, 10)
      : fechaHoyLocal(),
  )
  const [monto, setMonto] = useState(facturaInicial ? String(facturaInicial.monto) : '')
  const [observaciones, setObservaciones] = useState(facturaInicial?.observaciones ?? '')
  const [servicioId, setServicioId] = useState(facturaInicial?.servicioId ?? '')
  const escanerRef = useRef<SubirEscanerPendienteRef>(null)

  const { data: servicios = [] } = useConfiguracionPorTipo('SERVICIO')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!numeroFactura || !fecha || monto === '') return
    const result = await onGuardar({
      categoria,
      numeroFactura: numeroFactura.trim(),
      fecha,
      monto: parseFloat(monto) || 0,
      observaciones: observaciones.trim() || undefined,
      servicioId: servicioId || undefined,
    })
    // Si se creó una factura nueva (con id), commitear los adjuntos pendientes
    const facturaId = (result as { id?: string })?.id
    if (facturaId && escanerRef.current) {
      try {
        await escanerRef.current.commit(facturaId)
      } catch {
        // No fallar el guardado si los adjuntos fallan
      }
    }
  }

  const formatCUP = (n: number) =>
    new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-primary" />
          {facturaInicial ? 'Editar Factura' : 'Nueva Factura de Servicio'}
        </DialogTitle>
        <DialogDescription>
          Complete los datos de la factura.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-5 py-2">
        {/* Categoría */}
        <div className="space-y-1.5">
          <Label className="text-xs">Categoría *</Label>
          <Select
            value={categoria}
            onValueChange={(v) => setCategoria(v as CategoriaFacturaServicio)}
            disabled={!!categoriaPredefinida && !facturaInicial}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {CATEGORIAS.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Número y fecha */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Número de factura *</Label>
            <Input value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} placeholder="Ej. F-2026-001" required />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Fecha *</Label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="pl-9" required />
            </div>
          </div>
        </div>

        {/* Monto y servicio */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Monto (CUP) *</Label>
            <div className="relative">
              <Wallet className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                type="number"
                min={0}
                step="0.01"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                placeholder="0.00"
                className="pl-9"
                inputMode="decimal"
                required
              />
            </div>
            {monto && !Number.isNaN(parseFloat(monto)) && (
              <p className="text-[10px] text-primary font-mono">
                {formatCUP(parseFloat(monto))}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Servicio</Label>
            <Select value={servicioId} onValueChange={setServicioId}>
              <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
              <SelectContent>
                {servicios.map((s) => <SelectItem key={s.id} value={s.id}>{s.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Observaciones */}
        <div className="space-y-1.5">
          <Label className="text-xs">Observaciones</Label>
          <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Información adicional..." rows={3} />
        </div>

        {/* Escáner de factura (PDF o imagen) */}
        {facturaInicial ? (
          // Modo edición: la factura ya existe, subir directamente con refId
          <SubirEscanerFactura
            refTipo="FACTURA_SERVICIO"
            refId={facturaInicial.id}
            compacto
          />
        ) : (
          // Modo creación: subir pendientes y commitear al guardar
          <SubirEscanerFacturaPendiente
            ref={escanerRef}
            refTipo="FACTURA_SERVICIO"
            carpeta="construchub/facturas-servicio"
            compacto
          />
        )}
      </form>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={cargando}>
          <X className="mr-2 h-4 w-4" />Cancelar
        </Button>
        <Button type="button" onClick={handleSubmit} disabled={cargando || !numeroFactura || !fecha || monto === ''}>
          {cargando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {facturaInicial ? 'Guardar cambios' : 'Crear factura'}
        </Button>
      </DialogFooter>
    </>
  )
}
