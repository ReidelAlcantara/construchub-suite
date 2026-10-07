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
// ===================================================================

'use client'

import { useState } from 'react'
import {
  Plus, Trash2, ExternalLink, Eye, Loader2, Save, X, Building2, Check,
  Ban, Clock, FileCheck2, Pencil, AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { VisorAdjuntos, adivinarMimeType } from '@/presentation/components/compartidos/visor-adjunto'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { useConfiguracionPorTipo } from '@/presentation/viewmodels/configuracion.viewmodel'
import {
  useCrearOferta,
  useActualizarOferta,
  useEliminarOferta,
  type SolicitudOfertaItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import { evaluarOfertas, MIN_CONSTRUCTORES_OFERTA } from '@/domain/expediente-obra'
import { formatFechaUTC } from '@/lib/format'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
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
}: {
  expedienteId: string
  ofertas: SolicitudOfertaItem[]
  constructorObjeto: string
}) {
  const { offline } = usePuedeEscribir()
  const crear = useCrearOferta()
  const actualizar = useActualizarOferta()
  const eliminar = useEliminarOferta()
  const { data: constructoresConfig = [] } = useConfiguracionPorTipo('CONSTRUCTOR')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editandoOfertaId, setEditandoOfertaId] = useState<string | null>(null)
  const [form, setForm] = useState<FormularioOferta>(FORMULARIO_VACIO)

  // Diálogo de aceptación (confirmación + propagar constructor)
  const [ofertaAAceptar, setOfertaAAceptar] = useState<SolicitudOfertaItem | null>(null)
  const [propagar, setPropagar] = useState(true)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)

  const evaluacion = evaluarOfertas(ofertas)
  const docsConArchivo = ofertas.filter((o) => o.docUrl)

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
        })
        toast.success('Solicitud de oferta registrada')
      }
      setDialogOpen(false)
      setEditandoOfertaId(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar oferta')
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
      {/* Resumen de la licitación */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs text-muted-foreground">{evaluacion.detalle}</p>
        {!offline && (
          <Button size="sm" onClick={abrirCrear}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            Añadir oferta
          </Button>
        )}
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
      ) : (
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
              <Label htmlFor="oferta-archivo">Oferta presentada (PDF o Foto)</Label>
              <Input
                id="oferta-archivo"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setForm((f) => ({ ...f, archivo: e.target.files?.[0] ?? null }))}
              />
              {form.archivo && (
                <p className="text-[10px] text-muted-foreground">
                  Archivo seleccionado: {form.archivo.name} ({(form.archivo.size / 1024).toFixed(0)} KB)
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button size="sm" onClick={handleGuardar} disabled={crear.isPending || actualizar.isPending}>
              {crear.isPending || actualizar.isPending ? (
                <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Guardando...</>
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
