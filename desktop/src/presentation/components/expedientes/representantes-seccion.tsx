// ===================================================================
// SECCIÓN: Representantes Designados (v1.35.0 — Fase 3)
// ===================================================================
// Documento de designación de representantes para la atención y
// control del objeto de obra: uno presentado por el INVERSIONISTA y
// otro por el CONSTRUCTOR. Cada designación registra la entidad, el
// representante, su cargo, la fecha y anexa su documento (PDF o
// foto). Las entidades se vinculan con el módulo Configuración.
// ===================================================================

'use client'

import { useState } from 'react'
import {
  Plus, Trash2, ExternalLink, Eye, Loader2, Save, X, Building2, User,
  Briefcase, CalendarDays, FileCheck2,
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
import { VisorAdjuntos, adivinarMimeType } from '@/presentation/components/compartidos/visor-adjunto'
import { SelectorArchivo } from '@/presentation/components/compartidos/selector-archivo'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import { useConfiguracionPorTipo } from '@/presentation/viewmodels/configuracion.viewmodel'
import {
  useCrearRepresentante,
  useEliminarRepresentante,
  type RepresentanteDesignadoItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import type { RolRepresentante } from '@/domain/types'
import { formatFechaUTC } from '@/lib/format'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const OPCION_MANUAL = '__manual__'

interface FormularioRep {
  entidadItemId: string
  entidadNombre: string
  representanteNombre: string
  cargo: string
  fechaDesignacion: string
  observaciones: string
  archivo: File | null
}

const FORMULARIO_VACIO: FormularioRep = {
  entidadItemId: '',
  entidadNombre: '',
  representanteNombre: '',
  cargo: '',
  fechaDesignacion: new Date().toISOString().split('T')[0],
  observaciones: '',
  archivo: null,
}

function DialogoRepresentante({
  rol,
  expedienteId,
  open,
  onOpenChange,
}: {
  rol: RolRepresentante
  expedienteId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const crear = useCrearRepresentante()
  // Inversionista → entidades inversionistas/clientes; Constructor → constructores
  const { data: entidades = [] } = useConfiguracionPorTipo(
    rol === 'INVERSIONISTA' ? 'ENTIDAD_INVERSIONISTA' : 'CONSTRUCTOR',
  )
  const { data: clientes = [] } = useConfiguracionPorTipo('CLIENTE')
  const opciones = rol === 'INVERSIONISTA' ? [...entidades, ...clientes] : entidades

  const [form, setForm] = useState<FormularioRep>(FORMULARIO_VACIO)
  // v1.44.0: progreso porcentual de la subida del documento (XHR)
  const [progreso, setProgreso] = useState(0)

  const handleEntidadChange = (value: string) => {
    if (value === OPCION_MANUAL) {
      setForm((f) => ({ ...f, entidadItemId: '', entidadNombre: '' }))
    } else {
      const item = opciones.find((o) => o.id === value)
      setForm((f) => ({ ...f, entidadItemId: value, entidadNombre: item?.nombre ?? '' }))
    }
  }

  const handleGuardar = async () => {
    if (!form.entidadNombre.trim() || !form.representanteNombre.trim()) {
      toast.error('La entidad y el representante son obligatorios')
      return
    }
    try {
      if (form.archivo) setProgreso(1)
      await crear.mutateAsync({
        expedienteId,
        rol,
        entidadItemId: form.entidadItemId || null,
        entidadNombre: form.entidadNombre,
        representanteNombre: form.representanteNombre,
        cargo: form.cargo || null,
        fechaDesignacion: form.fechaDesignacion || null,
        observaciones: form.observaciones || null,
        archivo: form.archivo,
        onProgreso: setProgreso,
      })
      toast.success('Designación registrada')
      setForm(FORMULARIO_VACIO)
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al registrar designación')
    } finally {
      setProgreso(0)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Designar representante del {rol === 'INVERSIONISTA' ? 'inversionista' : 'constructor'}
          </DialogTitle>
          <DialogDescription>
            Documento de designación para la atención y control del objeto de obra, con su PDF o
            foto.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-2">
            <Label>Entidad que designa</Label>
            <Select value={form.entidadItemId || OPCION_MANUAL} onValueChange={handleEntidadChange}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar entidad..." />
              </SelectTrigger>
              <SelectContent>
                {opciones.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.nombre}
                    {o.nit ? ` · NIT ${o.nit}` : ''}
                  </SelectItem>
                ))}
                <SelectItem value={OPCION_MANUAL}>Otra (escribir manualmente)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[10px] text-muted-foreground">
              Vinculada con el módulo Configuración
              {rol === 'INVERSIONISTA' ? ' (entidades inversionistas/clientes)' : ' (constructores)'}.
            </p>
          </div>

          {!form.entidadItemId && (
            <div className="space-y-2">
              <Label htmlFor="rep-entidad">Entidad (manual)</Label>
              <Input
                id="rep-entidad"
                value={form.entidadNombre}
                onChange={(e) => setForm((f) => ({ ...f, entidadNombre: e.target.value }))}
                placeholder="Nombre de la entidad"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="rep-nombre">Representante designado</Label>
              <Input
                id="rep-nombre"
                value={form.representanteNombre}
                onChange={(e) => setForm((f) => ({ ...f, representanteNombre: e.target.value }))}
                placeholder="Nombre y apellidos"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rep-cargo">Cargo</Label>
              <Input
                id="rep-cargo"
                value={form.cargo}
                onChange={(e) => setForm((f) => ({ ...f, cargo: e.target.value }))}
                placeholder="Ej: Jefe de obra, Especialista"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="rep-fecha">Fecha del documento</Label>
            <Input
              id="rep-fecha"
              type="date"
              value={form.fechaDesignacion}
              onChange={(e) => setForm((f) => ({ ...f, fechaDesignacion: e.target.value }))}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="rep-obs">Observaciones</Label>
            <Textarea
              id="rep-obs"
              value={form.observaciones}
              onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
              placeholder="Alcance de la representación..."
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label>Documento de designación (PDF o Foto)</Label>
            {/* v1.44.0: selector moderno con progreso porcentual */}
            <SelectorArchivo
              idHtml="rep-archivo"
              archivo={form.archivo}
              onArchivoChange={(archivo) => setForm((f) => ({ ...f, archivo }))}
              subiendo={crear.isPending && !!form.archivo}
              progreso={progreso}
              etiqueta="Documento de designación"
            />
          </div>
        </div>

        <DialogFooter>
          <Button size="sm" onClick={handleGuardar} disabled={crear.isPending}>
            {crear.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                {form.archivo ? `Subiendo… ${progreso}%` : 'Guardando…'}
              </>
            ) : (
              <><Save className="h-3.5 w-3.5 mr-1.5" /> Guardar designación</>
            )}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
            <X className="h-3.5 w-3.5 mr-1" />
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TarjetaRol({
  rol,
  titulo,
  descripcion,
  expedienteId,
  representantes,
}: {
  rol: RolRepresentante
  titulo: string
  descripcion: string
  expedienteId: string
  representantes: RepresentanteDesignadoItem[]
}) {
  const { offline } = usePuedeEscribir()
  const eliminar = useEliminarRepresentante()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)

  const delRol = representantes.filter((r) => r.rol === rol)
  const vigente = delRol[delRol.length - 1] // último registrado = vigente
  const docsConArchivo = delRol.filter((r) => r.docUrl)

  return (
    <div
      className={cn(
        'rounded-lg border p-3 space-y-2',
        vigente
          ? rol === 'INVERSIONISTA'
            ? 'border-sky-500/30 bg-sky-500/5'
            : 'border-violet-500/30 bg-violet-500/5'
          : 'border-dashed border-border/60',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5" />
            {titulo}
          </p>
          <p className="text-[10px] text-muted-foreground">{descripcion}</p>
        </div>
        {!offline && (
          <Button size="sm" variant="outline" className="h-7 text-[10px]" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3 w-3 mr-1" /> Designar
          </Button>
        )}
      </div>

      {vigente ? (
        <div className="space-y-1.5">
          {delRol
            .slice()
            .reverse()
            .map((rep, idx) => (
              <div
                key={rep.id}
                className={cn(
                  'rounded-md border bg-card/60 px-3 py-2',
                  idx === 0 ? 'border-border/60' : 'border-border/30 opacity-80',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate flex items-center gap-1">
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      {rep.representanteNombre}
                    </p>
                    <div className="flex items-center gap-3 mt-0.5 flex-wrap text-[10px] text-muted-foreground">
                      <span className="truncate flex items-center gap-1">
                        <Building2 className="h-3 w-3" /> {rep.entidadNombre}
                      </span>
                      {rep.cargo && (
                        <span className="flex items-center gap-1">
                          <Briefcase className="h-3 w-3" /> {rep.cargo}
                        </span>
                      )}
                      {rep.fechaDesignacion && (
                        <span className="font-mono flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" />
                          {formatFechaUTC(rep.fechaDesignacion)}
                        </span>
                      )}
                    </div>
                    {rep.docUrl && (
                      <div className="flex items-center gap-2 mt-1">
                        <a
                          href={rep.docUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-primary hover:underline flex items-center gap-1"
                        >
                          {rep.docNombre ?? 'Ver documento'}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        <button
                          type="button"
                          className="text-[10px] text-primary hover:text-primary/70 flex items-center gap-0.5"
                          onClick={() =>
                            setVisorIdx(docsConArchivo.findIndex((d) => d.id === rep.id))
                          }
                          title="Ver en la aplicación"
                        >
                          <Eye className="h-3 w-3" /> Ver
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    {idx === 0 && delRol.length > 1 && (
                      <Badge variant="outline" className="text-[9px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                        Vigente
                      </Badge>
                    )}
                    {!offline && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-red-500"
                        onClick={() => {
                          eliminar.mutate(
                            { expedienteId, representanteId: rep.id },
                            {
                              onSuccess: () =>
                                toast.success('Designación eliminada'),
                              onError: (e) =>
                                toast.error(e instanceof Error ? e.message : 'Error'),
                            },
                          )
                        }}
                        aria-label={`Eliminar designación de ${rep.representanteNombre}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-border/50 px-3 py-3 text-center">
          <FileCheck2 className="h-5 w-5 mx-auto mb-1 text-muted-foreground/40" />
          <p className="text-[11px] text-muted-foreground">Sin designación registrada</p>
        </div>
      )}

      {/* Visor in-app del documento de designación */}
      <VisorAdjuntos
        adjuntos={docsConArchivo.map((r) => ({
          id: r.id,
          url: r.docUrl!,
          nombre: r.docNombre ?? `Designación — ${r.representanteNombre}`,
          mimeType: adivinarMimeType(r.docNombre ?? r.docUrl!),
          createdAt: r.fechaDesignacion ?? r.createdAt,
        }))}
        indice={visorIdx}
        onIndiceChange={setVisorIdx}
      />

      <DialogoRepresentante rol={rol} expedienteId={expedienteId} open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  )
}

export function RepresentantesSeccion({
  expedienteId,
  representantes,
  entidadInversionista,
}: {
  expedienteId: string
  representantes: RepresentanteDesignadoItem[]
  entidadInversionista?: string | null
}) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Un documento por el inversionista y otro por el constructor, para la atención y control
        del objeto de obra.
        {entidadInversionista ? ` Inversionista del objeto: ${entidadInversionista}.` : ''}
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <TarjetaRol
          rol="INVERSIONISTA"
          titulo="Por el Inversionista"
          descripcion="Representante designado por la entidad inversionista"
          expedienteId={expedienteId}
          representantes={representantes}
        />
        <TarjetaRol
          rol="CONSTRUCTOR"
          titulo="Por el Constructor"
          descripcion="Representante designado por la entidad constructora"
          expedienteId={expedienteId}
          representantes={representantes}
        />
      </div>
    </div>
  )
}
