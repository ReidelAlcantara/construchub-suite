// ===================================================================
// SECCIONES VINCULADAS: Expedientes de Obra (v1.35.0)
// ===================================================================
// Secciones del expediente detallado que muestran información
// gestionada en otros módulos (cartas límites, áreas, certificaciones,
// fotos, almacén) más la sección de documentación complementaria
// (documentos no evaluativos del expediente).
// Extraídas de expediente-detallado-screen.tsx.
// ===================================================================

'use client'

import { useMemo, useState } from 'react'
import {
  ChevronRight, Plus, Trash2, ExternalLink, Eye, Loader2, ScrollText, HardHat,
  Camera, Warehouse, FileText, FileCheck2,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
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
import { CartasLimitesPanel } from '@/presentation/components/obras/cartas-limites-panel'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import {
  useAgregarDocumento,
  useEliminarDocumento,
  type ExpedienteDetalladoData,
  type ExpedienteItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import { CATALOGO_TIPOS_DOCUMENTO, etiquetaTipoDocumento } from '@/domain/expediente-obra'
import type { TipoDocumentoExpediente } from '@/domain/types'
import { formatFechaUTC } from '@/lib/format'
import { toast } from 'sonner'
import { CargandoSeccion, BadgeResultado, iconTipoDoc, labelTipoDoc } from './expediente-helpers'
import { formatCUP } from './expediente-secciones'

// ===================================================================
// Sección: Documentación complementaria del expediente
// ===================================================================
// Documentos NO evaluativos y de apoyo (planos, licencias,
// especificaciones, cronogramas históricos, etc.). Los documentos de
// la conformación (actas, dictámenes, comunicaciones) viven en sus
// fases correspondientes.
// ===================================================================

export function DocumentosSeccion({ expediente }: { expediente: ExpedienteItem | null | undefined }) {
  const { offline } = usePuedeEscribir()
  const agregar = useAgregarDocumento()
  const eliminar = useEliminarDocumento()
  const [dialogOpen, setDialogOpen] = useState(false)
  // Visor in-app: índice del documento visible (null = cerrado)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)

  const [tipo, setTipo] = useState<TipoDocumentoExpediente>('PLANO')
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [archivo, setArchivo] = useState<File | null>(null)
  // v1.44.0: progreso porcentual de la subida del archivo (XHR)
  const [progreso, setProgreso] = useState(0)

  // Solo documentos NO conformación (los de la conformación viven en
  // sus fases con campos especiales).
  const documentos = (expediente?.documentos ?? [])
    .filter((d) => !(CATALOGO_TIPOS_DOCUMENTO[d.tipo]?.conformacion ?? false))
    .slice()
    .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())

  const docsConArchivo = documentos.filter((d) => d.url)

  const tiposDisponibles = useMemo(
    () =>
      (Object.keys(CATALOGO_TIPOS_DOCUMENTO) as TipoDocumentoExpediente[]).filter(
        (t) => !(CATALOGO_TIPOS_DOCUMENTO[t]?.conformacion ?? false),
      ),
    [],
  )

  const limpiarFormulario = () => {
    setTipo('PLANO')
    setTitulo('')
    setDescripcion('')
    setFecha(new Date().toISOString().split('T')[0])
    setArchivo(null)
    setProgreso(0)
  }

  const handleAgregar = async () => {
    if (!expediente || !titulo.trim()) {
      toast.error('El título del documento es obligatorio')
      return
    }
    try {
      if (archivo) setProgreso(1)
      await agregar.mutateAsync({
        expedienteId: expediente.id,
        tipo,
        titulo: titulo.trim(),
        descripcion: descripcion || undefined,
        fecha,
        archivo,
        onProgreso: setProgreso,
      })
      toast.success('Documento agregado al expediente')
      setDialogOpen(false)
      limpiarFormulario()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al agregar documento')
    } finally {
      setProgreso(0)
    }
  }

  const handleEliminar = async (docId: string, docTitulo: string) => {
    if (!expediente) return
    try {
      await eliminar.mutateAsync({ expedienteId: expediente.id, docId })
      toast.success(`Documento "${docTitulo}" eliminado`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {documentos.length === 0
            ? 'Planos, licencias, especificaciones, cronogramas y otros documentos de apoyo.'
            : `${documentos.length} documento(s) complementario(s).`}
        </p>
        {!offline && expediente && (
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            Añadir documento
          </Button>
        )}
      </div>

      {documentos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
          <FileCheck2 className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
          <p className="text-xs text-muted-foreground">
            Los documentos complementarios aparecerán aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {documentos.map((doc) => {
            const Icon = iconTipoDoc(doc.tipo)
            return (
              <div
                key={doc.id}
                className="flex items-start gap-3 rounded-lg border border-border/50 bg-card/60 p-3"
              >
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium truncate">{doc.titulo}</p>
                    {doc.numero && (
                      <Badge variant="outline" className="text-[9px] font-mono shrink-0">
                        No. {doc.numero}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[9px] shrink-0">
                      {labelTipoDoc(doc.tipo)}
                    </Badge>
                    {doc.resultado && doc.resultado !== 'N_A' && (
                      <BadgeResultado resultado={doc.resultado} />
                    )}
                  </div>
                  {doc.descripcion && (
                    <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                      {doc.descripcion}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {formatFechaUTC(doc.fecha)}
                    </span>
                    {doc.url && (
                      <>
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-primary hover:underline flex items-center gap-1"
                        >
                          {doc.nombreArchivo ?? 'Ver archivo'}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        <button
                          type="button"
                          className="text-[10px] text-primary hover:text-primary/70 flex items-center gap-0.5"
                          onClick={() => setVisorIdx(docsConArchivo.findIndex((d) => d.id === doc.id))}
                          title="Ver en la aplicación"
                        >
                          <Eye className="h-3 w-3" />
                          Ver
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {!offline && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-red-500 flex-shrink-0"
                    onClick={() => handleEliminar(doc.id, doc.titulo)}
                    disabled={eliminar.isPending}
                    aria-label={`Eliminar documento ${doc.titulo}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Diálogo: añadir documento complementario */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Añadir documento complementario</DialogTitle>
            <DialogDescription>
              Plano, licencia, especificación, cronograma u otro documento de apoyo, con archivo
              opcional.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="doc-tipo">Tipo de documento</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoDocumentoExpediente)}>
                <SelectTrigger id="doc-tipo" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {tiposDisponibles.map((t) => (
                    <SelectItem key={t} value={t}>
                      {etiquetaTipoDocumento(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-titulo">Título *</Label>
              <Input
                id="doc-titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej: Plano de cimentación"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-descripcion">Descripción</Label>
              <Textarea
                id="doc-descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Detalles del documento (opcional)"
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-fecha">Fecha del documento</Label>
              <Input
                id="doc-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Archivo (PDF o imagen, opcional)</Label>
              {/* v1.44.0: selector moderno con progreso porcentual */}
              <SelectorArchivo
                idHtml="doc-archivo"
                archivo={archivo}
                onArchivoChange={setArchivo}
                subiendo={agregar.isPending && !!archivo}
                progreso={progreso}
                mimes={['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif']}
                accept=".pdf,.jpg,.jpeg,.png,.webp,.gif"
                etiqueta="Arrastre el archivo o haga clic (opcional)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAgregar} disabled={agregar.isPending || !titulo.trim()}>
              {agregar.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  {archivo ? `Subiendo… ${progreso}%` : 'Guardando…'}
                </>
              ) : (
                <><Plus className="h-3.5 w-3.5 mr-1.5" /> Añadir documento</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Visor in-app de los archivos del expediente (PDF/imagen) */}
      <VisorAdjuntos
        adjuntos={docsConArchivo.map((d) => ({
          id: d.id,
          url: d.url!,
          nombre: d.nombreArchivo ?? d.titulo,
          mimeType: adivinarMimeType(d.nombreArchivo ?? d.url!),
          createdAt: d.fecha,
        }))}
        indice={visorIdx}
        onIndiceChange={setVisorIdx}
      />
    </div>
  )
}

// ===================================================================
// Sección: Cartas Límites (resumen + gestión embebida)
// ===================================================================

export function CartasLimitesSeccion({
  objetoId,
  nombreObjeto,
  nombreObra,
  detallado,
}: {
  objetoId: string
  nombreObjeto: string
  nombreObra: string
  detallado: ExpedienteDetalladoData | undefined
}) {
  const [gestionando, setGestionando] = useState(false)
  const cartas = detallado?.cartasLimites ?? []

  if (!detallado) return <CargandoSeccion />

  if (cartas.length === 0 && !gestionando) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
          <ScrollText className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
          <p className="text-xs text-muted-foreground">
            Sin cartas límites registradas. Créelas para controlar el gasto por especialidad.
          </p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => setGestionando(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            Crear cartas límites
          </Button>
        </div>
      </div>
    )
  }

  if (!gestionando) {
    return (
      <div className="space-y-3">
        {/* Resumen por especialidad */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {cartas.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-card/60 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">{c.titulo}</p>
                <p className="text-[10px] text-muted-foreground">
                  {c.especialidad} · {c.cantidadItems} partida(s) · {c.moneda}
                </p>
              </div>
              <p className="text-xs font-mono font-bold flex-shrink-0">
                {new Intl.NumberFormat('es-CU', { maximumFractionDigits: 2 }).format(c.valorTotal)}
              </p>
            </div>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={() => setGestionando(true)}>
          <ChevronRight className="h-3.5 w-3.5 mr-1" />
          Gestionar cartas límites
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <CartasLimitesPanel
        objetoObraId={objetoId}
        nombreObjeto={nombreObjeto}
        nombreObra={nombreObra}
      />
      <Button size="sm" variant="ghost" onClick={() => setGestionando(false)}>
        Ocultar gestión
      </Button>
    </div>
  )
}

// ===================================================================
// Sección: Áreas de Ejecución (resumen)
// ===================================================================

export function AreasSeccion({ detallado }: { detallado: ExpedienteDetalladoData | undefined }) {
  if (!detallado) return <CargandoSeccion />
  const { cantidadAreas, valorTotal, tiposTrabajo } = detallado.areasEjecucion

  if (cantidadAreas === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
        <HardHat className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">
          Sin áreas de ejecución. Se crean desde el detalle del objeto de obra.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="rounded-lg border border-border/50 bg-card/60 px-3 py-2">
          <p className="text-[10px] uppercase text-muted-foreground font-semibold">Áreas raíz</p>
          <p className="text-sm font-mono font-bold">{cantidadAreas}</p>
        </div>
        <div className="rounded-lg border border-border/50 bg-card/60 px-3 py-2">
          <p className="text-[10px] uppercase text-muted-foreground font-semibold">Valor ejecutado</p>
          <p className="text-sm font-mono font-bold">{formatCUP(valorTotal)}</p>
        </div>
        <div className="rounded-lg border border-border/50 bg-card/60 px-3 py-2 col-span-2 sm:col-span-1">
          <p className="text-[10px] uppercase text-muted-foreground font-semibold">Tipos de trabajo</p>
          <p className="text-sm font-mono font-bold">{tiposTrabajo.length}</p>
        </div>
      </div>
      {tiposTrabajo.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tiposTrabajo.map((t) => (
            <Badge key={t} variant="outline" className="text-[10px]">
              {t}
            </Badge>
          ))}
        </div>
      )}
      <p className="text-[10px] text-muted-foreground">
        Gestione el árbol de áreas y cantidades desde el detalle del objeto de obra (módulo Obras).
      </p>
    </div>
  )
}

// ===================================================================
// Sección: Certificaciones (resumen)
// ===================================================================

export function CertificacionesSeccion({ detallado }: { detallado: ExpedienteDetalladoData | undefined }) {
  if (!detallado) return <CargandoSeccion />
  const certificaciones = detallado.certificaciones

  if (certificaciones.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
        <FileText className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">
          Sin certificaciones registradas. Se crean desde el módulo Presupuestos → Certificaciones.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
      {certificaciones.map((c) => (
        <div
          key={c.id}
          className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/60 px-3 py-2"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs font-medium">{c.mes}</p>
              {c.numeroFactura && (
                <span className="text-[10px] text-muted-foreground">Factura {c.numeroFactura}</span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {formatFechaUTC(c.fecha)}
              {c.constructorNombre ? ` · ${c.constructorNombre}` : ''}
            </p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-xs font-mono font-bold">{formatCUP(c.totalFactura)}</p>
            <Badge
              variant="outline"
              className={
                c.pagada
                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
              }
            >
              {c.pagada ? 'Pagada' : 'Pendiente'}
            </Badge>
          </div>
        </div>
      ))}
      <p className="text-[10px] text-muted-foreground">
        Gestione certificaciones y pagos desde el módulo Presupuestos → Certificaciones.
      </p>
    </div>
  )
}

// ===================================================================
// Sección: Registro Fotográfico (resumen)
// ===================================================================

export function FotosSeccion({ detallado }: { detallado: ExpedienteDetalladoData | undefined }) {
  if (!detallado) return <CargandoSeccion />
  const fotos = detallado.fotos

  if (fotos.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
        <Camera className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">
          Sin fotos registradas. Suba fotos desde el módulo Fotos de Obras.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {fotos.map((f) => (
          <a
            key={f.id}
            href={f.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative aspect-square rounded-lg overflow-hidden border border-border/50"
            title={f.descripcion ?? f.nombre}
          >
            <img
              src={f.url}
              alt={f.descripcion ?? f.nombre}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
              loading="lazy"
            />
            <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[8px] px-1 py-0.5 truncate">
              {f.periodo}
            </span>
          </a>
        ))}
      </div>
      <p className="text-[10px] text-muted-foreground">
        Mostrando las últimas {fotos.length} foto(s). Suba más desde el módulo Fotos de Obras.
      </p>
    </div>
  )
}

// ===================================================================
// Sección: Almacén Vinculado (vales + facturas comerciales)
// ===================================================================

export function AlmacenSeccion({ detallado }: { detallado: ExpedienteDetalladoData | undefined }) {
  if (!detallado) return <CargandoSeccion />
  const { vales, facturasComerciales } = detallado

  if (vales.length === 0 && facturasComerciales.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
        <Warehouse className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">
          Sin vales ni facturas comerciales asociados. Se crean desde el módulo Almacén.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {vales.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
            Vales de salida ({vales.length})
          </p>
          {vales.map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/60 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium">
                  {formatFechaUTC(v.fecha)}
                  {v.clienteNombre ? ` · ${v.clienteNombre}` : ''}
                </p>
                {v.observaciones && (
                  <p className="text-[10px] text-muted-foreground truncate">{v.observaciones}</p>
                )}
              </div>
              <Badge variant="outline" className="text-[9px] flex-shrink-0">
                {v.estado}
              </Badge>
            </div>
          ))}
        </div>
      )}
      {facturasComerciales.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
            Facturas comerciales ({facturasComerciales.length})
          </p>
          {facturasComerciales.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-card/60 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium">
                  {formatFechaUTC(f.fecha)}
                  {f.clienteNombre ? ` · ${f.clienteNombre}` : ''}
                </p>
                {f.observaciones && (
                  <p className="text-[10px] text-muted-foreground truncate">{f.observaciones}</p>
                )}
              </div>
              <Badge variant="outline" className="text-[9px] flex-shrink-0">
                {f.estado}
              </Badge>
            </div>
          ))}
        </div>
      )}
      <p className="text-[10px] text-muted-foreground">
        Gestione vales y facturas desde el módulo Almacén.
      </p>
    </div>
  )
}
