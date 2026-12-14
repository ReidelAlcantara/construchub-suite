// ===================================================================
// SECCIÓN: Solicitudes de Oferta a Constructores (v1.35.0 — Fase 1)
// ===================================================================
// El inversionista presenta la Solicitud de Oferta a un mínimo de
// TRES constructores. Cada oferta se anexa como imagen o PDF, con su
// valor y plazo. El inversionista selecciona UNA (ACEPTADA) — puede
// propagar el constructor al objeto de obra — y las demás quedan como
// NEGATIVAS, bien identificadas. A partir de la oferta aceptada
// comienza la conformación del expediente.
// Constructores vinculados al módulo Configuración.
//
// v1.37.0 — VISTA DE COMPARACIÓN LADO A LADO: alternando entre Lista
// y Comparación, las ofertas se muestran en columnas enfrentadas
// constructor contra constructor (valor, plazo, fechas, documento),
// con el MEJOR PRECIO y el MENOR PLAZO destacados y el ahorro
// potencial de la licitación (motor compararOfertas del dominio).
//
// v1.38.0 — (a) MINIATURAS de los documentos anexos en las columnas
// de la comparación (imágenes en versión reducida y PRIMERA PÁGINA
// de los PDF transformables de Cloudinary); (b) EXPORTACIÓN A EXCEL
// de la comparación de ofertas (hoja «Comparación» con una fila por
// constructor y hoja «Resumen» con las métricas de la licitación).
// ===================================================================

'use client'

import { useMemo, useState } from 'react'
import {
  Plus, Trash2, ExternalLink, Eye, Loader2, Save, X, Building2, Check,
  Ban, Clock, FileCheck2, Pencil, AlertTriangle, Columns2, List, TrendingDown,
  CalendarDays, Hourglass, FileText, Trophy, FileSpreadsheet,
} from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Textarea } from '../../../components/ui/textarea'
import { Badge } from '../../../components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '../../../components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../../../components/ui/select'
import { Checkbox } from '../../../components/ui/checkbox'
import { VisorAdjuntos, adivinarMimeType } from '../compartidos/visor-adjunto'
import { SelectorArchivo } from '../compartidos/selector-archivo'
import { usePuedeEscribir } from '../conexion/conexion-indicator'
import { useConfiguracionPorTipo } from '../../viewmodels/configuracion.viewmodel'
import {
  useCrearOferta,
  useActualizarOferta,
  useEliminarOferta,
  type SolicitudOfertaItem,
} from '../../viewmodels/expedientes.viewmodel'
import {
  evaluarOfertas,
  compararOfertas,
  tabularComparacionOfertas,
  MIN_CONSTRUCTORES_OFERTA,
} from '../../../domain/expediente-obra'
import { formatFechaUTC } from '../../../lib/format'
import { urlMiniaturaAnexo } from '../../../lib/miniaturas'
import { exportarExcel } from '../../../lib/export-excel'
import { toast } from 'sonner'
import { cn } from '../../../lib/utils'
import { formatCUP } from './expediente-secciones'

const OPCION_MANUAL = '__manual__'

function BadgeEstadoOferta({ estado }: { estado: string }) {
  if (estado === 'ACEPTADA') {
    return (
      <Badge className="text-[9px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
        <Check className="h-2.5 w-2.5 mr-0.5" /> Aceptada
      </Badge>
    )
  }
  if (estado === 'NEGATIVA') {
    return (
      <Badge className="text-[9px] bg-red-500/10 text-red-500 border-red-500/20">
        <Ban className="h-2.5 w-2.5 mr-0.5" /> Negativa
      </Badge>
    )
  }
  return (
    <Badge className="text-[9px] bg-amber-500/10 text-amber-500 border-amber-500/20">
      <Clock className="h-2.5 w-2.5 mr-0.5" /> En evaluación
    </Badge>
  )
}

interface FormularioOferta {
  constructorItemId: string
  constructorNombre: string
  constructorNit: string
  fechaSolicitud: string
  fechaOferta: string
  valorOfertado: string
  plazoOfertado: string
  observaciones: string
  archivo: File | null
}

const FORMULARIO_VACIO: FormularioOferta = {
  constructorItemId: '',
  constructorNombre: '',
  constructorNit: '',
  fechaSolicitud: new Date().toISOString().split('T')[0],
  fechaOferta: '',
  valorOfertado: '',
  plazoOfertado: '',
  observaciones: '',
  archivo: null,
}

export function SolicitudesOfertaSeccion({
  expedienteId,
  ofertas,
  constructorObjeto,
  nombreObjeto,
}: {
  expedienteId: string
  ofertas: SolicitudOfertaItem[]
  constructorObjeto: string
  /** Nombre del objeto de obra (para el nombre del archivo Excel). */
  nombreObjeto?: string
}) {
  const { offline } = usePuedeEscribir()
  const crear = useCrearOferta()
  const actualizar = useActualizarOferta()
  const eliminar = useEliminarOferta()
  const { data: constructoresConfig = [] } = useConfiguracionPorTipo('CONSTRUCTOR')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editandoOfertaId, setEditandoOfertaId] = useState<string | null>(null)
  const [form, setForm] = useState<FormularioOferta>(FORMULARIO_VACIO)
  // v1.44.0: progreso porcentual de la subida de la oferta (XHR)
  const [progreso, setProgreso] = useState(0)

  // v1.37.0: vista Lista / Comparación (lado a lado)
  const [vistaComparar, setVistaComparar] = useState(false)

  // Diálogo de aceptación (confirmación + propagar constructor)
  const [ofertaAAceptar, setOfertaAAceptar] = useState<SolicitudOfertaItem | null>(null)
  const [propagar, setPropagar] = useState(true)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)

  const evaluacion = evaluarOfertas(ofertas)
  const docsConArchivo = ofertas.filter((o) => o.docUrl)

  // v1.38.0: análisis de la licitación para la vista de comparación
  const comparacion = useMemo(
    () =>
      compararOfertas(
        ofertas.map((o) => ({
          id: o.id,
          estado: o.estado,
          valorOfertado: o.valorOfertado,
          plazoOfertado: o.plazoOfertado,
        })),
      ),
    [ofertas],
  )

  // v1.38.0: EXPORTA LA COMPARACIÓN DE OFERTAS A EXCEL — hoja
  // «Comparación» (una fila por constructor con valor, deltas frente
  // al mejor, plazo, fechas y observaciones) + hoja «Resumen» con
  // las métricas de la licitación (menor/mayor, ahorro potencial).
  const handleExportarExcel = () => {
    if (ofertas.length === 0) {
      toast.error('No hay ofertas que exportar')
      return
    }
    try {
      const tabla = tabularComparacionOfertas(
        ofertas.map((o) => ({
          id: o.id,
          estado: o.estado,
          constructorNombre: o.constructorNombre,
          constructorNit: o.constructorNit,
          fechaSolicitud: o.fechaSolicitud,
          fechaOferta: o.fechaOferta,
          valorOfertado: o.valorOfertado,
          plazoOfertado: o.plazoOfertado,
          observaciones: o.observaciones,
        })),
      )
      const seguro = (s: string) =>
        s
          .trim()
          .replaceAll(' ', '_')
          .replace(/[^\w\-]/g, '')
          .slice(0, 40)
      // Hojas de formas distintas (fila-de-oferta vs etiqueta-valor):
      // se tipan como registros genéricos para el exportador Excel.
      const filasComparacion: Record<string, any>[] = tabla.filas.map((f) => ({ ...f }))
      const filasResumen: Record<string, any>[] = tabla.resumen.map((r) => ({
        indicador: r.etiqueta,
        valor: r.valor,
      }))
      exportarExcel({
        nombreArchivo: `Comparacion_Ofertas${nombreObjeto ? `_${seguro(nombreObjeto)}` : ''}`,
        hojas: [
          {
            nombre: 'Comparación',
            filas: filasComparacion,
            columnas: [
              { header: 'Constructor', key: 'constructor', width: 32 },
              { header: 'NIT', key: 'nit', width: 14 },
              { header: 'Estado', key: 'estado', width: 13 },
              { header: 'Valor ofertado (CUP)', key: 'valorOfertado', format: 'number', width: 18 },
              { header: 'Δ vs mejor (CUP)', key: 'deltaValor', format: 'number', width: 16 },
              { header: 'Δ vs mejor (%)', key: 'deltaValorPct', format: 'number', width: 13 },
              { header: 'Mejor precio', key: 'mejorPrecio', width: 12 },
              { header: 'Plazo (días)', key: 'plazoOfertado', format: 'number', width: 12 },
              { header: 'Δ días vs menor', key: 'deltaPlazo', format: 'number', width: 14 },
              { header: 'Menor plazo', key: 'menorPlazo', width: 12 },
              { header: 'Fecha solicitud', key: 'fechaSolicitud', format: 'date', width: 13 },
              { header: 'Fecha oferta', key: 'fechaOferta', format: 'date', width: 13 },
              { header: 'Observaciones', key: 'observaciones', width: 40 },
            ],
          },
          {
            nombre: 'Resumen',
            filas: filasResumen,
            columnas: [
              { header: 'Indicador de la licitación', key: 'indicador', width: 32 },
              { header: 'Valor', key: 'valor', width: 18 },
            ],
          },
        ],
      })
      toast.success('Comparación de ofertas exportada a Excel')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al exportar a Excel')
    }
  }

  const abrirCrear = () => {
    setForm(FORMULARIO_VACIO)
    setEditandoOfertaId(null)
    setDialogOpen(true)
  }

  const abrirEditar = (oferta: SolicitudOfertaItem) => {
    setForm({
      constructorItemId: oferta.constructorItemId ?? '',
      constructorNombre: oferta.constructorNombre,
      constructorNit: oferta.constructorNit ?? '',
      fechaSolicitud: oferta.fechaSolicitud?.split('T')[0] ?? '',
      fechaOferta: oferta.fechaOferta?.split('T')[0] ?? '',
      valorOfertado: oferta.valorOfertado != null ? String(oferta.valorOfertado) : '',
      plazoOfertado: oferta.plazoOfertado != null ? String(oferta.plazoOfertado) : '',
      observaciones: oferta.observaciones ?? '',
      archivo: null,
    })
    setEditandoOfertaId(oferta.id)
    setDialogOpen(true)
  }

  const handleConstructorChange = (value: string) => {
    if (value === OPCION_MANUAL) {
      setForm((f) => ({ ...f, constructorItemId: '', constructorNombre: '', constructorNit: '' }))
    } else {
      const item = constructoresConfig.find((c) => c.id === value)
      setForm((f) => ({
        ...f,
        constructorItemId: value,
        constructorNombre: item?.nombre ?? '',
        constructorNit: item?.nit ?? '',
      }))
    }
  }

  const handleGuardar = async () => {
    if (!form.constructorNombre.trim()) {
      toast.error('Seleccione o escriba el constructor')
      return
    }
    try {
      if (form.archivo) setProgreso(1)
      if (editandoOfertaId) {
        await actualizar.mutateAsync({
          expedienteId,
          ofertaId: editandoOfertaId,
          fechaSolicitud: form.fechaSolicitud || null,
          fechaOferta: form.fechaOferta || null,
          valorOfertado: form.valorOfertado || null,
          plazoOfertado: form.plazoOfertado || null,
          observaciones: form.observaciones || null,
          archivo: form.archivo,
          onProgreso: setProgreso,
        })
        toast.success('Oferta actualizada')
      } else {
        await crear.mutateAsync({
          expedienteId,
          constructorItemId: form.constructorItemId || null,
          constructorNombre: form.constructorNombre,
          constructorNit: form.constructorNit || null,
          fechaSolicitud: form.fechaSolicitud || null,
          fechaOferta: form.fechaOferta || null,
          valorOfertado: form.valorOfertado || null,
          plazoOfertado: form.plazoOfertado || null,
          observaciones: form.observaciones || null,
          archivo: form.archivo,
          onProgreso: setProgreso,
        })
        toast.success('Solicitud de oferta registrada')
      }
      setDialogOpen(false)
      setEditandoOfertaId(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar oferta')
    } finally {
      setProgreso(0)
    }
  }

  const handleAceptar = async () => {
    if (!ofertaAAceptar) return
    try {
      await actualizar.mutateAsync({
        expedienteId,
        ofertaId: ofertaAAceptar.id,
        estado: 'ACEPTADA',
        propagarConstructor: propagar,
      })
      toast.success(
        propagar
          ? 'Oferta aceptada — constructor actualizado en el objeto de obra'
          : 'Oferta aceptada',
      )
      setOfertaAAceptar(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al aceptar oferta')
    }
  }

  const handleCambiarEstado = async (
    oferta: SolicitudOfertaItem,
    estado: 'NEGATIVA' | 'EN_EVALUACION',
  ) => {
    try {
      await actualizar.mutateAsync({ expedienteId, ofertaId: oferta.id, estado })
      toast.success(
        estado === 'NEGATIVA'
          ? 'Oferta marcada como NEGATIVA'
          : 'Oferta devuelta a evaluación',
      )
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al actualizar oferta')
    }
  }

  const handleEliminar = async (oferta: SolicitudOfertaItem) => {
    try {
      await eliminar.mutateAsync({ expedienteId, ofertaId: oferta.id })
      toast.success(`Oferta de ${oferta.constructorNombre} eliminada`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar oferta')
    }
  }

  return (
    <div className="space-y-3">
      {/* Resumen de la licitación + conmutador de vista (v1.37.0) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs text-muted-foreground">{evaluacion.detalle}</p>
        <div className="flex items-center gap-2">
          {ofertas.length >= 2 && (
            <div className="flex items-center rounded-lg border border-border/60 p-0.5">
              <button
                type="button"
                className={cn(
                  'flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition-colors',
                  !vistaComparar
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
                onClick={() => setVistaComparar(false)}
                aria-pressed={!vistaComparar}
              >
                <List className="h-3 w-3" /> Lista
              </button>
              <button
                type="button"
                className={cn(
                  'flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium transition-colors',
                  vistaComparar
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
                onClick={() => setVistaComparar(true)}
                aria-pressed={vistaComparar}
                title="Ofertas enfrentadas constructor contra constructor"
              >
                <Columns2 className="h-3 w-3" /> Comparación
              </button>
            </div>
          )}
          {/* v1.38.0: exportar la comparación de ofertas a Excel */}
          {ofertas.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-[10px]"
              onClick={handleExportarExcel}
              title="Exportar la comparación de ofertas a Excel (Comparación + Resumen)"
            >
              <FileSpreadsheet className="h-3 w-3 mr-1" /> Excel
            </Button>
          )}
          {!offline && (
            <Button size="sm" onClick={abrirCrear}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              Añadir oferta
            </Button>
          )}
        </div>
      </div>

      {ofertas.length < MIN_CONSTRUCTORES_OFERTA && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
          <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-amber-600 dark:text-amber-400">
            La Solicitud de Oferta se presenta a un mínimo de{' '}
            <strong>{MIN_CONSTRUCTORES_OFERTA} constructores</strong>. Registradas:{' '}
            {ofertas.length}. El inversionista selecciona una (ACEPTADA) y las demás quedan
            como NEGATIVAS.
          </p>
        </div>
      )}

      {ofertas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
          <FileCheck2 className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
          <p className="text-xs text-muted-foreground">
            Sin solicitudes de oferta. Añada una por cada constructor invitado.
          </p>
        </div>
      ) : vistaComparar ? (
        /* ============ VISTA DE COMPARACIÓN LADO A LADO (v1.37.0) ============ */
        <div className="space-y-3">
          {/* Franja: ahorro potencial de la licitación */}
          {comparacion.ahorroPotencial != null && comparacion.ahorroPotencial > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <TrendingDown className="h-4 w-4 text-emerald-500 flex-shrink-0 mt-0.5" />
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                Ahorro potencial de la licitación:{' '}
                <strong className="font-mono">{formatCUP(comparacion.ahorroPotencial)}</strong>
                {comparacion.ahorroPotencialPct != null && (
                  <> ({comparacion.ahorroPotencialPct}%)</>
                )}{' '}
                entre la oferta más económica y la más cara. El mejor precio y el menor plazo se
                destacan en cada columna; la decisión final es del inversionista.
              </p>
            </div>
          )}
          {comparacion.cantidadConValor < ofertas.length && (
            <p className="text-[10px] text-muted-foreground">
              {ofertas.length - comparacion.cantidadConValor} oferta(s) sin valor ofertado no
              participan en la comparación de precio. Complete sus datos en la vista Lista.
            </p>
          )}

          {/* Columnas: una por constructor, enfrentadas */}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(235px,1fr))] gap-2">
            {ofertas.map((oferta) => {
              const cmp = comparacion.porId[oferta.id]
              return (
                <div
                  key={oferta.id}
                  className={cn(
                    'rounded-lg border bg-card/60 p-3 flex flex-col gap-2.5',
                    oferta.estado === 'ACEPTADA' && 'border-emerald-500/50 bg-emerald-500/5',
                    oferta.estado === 'NEGATIVA' && 'border-red-500/30 bg-red-500/5 opacity-90',
                    oferta.estado === 'EN_EVALUACION' && 'border-amber-500/30',
                    cmp?.esMejorValor &&
                      oferta.estado !== 'ACEPTADA' &&
                      'border-emerald-500/40 ring-1 ring-emerald-500/25',
                  )}
                >
                  {/* Constructor + estado */}
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <p
                        className="text-xs font-semibold leading-tight break-words flex items-center gap-1"
                        title={oferta.constructorNombre}
                      >
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        {oferta.constructorNombre}
                      </p>
                      <BadgeEstadoOferta estado={oferta.estado} />
                    </div>
                    {oferta.constructorNit && (
                      <p className="text-[9px] text-muted-foreground font-mono">
                        NIT {oferta.constructorNit}
                      </p>
                    )}
                  </div>

                  {/* Valor ofertado */}
                  <div className="rounded-md bg-background/70 border border-border/50 p-2 space-y-1">
                    <p className="text-[9px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                      <TrendingDown className="h-3 w-3" /> Valor ofertado
                    </p>
                    {oferta.valorOfertado != null ? (
                      <>
                        <p
                          className={cn(
                            'text-sm font-bold font-mono',
                            cmp?.esMejorValor && 'text-emerald-600 dark:text-emerald-400',
                          )}
                        >
                          {formatCUP(oferta.valorOfertado)}
                        </p>
                        {cmp?.esMejorValor ? (
                          <Badge className="text-[8.5px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25">
                            <Trophy className="h-2.5 w-2.5 mr-0.5" /> Mejor precio
                          </Badge>
                        ) : cmp?.deltaValor != null ? (
                          <p className="text-[9.5px] text-muted-foreground font-mono">
                            +{formatCUP(cmp.deltaValor)}
                            {cmp.deltaValorPct != null && (
                              <span className="text-red-500/80"> (+{cmp.deltaValorPct}%)</span>
                            )}{' '}
                            vs. mejor
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <p className="text-[10px] text-muted-foreground italic">Sin valor registrado</p>
                    )}
                  </div>

                  {/* Plazo ofertado */}
                  <div className="rounded-md bg-background/70 border border-border/50 p-2 space-y-1">
                    <p className="text-[9px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                      <Hourglass className="h-3 w-3" /> Plazo ofertado
                    </p>
                    {oferta.plazoOfertado != null ? (
                      <>
                        <p
                          className={cn(
                            'text-sm font-bold font-mono',
                            cmp?.esMejorPlazo && 'text-blue-600 dark:text-blue-400',
                          )}
                        >
                          {oferta.plazoOfertado} días
                        </p>
                        {cmp?.esMejorPlazo ? (
                          <Badge className="text-[8.5px] bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25">
                            <Trophy className="h-2.5 w-2.5 mr-0.5" /> Menor plazo
                          </Badge>
                        ) : cmp?.deltaPlazo != null ? (
                          <p className="text-[9.5px] text-muted-foreground font-mono">
                            +{cmp.deltaPlazo} días vs. menor
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <p className="text-[10px] text-muted-foreground italic">Sin plazo registrado</p>
                    )}
                  </div>

                  {/* Fechas */}
                  <div className="flex items-center gap-3 flex-wrap text-[9.5px] text-muted-foreground font-mono">
                    {oferta.fechaSolicitud && (
                      <span className="flex items-center gap-0.5" title="Fecha de solicitud">
                        <CalendarDays className="h-2.5 w-2.5" /> {formatFechaUTC(oferta.fechaSolicitud)}
                      </span>
                    )}
                    {oferta.fechaOferta && (
                      <span className="flex items-center gap-0.5" title="Fecha de la oferta">
                        <CalendarDays className="h-2.5 w-2.5" /> {formatFechaUTC(oferta.fechaOferta)}
                      </span>
                    )}
                  </div>

                  {/* Observaciones */}
                  {oferta.observaciones && (
                    <p className="text-[10px] text-muted-foreground line-clamp-3 leading-snug">
                      {oferta.observaciones}
                    </p>
                  )}

                  {/* v1.38.0: MINIATURA del anexo — imágenes en versión
                      reducida y PRIMERA PÁGINA de los PDF transformables
                      de Cloudinary (los PDF antiguos raw no la tienen) */}
                  {oferta.docUrl &&
                    urlMiniaturaAnexo(oferta.docUrl, 480, oferta.docNombre) != null && (
                      <button
                        type="button"
                        className="block w-full rounded-md overflow-hidden border border-border/50 bg-background/70 group"
                        onClick={() =>
                          setVisorIdx(docsConArchivo.findIndex((o) => o.id === oferta.id))
                        }
                        title={`Ver ${oferta.docNombre ?? 'el documento de la oferta'} en la aplicación`}
                      >
                        <img
                          src={urlMiniaturaAnexo(oferta.docUrl, 480, oferta.docNombre)!}
                          alt={`Anexo de la oferta de ${oferta.constructorNombre}`}
                          loading="lazy"
                          className="w-full h-28 object-contain bg-muted/30 group-hover:bg-muted/60 transition-colors"
                        />
                      </button>
                    )}

                  {/* Documento anexo */}
                  {oferta.docUrl && (
                    <div className="flex items-center gap-2">
                      <a
                        href={oferta.docUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-primary hover:underline flex items-center gap-1 min-w-0"
                      >
                        <FileText className="h-2.5 w-2.5 flex-shrink-0" />
                        <span className="truncate">{oferta.docNombre ?? 'Ver oferta'}</span>
                        <ExternalLink className="h-2.5 w-2.5 flex-shrink-0" />
                      </a>
                      <button
                        type="button"
                        className="text-[10px] text-primary hover:text-primary/70 flex items-center gap-0.5 flex-shrink-0"
                        onClick={() =>
                          setVisorIdx(docsConArchivo.findIndex((o) => o.id === oferta.id))
                        }
                        title="Ver en la aplicación"
                      >
                        <Eye className="h-3 w-3" />
                      </button>
                    </div>
                  )}

                  {/* Acciones rápidas (la gestión completa vive en Lista) */}
                  {!offline && (
                    <div className="flex items-center gap-1.5 mt-auto pt-1 flex-wrap">
                      {oferta.estado !== 'ACEPTADA' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[10px] border-emerald-500/40 text-emerald-600 hover:text-emerald-500 hover:bg-emerald-500/10 flex-1"
                          onClick={() => {
                            setPropagar(true)
                            setOfertaAAceptar(oferta)
                          }}
                          disabled={actualizar.isPending}
                        >
                          <Check className="h-3 w-3 mr-1" /> Aceptar
                        </Button>
                      )}
                      {oferta.estado !== 'NEGATIVA' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[10px] border-red-500/40 text-red-600 hover:text-red-500 hover:bg-red-500/10 flex-1"
                          onClick={() => handleCambiarEstado(oferta, 'NEGATIVA')}
                          disabled={actualizar.isPending}
                        >
                          <Ban className="h-3 w-3 mr-1" /> Negativa
                        </Button>
                      )}
                      {oferta.estado === 'NEGATIVA' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[10px] flex-1"
                          onClick={() => handleCambiarEstado(oferta, 'EN_EVALUACION')}
                          disabled={actualizar.isPending}
                        >
                          <Clock className="h-3 w-3 mr-1" /> Reevaluar
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0"
                        onClick={() => abrirEditar(oferta)}
                        aria-label={`Editar oferta de ${oferta.constructorNombre}`}
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        /* ============ VISTA LISTA (original) ============ */
        <div className="space-y-2">
          {ofertas.map((oferta) => (
            <div
              key={oferta.id}
              className={cn(
                'rounded-lg border bg-card/60 p-3',
                oferta.estado === 'ACEPTADA' && 'border-emerald-500/40 bg-emerald-500/5',
                oferta.estado === 'NEGATIVA' && 'border-red-500/30 bg-red-500/5 opacity-90',
                oferta.estado === 'EN_EVALUACION' && 'border-amber-500/30',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium truncate flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                      {oferta.constructorNombre}
                    </p>
                    <BadgeEstadoOferta estado={oferta.estado} />
                    {oferta.estado === 'ACEPTADA' &&
                      oferta.constructorNombre !== constructorObjeto && (
                        <Badge variant="outline" className="text-[9px]">
                          constructor del objeto: {constructorObjeto}
                        </Badge>
                      )}
                  </div>
                  <div className="flex items-center gap-3 mt-1 flex-wrap text-[10px] text-muted-foreground">
                    {oferta.fechaSolicitud && (
                      <span className="font-mono">Solicitada: {formatFechaUTC(oferta.fechaSolicitud)}</span>
                    )}
                    {oferta.fechaOferta && (
                      <span className="font-mono">Ofertada: {formatFechaUTC(oferta.fechaOferta)}</span>
                    )}
                    {oferta.valorOfertado != null && (
                      <span className="font-mono font-bold">{formatCUP(oferta.valorOfertado)}</span>
                    )}
                    {oferta.plazoOfertado != null && (
                      <span className="font-mono">{oferta.plazoOfertado} días</span>
                    )}
                  </div>
                  {oferta.observaciones && (
                    <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">
                      {oferta.observaciones}
                    </p>
                  )}
                  {oferta.docUrl && (
                    <div className="flex items-center gap-2 mt-1.5">
                      <a
                        href={oferta.docUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-primary hover:underline flex items-center gap-1"
                      >
                        {oferta.docNombre ?? 'Ver oferta'}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <button
                        type="button"
                        className="text-[10px] text-primary hover:text-primary/70 flex items-center gap-0.5"
                        onClick={() =>
                          setVisorIdx(docsConArchivo.findIndex((o) => o.id === oferta.id))
                        }
                        title="Ver en la aplicación"
                      >
                        <Eye className="h-3 w-3" /> Ver
                      </button>
                    </div>
                  )}
                </div>

                {!offline && (
                  <div className="flex flex-col gap-1 flex-shrink-0">
                    {oferta.estado !== 'ACEPTADA' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[10px] border-emerald-500/40 text-emerald-600 hover:text-emerald-500 hover:bg-emerald-500/10"
                        onClick={() => {
                          setPropagar(true)
                          setOfertaAAceptar(oferta)
                        }}
                        disabled={actualizar.isPending}
                      >
                        <Check className="h-3 w-3 mr-1" /> Aceptar
                      </Button>
                    )}
                    {oferta.estado !== 'NEGATIVA' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[10px] border-red-500/40 text-red-600 hover:text-red-500 hover:bg-red-500/10"
                        onClick={() => handleCambiarEstado(oferta, 'NEGATIVA')}
                        disabled={actualizar.isPending}
                      >
                        <Ban className="h-3 w-3 mr-1" /> Negativa
                      </Button>
                    )}
                    {oferta.estado === 'NEGATIVA' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[10px]"
                        onClick={() => handleCambiarEstado(oferta, 'EN_EVALUACION')}
                        disabled={actualizar.isPending}
                      >
                        <Clock className="h-3 w-3 mr-1" /> Reevaluar
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-[10px]"
                      onClick={() => abrirEditar(oferta)}
                    >
                      <Pencil className="h-3 w-3 mr-1" /> Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-red-500"
                      onClick={() => handleEliminar(oferta)}
                      disabled={eliminar.isPending}
                      aria-label={`Eliminar oferta de ${oferta.constructorNombre}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Diálogo: crear/editar oferta */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editandoOfertaId ? 'Editar Solicitud de Oferta' : 'Nueva Solicitud de Oferta'}
            </DialogTitle>
            <DialogDescription>
              Constructor invitado por el inversionista. Anexe la oferta presentada (imagen o
              PDF) con su valor y plazo.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Constructor</Label>
              <Select
                value={form.constructorItemId || OPCION_MANUAL}
                onValueChange={handleConstructorChange}
                disabled={!!editandoOfertaId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar constructor..." />
                </SelectTrigger>
                <SelectContent>
                  {constructoresConfig.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nombre}
                      {c.nit ? ` · NIT ${c.nit}` : ''}
                    </SelectItem>
                  ))}
                  <SelectItem value={OPCION_MANUAL}>Otro (escribir manualmente)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[10px] text-muted-foreground">
                Los constructores se registran en Configuración — queda vinculado al crear la
                oferta.
              </p>
            </div>

            {!form.constructorItemId && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="oferta-nombre">Constructor (manual)</Label>
                  <Input
                    id="oferta-nombre"
                    value={form.constructorNombre}
                    onChange={(e) => setForm((f) => ({ ...f, constructorNombre: e.target.value }))}
                    placeholder="Nombre de la entidad constructora"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="oferta-nit">NIT del constructor</Label>
                  <Input
                    id="oferta-nit"
                    value={form.constructorNit}
                    onChange={(e) => setForm((f) => ({ ...f, constructorNit: e.target.value }))}
                    placeholder="Opcional"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="oferta-fsol">Fecha de solicitud</Label>
                <Input
                  id="oferta-fsol"
                  type="date"
                  value={form.fechaSolicitud}
                  onChange={(e) => setForm((f) => ({ ...f, fechaSolicitud: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="oferta-fofer">Fecha de la oferta</Label>
                <Input
                  id="oferta-fofer"
                  type="date"
                  value={form.fechaOferta}
                  onChange={(e) => setForm((f) => ({ ...f, fechaOferta: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="oferta-valor">Valor ofertado (CUP)</Label>
                <Input
                  id="oferta-valor"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.valorOfertado}
                  onChange={(e) => setForm((f) => ({ ...f, valorOfertado: e.target.value }))}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="oferta-plazo">Plazo ofertado (días)</Label>
                <Input
                  id="oferta-plazo"
                  type="number"
                  min="0"
                  value={form.plazoOfertado}
                  onChange={(e) => setForm((f) => ({ ...f, plazoOfertado: e.target.value }))}
                  placeholder="Ej: 180"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="oferta-obs">Observaciones</Label>
              <Textarea
                id="oferta-obs"
                value={form.observaciones}
                onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
                placeholder="Condiciones, alcance, validez de la oferta..."
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label>Oferta presentada (PDF o Foto)</Label>
              {/* v1.44.0: selector moderno con progreso porcentual */}
              <SelectorArchivo
                idHtml="oferta-archivo"
                archivo={form.archivo}
                onArchivoChange={(archivo) => setForm((f) => ({ ...f, archivo }))}
                subiendo={(crear.isPending || actualizar.isPending) && !!form.archivo}
                progreso={progreso}
                etiqueta="Oferta presentada"
              />
            </div>
          </div>

          <DialogFooter>
            <Button size="sm" onClick={handleGuardar} disabled={crear.isPending || actualizar.isPending}>
              {crear.isPending || actualizar.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  {form.archivo ? `Subiendo… ${progreso}%` : 'Guardando…'}
                </>
              ) : (
                <><Save className="h-3.5 w-3.5 mr-1.5" /> Guardar oferta</>
              )}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDialogOpen(false)}>
              <X className="h-3.5 w-3.5 mr-1" />
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo: confirmar aceptación de la oferta */}
      <Dialog
        open={!!ofertaAAceptar}
        onOpenChange={(open) => !open && setOfertaAAceptar(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Aceptar la oferta de {ofertaAAceptar?.constructorNombre}</DialogTitle>
            <DialogDescription>
              A partir de la oferta aceptada comienza la conformación del expediente. Solo puede
              existir UNA oferta aceptada; las demás se marcan como NEGATIVAS.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-start gap-2 space-y-0 rounded-lg border border-border/60 p-3">
            <Checkbox
              id="propagar-constructor"
              checked={propagar}
              onCheckedChange={(checked) => setPropagar(checked === true)}
            />
            <label htmlFor="propagar-constructor" className="text-xs leading-relaxed cursor-pointer">
              Actualizar el <strong>constructor contratado del objeto de obra</strong> con este
              constructor (y su NIT). El constructor actual del objeto es{' '}
              <em>{constructorObjeto}</em>.
            </label>
          </div>
          <DialogFooter>
            <Button size="sm" onClick={handleAceptar} disabled={actualizar.isPending}>
              {actualizar.isPending ? (
                <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Aceptando...</>
              ) : (
                <><Check className="h-3.5 w-3.5 mr-1.5" /> Aceptar oferta</>
              )}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOfertaAAceptar(null)}>
              <X className="h-3.5 w-3.5 mr-1" />
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Visor in-app de las ofertas (PDF/imagen) */}
      <VisorAdjuntos
        adjuntos={docsConArchivo.map((o) => ({
          id: o.id,
          url: o.docUrl!,
          nombre: o.docNombre ?? `Oferta — ${o.constructorNombre}`,
          mimeType: adivinarMimeType(o.docNombre ?? o.docUrl!),
          createdAt: o.fechaOferta ?? o.createdAt,
        }))}
        indice={visorIdx}
        onIndiceChange={setVisorIdx}
      />
    </div>
  )
}
