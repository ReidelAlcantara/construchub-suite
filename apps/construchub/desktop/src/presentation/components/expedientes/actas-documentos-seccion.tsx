// ===================================================================
// SECCIÓN: Actas y Documentos del Expediente (v1.35.0)
// ===================================================================
// Sección configurable que gestiona una LISTA de documentos del
// expediente filtrada por tipos: actas de inicio, dictámenes
// técnicos (aprobatorios/negativos), comunicaciones de oferta, actas
// de trabajos ocultos, de paralización, de revisión de certificación
// (con vínculo a la certificación revisada), de terminación y de
// entrega al explotador. Cada documento anexa su PDF o foto.
// Reutilizada por las 5 fases del expediente detallado.
// ===================================================================

'use client'

import { useMemo, useState } from 'react'
import {
  Plus, Trash2, ExternalLink, Eye, Loader2, FileCheck2, Save, X,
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
import {
  useAgregarDocumento,
  useEliminarDocumento,
  type DocumentoItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import type { TipoDocumentoExpediente } from '@/domain/types'
import { CATALOGO_TIPOS_DOCUMENTO } from '@/domain/expediente-obra'
import { formatFechaUTC } from '@/lib/format'
import { toast } from 'sonner'
import { BadgeResultado, iconTipoDoc, labelTipoDoc } from './expediente-helpers'
import { formatCUP } from './expediente-secciones'

export interface ActasDocumentosSeccionProps {
  expedienteId: string
  /** Todos los documentos del expediente (la sección filtra por tipos). */
  documentos: DocumentoItem[]
  /** Tipos gestionados por esta sección. */
  tipos: TipoDocumentoExpediente[]
  /** Título del botón de añadir (ej. "Añadir dictamen"). */
  etiquetaAnadir: string
  /** ¿Los documentos llevan resultado APROBATORIO/NEGATIVO? */
  requiereResultado?: boolean
  /** ¿Permitir vincular con una certificación (actas de revisión)? */
  permiteRefCertificacion?: boolean
  /** Certificaciones del objeto para el vínculo (opcional). */
  certificaciones?: Array<{
    id: string
    mes: string
    numeroFactura: string | null
    totalFactura: number
  }>
  /** Título automático sugerido al añadir (por tipo). */
  tituloSugerido?: (tipo: TipoDocumentoExpediente) => string
}

export function ActasDocumentosSeccion({
  expedienteId,
  documentos,
  tipos,
  etiquetaAnadir,
  requiereResultado = false,
  permiteRefCertificacion = false,
  certificaciones = [],
  tituloSugerido,
}: ActasDocumentosSeccionProps) {
  const { offline } = usePuedeEscribir()
  const agregar = useAgregarDocumento()
  const eliminar = useEliminarDocumento()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)

  const [tipo, setTipo] = useState<TipoDocumentoExpediente>(tipos[0])
  const [titulo, setTitulo] = useState('')
  const [numero, setNumero] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [resultado, setResultado] = useState<'APROBATORIO' | 'NEGATIVO'>('NEGATIVO')
  const [refCertificacionId, setRefCertificacionId] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  // v1.44.0: progreso porcentual de la subida del archivo (XHR)
  const [progreso, setProgreso] = useState(0)

  // Documentos de esta sección (filtrados por tipos, más recientes primero)
  const documentosSeccion = useMemo(
    () =>
      documentos
        .filter((d) => tipos.includes(d.tipo))
        .slice()
        .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()),
    [documentos, tipos],
  )

  const docsConArchivo = documentosSeccion.filter((d) => d.url)

  const limpiarFormulario = () => {
    setTipo(tipos[0])
    setTitulo('')
    setNumero('')
    setDescripcion('')
    setFecha(new Date().toISOString().split('T')[0])
    setResultado('NEGATIVO')
    setRefCertificacionId('')
    setArchivo(null)
    setProgreso(0)
  }

  const abrirDialogo = () => {
    limpiarFormulario()
    setDialogOpen(true)
  }

  const handleTipoChange = (nuevoTipo: TipoDocumentoExpediente) => {
    setTipo(nuevoTipo)
    if (tituloSugerido) setTitulo(tituloSugerido(nuevoTipo))
  }

  const handleAgregar = async () => {
    if (!titulo.trim()) {
      toast.error('El título del documento es obligatorio')
      return
    }
    try {
      if (archivo) setProgreso(1)
      await agregar.mutateAsync({
        expedienteId,
        tipo,
        titulo: titulo.trim(),
        descripcion: descripcion || undefined,
        fecha,
        numero: numero.trim() || undefined,
        ...(requiereResultado ? { resultado } : {}),
        ...(permiteRefCertificacion && refCertificacionId
          ? { refCertificacionId }
          : {}),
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
    try {
      await eliminar.mutateAsync({ expedienteId, docId })
      toast.success(`Documento "${docTitulo}" eliminado`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar')
    }
  }

  const tipoEvaluativo = CATALOGO_TIPOS_DOCUMENTO[tipo]?.evaluativo ?? false

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {documentosSeccion.length === 0
            ? 'Aún no hay documentos de este tipo en el expediente.'
            : `${documentosSeccion.length} documento(s).`}
        </p>
        {!offline && (
          <Button size="sm" onClick={abrirDialogo}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            {etiquetaAnadir}
          </Button>
        )}
      </div>

      {documentosSeccion.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
          <FileCheck2 className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
          <p className="text-xs text-muted-foreground">
            Los documentos se anexarán aquí a medida que se registren (imagen o PDF).
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {documentosSeccion.map((doc) => {
            const Icon = iconTipoDoc(doc.tipo)
            const certificacionVinculada = certificaciones.find(
              (c) => c.id === doc.refCertificacionId,
            )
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
                    {certificacionVinculada && (
                      <Badge variant="outline" className="text-[9px] bg-indigo-500/10 text-indigo-500 border-indigo-500/20">
                        Revisa: {certificacionVinculada.mes}
                      </Badge>
                    )}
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
                          onClick={() =>
                            setVisorIdx(docsConArchivo.findIndex((d) => d.id === doc.id))
                          }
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
                    aria-label={`Eliminar ${doc.titulo}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Diálogo: añadir documento */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{etiquetaAnadir}</DialogTitle>
            <DialogDescription>
              Se anexa al expediente como imagen o PDF, con su número y fecha.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {tipos.length > 1 && (
              <div className="space-y-2">
                <Label>Tipo de documento</Label>
                <Select value={tipo} onValueChange={(v) => handleTipoChange(v as TipoDocumentoExpediente)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {tipos.map((t) => (
                      <SelectItem key={t} value={t}>{labelTipoDoc(t)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="doc-titulo">Título</Label>
                <Input
                  id="doc-titulo"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ej: Dictamen Técnico No. 1"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="doc-numero">Número</Label>
                <Input
                  id="doc-numero"
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  placeholder="Ej: 2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="doc-fecha">Fecha</Label>
                <Input
                  id="doc-fecha"
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                />
              </div>
              {requiereResultado && tipoEvaluativo && (
                <div className="space-y-2">
                  <Label>Resultado</Label>
                  <Select
                    value={resultado}
                    onValueChange={(v) => setResultado(v as 'APROBATORIO' | 'NEGATIVO')}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NEGATIVO">Negativo</SelectItem>
                      <SelectItem value="APROBATORIO">Aprobatorio</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground">
                    Pueden registrarse varios NEGATIVOS hasta solventar los problemas; el
                    APROBATORIO cierra el ciclo.
                  </p>
                </div>
              )}
            </div>

            {permiteRefCertificacion && tipo === 'ACTA_REVISION_CERTIFICACION' && (
              <div className="space-y-2">
                <Label>Certificación revisada</Label>
                <Select value={refCertificacionId} onValueChange={setRefCertificacionId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar certificación..." />
                  </SelectTrigger>
                  <SelectContent>
                    {certificaciones.length === 0 ? (
                      <SelectItem value="" disabled>
                        Sin certificaciones registradas
                      </SelectItem>
                    ) : (
                      certificaciones.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.mes}
                          {c.numeroFactura ? ` · Factura ${c.numeroFactura}` : ''} · {formatCUP(c.totalFactura)}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="doc-descripcion">Descripción / observaciones</Label>
              <Textarea
                id="doc-descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Problemas detectados, acuerdos, alcance..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Documento (PDF o Foto)</Label>
              {/* v1.44.0: selector moderno — arrastrar-y-soltar + vista
                  previa + barra de progreso con porcentaje durante la
                  subida (antes un <Input type="file"> plano sin feedback). */}
              <SelectorArchivo
                idHtml="doc-archivo"
                archivo={archivo}
                onArchivoChange={setArchivo}
                subiendo={agregar.isPending && !!archivo}
                progreso={progreso}
              />
            </div>
          </div>

          <DialogFooter>
            <Button size="sm" onClick={handleAgregar} disabled={agregar.isPending}>
              {agregar.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  {archivo ? `Subiendo… ${progreso}%` : 'Guardando…'}
                </>
              ) : (
                <><Save className="h-3.5 w-3.5 mr-1.5" /> Guardar documento</>
              )}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDialogOpen(false)}>
              <X className="h-3.5 w-3.5 mr-1" />
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Visor in-app de los archivos (PDF/imagen) */}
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
