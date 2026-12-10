// ===================================================================
// COMPONENTE: Formulario de Certificación de Obra (crear/editar)
// ===================================================================
// Sprint 3 · Capa 4 — migrado al kit estándar: campos con htmlFor
// correcto (antes faltaban), errores inline en fecha/obra/objeto/
// valores, total con CampoAuto y Monto (tipografía tabular), y
// formatCUP centralizado de lib/format (copia local eliminada).
// ===================================================================

'use client'

import { useState, useMemo } from 'react'
import { fechaHoyLocal, formatCUP } from '@/lib/format'
import { Calendar, TrendingUp } from 'lucide-react'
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
  CampoAuto,
  CampoFormulario,
  DialogoFormulario,
  PieFormulario,
  SeccionFormulario,
} from '@/presentation/components/compartidos/formulario'
import { useErroresFormulario } from '@/presentation/components/compartidos/use-errores'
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
    <DialogoFormulario
      open={open}
      onOpenChange={onOpenChange}
      anchura="amplio"
      titulo={props.certificacionInicial ? 'Editar Certificación' : 'Nueva Certificación'}
      descripcion="La certificación descuenta del pendiente por facturar del objeto de obra."
      icono={<TrendingUp className="h-5 w-5 text-primary" />}
    >
      {open && (
        <CertificacionFormContent
          key={`cert-${props.certificacionInicial?.id ?? 'new'}`}
          {...props}
        />
      )}
    </DialogoFormulario>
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

  const { errores, validar, limpiar } = useErroresFormulario()

  const { data: obras = [] } = useObras()
  const { data: objetosObra = [] } = useObjetosObra(obraId || null)
  const { data: constructores = [] } = useConfiguracionPorTipo('CONSTRUCTOR')
  const { data: elaboradoPor = [] } = useConfiguracionPorTipo('ELABORADO_POR')
  const { data: aprobadoPor = [] } = useConfiguracionPorTipo('APROBADO_POR')

  // Calcular total factura = valorCertificado - descuentoMateriales
  const valorNum = parseFloat(valorCertificado)
  const descuentoNum = parseFloat(descuentoMateriales)
  const totalFactura =
    (Number.isNaN(valorNum) ? 0 : valorNum) - (Number.isNaN(descuentoNum) ? 0 : descuentoNum)

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()

    const esValido = validar([
      {
        campo: 'fecha',
        id: 'cert-fecha',
        error: !fecha ? 'Seleccione la fecha de la certificación.' : undefined,
      },
      {
        campo: 'obraId',
        id: 'cert-obra',
        error: !obraId ? 'Seleccione la obra.' : undefined,
      },
      {
        campo: 'objetoObraId',
        id: 'cert-objeto',
        error: !objetoObraId ? 'Seleccione el objeto de obra.' : undefined,
      },
      {
        campo: 'valorCertificado',
        id: 'cert-valor',
        error:
          valorCertificado.trim() === ''
            ? 'Introduzca el valor certificado.'
            : Number.isNaN(valorNum) || valorNum <= 0
              ? 'El valor certificado debe ser un número mayor que 0.'
              : undefined,
      },
      {
        campo: 'descuentoMateriales',
        id: 'cert-descuento',
        error:
          descuentoMateriales.trim() !== '' &&
          (!Number.isNaN(descuentoNum) && descuentoNum > valorNum)
            ? 'El descuento no puede exceder el valor certificado.'
            : undefined,
      },
    ])
    if (!esValido) return

    await onGuardar({
      fecha,
      mes,
      obraId,
      objetoObraId,
      constructorId: constructorId || undefined,
      numeroContrato: numeroContrato.trim() || undefined,
      numeroFactura: numeroFactura.trim() || undefined,
      valorCertificado: valorNum || 0,
      descuentoMateriales: descuentoNum || 0,
      elaboradoPorId: elaboradoPorId || undefined,
      aprobadoPorId: aprobadoPorId || undefined,
      observaciones: observaciones.trim() || undefined,
    })
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Sección: Información general */}
        <SeccionFormulario titulo="Información general" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CampoFormulario
            id="cert-fecha"
            etiqueta="Fecha"
            requerido
            error={errores.fecha}
          >
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                id="cert-fecha"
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
          <CampoAuto etiqueta="Mes certificado (auto)" valor={mes} destacado />
        </div>

        {/* Sección: Obra y objeto */}
        <SeccionFormulario titulo="Obra y objeto" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CampoFormulario
            id="cert-obra"
            etiqueta="Obra"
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
              <SelectTrigger id="cert-obra">
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {obras.map((o) => <SelectItem key={o.id} value={o.id}>{o.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario
            id="cert-objeto"
            etiqueta="Objeto de obra"
            requerido
            error={errores.objetoObraId}
          >
            <Select
              value={objetoObraId}
              onValueChange={(v) => {
                setObjetoObraId(v)
                limpiar('objetoObraId')
              }}
              disabled={!obraId}
            >
              <SelectTrigger id="cert-objeto">
                <SelectValue placeholder={obraId ? 'Seleccionar...' : 'Seleccione obra'} />
              </SelectTrigger>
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
          </CampoFormulario>
        </div>

        {/* Sección: Constructor y facturación */}
        <SeccionFormulario titulo="Constructor y facturación" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <CampoFormulario id="cert-constructor" etiqueta="Constructor">
            <Select value={constructorId} onValueChange={setConstructorId}>
              <SelectTrigger id="cert-constructor">
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {constructores.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="cert-contrato" etiqueta="No. de contrato">
            <Input
              id="cert-contrato"
              value={numeroContrato}
              onChange={(e) => setNumeroContrato(e.target.value)}
              placeholder="Ej. C-2026-001"
            />
          </CampoFormulario>
          <CampoFormulario id="cert-factura" etiqueta="No. de factura">
            <Input
              id="cert-factura"
              value={numeroFactura}
              onChange={(e) => setNumeroFactura(e.target.value)}
              placeholder="Ej. F-001"
            />
          </CampoFormulario>
        </div>

        {/* Sección: Valores financieros */}
        <SeccionFormulario titulo="Valores (CUP)" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <CampoFormulario
            id="cert-valor"
            etiqueta="Valor certificado"
            requerido
            error={errores.valorCertificado}
          >
            <Input
              id="cert-valor"
              type="number"
              min={0}
              step="0.01"
              value={valorCertificado}
              onChange={(e) => {
                setValorCertificado(e.target.value)
                limpiar('valorCertificado')
              }}
              placeholder="0.00"
              inputMode="decimal"
            />
          </CampoFormulario>
          <CampoFormulario
            id="cert-descuento"
            etiqueta="Descuento materiales"
            error={errores.descuentoMateriales}
          >
            <Input
              id="cert-descuento"
              type="number"
              min={0}
              step="0.01"
              value={descuentoMateriales}
              onChange={(e) => {
                setDescuentoMateriales(e.target.value)
                limpiar('descuentoMateriales')
              }}
              placeholder="0.00"
              inputMode="decimal"
            />
          </CampoFormulario>
          <CampoAuto
            etiqueta="Total factura"
            valor={<span className="monto num-tabular">{formatCUP(totalFactura)}</span>}
            destacado
            nota="Certificado - Descuento"
          />
        </div>

        {/* Sección: Personas */}
        <SeccionFormulario titulo="Personas" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CampoFormulario id="cert-elaborado" etiqueta="Elaborado por">
            <Select value={elaboradoPorId} onValueChange={setElaboradoPorId}>
              <SelectTrigger id="cert-elaborado">
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {elaboradoPor.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
          <CampoFormulario id="cert-aprobado" etiqueta="Aprobado por">
            <Select value={aprobadoPorId} onValueChange={setAprobadoPorId}>
              <SelectTrigger id="cert-aprobado">
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {aprobadoPor.map((c) => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
              </SelectContent>
            </Select>
          </CampoFormulario>
        </div>

        {/* Sección: Observaciones */}
        <SeccionFormulario titulo="Observaciones" />
        <CampoFormulario id="cert-obs" etiqueta="Observaciones">
          <Textarea
            id="cert-obs"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Información adicional..."
            rows={3}
          />
        </CampoFormulario>
      </form>

      <PieFormulario
        onCancelar={() => onOpenChange(false)}
        onGuardar={() => void handleSubmit()}
        cargando={cargando}
        etiquetaGuardar={certificacionInicial ? 'Guardar cambios' : 'Crear certificación'}
      />
    </>
  )
}
