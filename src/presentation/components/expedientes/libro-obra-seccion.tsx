// ===================================================================
// SECCIÓN: Libro de Obra (v1.35.0 — Fase 3)
// ===================================================================
// Modelo de Libro de Obra cubano amparado por la Resolución No. 742
// de 2000 del MICONS ("Reglamento del Libro de Obra", GOC-2000-850-
// O61). Registro de anotaciones consecutivas con FOLIO, fecha, texto
// y responsable; puede anexar la foto de la página del libro físico.
// Los folios los asigna el servidor (consecutivos, sin huecos).
// ===================================================================

'use client'

import { useState } from 'react'
import {
  Plus, Trash2, ExternalLink, Eye, Loader2, Save, X, BookOpen, ScrollText,
  CalendarDays, User, FileText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { VisorAdjuntos, adivinarMimeType } from '@/presentation/components/compartidos/visor-adjunto'
import { SelectorArchivo } from '@/presentation/components/compartidos/selector-archivo'
import { usePuedeEscribir } from '@/presentation/components/conexion/conexion-indicator'
import {
  useAgregarAnotacionLibro,
  useEliminarAnotacionLibro,
  type AnotacionLibroObraItem,
} from '@/presentation/viewmodels/expedientes.viewmodel'
import { MARCO_LEGAL_LIBRO_OBRA } from '@/domain/expediente-obra'
import { formatFechaLargaUTC } from '@/lib/format'
import { toast } from 'sonner'

export function LibroObraSeccion({
  expedienteId,
  anotaciones,
}: {
  expedienteId: string
  anotaciones: AnotacionLibroObraItem[]
}) {
  const { offline } = usePuedeEscribir()
  const agregar = useAgregarAnotacionLibro()
  const eliminar = useEliminarAnotacionLibro()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0])
  const [descripcion, setDescripcion] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)
  // v1.44.0: progreso porcentual de la subida de la foto (XHR)
  const [progreso, setProgreso] = useState(0)

  const docsConArchivo = anotaciones.filter((a) => a.adjuntoUrl)

  const handleAgregar = async () => {
    if (!descripcion.trim()) {
      toast.error('El texto de la anotación es obligatorio')
      return
    }
    try {
      if (archivo) setProgreso(1)
      await agregar.mutateAsync({
        expedienteId,
        fecha,
        descripcion: descripcion.trim(),
        archivo,
        onProgreso: setProgreso,
      })
      toast.success('Anotación registrada en el Libro de Obra')
      setDialogOpen(false)
      setDescripcion('')
      setArchivo(null)
      setFecha(new Date().toISOString().split('T')[0])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al registrar anotación')
    } finally {
      setProgreso(0)
    }
  }

  const handleEliminar = async (anotacion: AnotacionLibroObraItem) => {
    try {
      await eliminar.mutateAsync({ expedienteId, anotacionId: anotacion.id })
      toast.success(`Anotación del folio ${anotacion.folio} eliminada`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar anotación')
    }
  }

  return (
    <div className="space-y-3">
      {/* Marco legal del Libro de Obra (Cuba) */}
      <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
        <div className="flex items-start gap-2.5">
          <ScrollText className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              {MARCO_LEGAL_LIBRO_OBRA.resolucion} — {MARCO_LEGAL_LIBRO_OBRA.titulo}
            </p>
            <p className="text-[10px] text-muted-foreground font-mono">
              {MARCO_LEGAL_LIBRO_OBRA.gaceta}
            </p>
            <p className="text-[10px] text-muted-foreground mt-1 leading-relaxed">
              {MARCO_LEGAL_LIBRO_OBRA.descripcion}
            </p>
          </div>
        </div>
      </div>

      {/* Acciones */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {anotaciones.length === 0
            ? 'Libro de obra abierto, sin anotaciones.'
            : `${anotaciones.length} anotación(es) · Folios 1–${anotaciones[anotaciones.length - 1]?.folio}`}
        </p>
        {!offline && (
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            Anotar
          </Button>
        )}
      </div>

      {anotaciones.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/60 p-5 text-center">
          <BookOpen className="h-7 w-7 mx-auto mb-2 text-muted-foreground/40" />
          <p className="text-xs text-muted-foreground">
            Registre aquí las anotaciones de la ejecución: asistencias técnicas, indicaciones,
            comprobaciones de calidad y hechos que afecten la obra.
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {anotaciones.map((anotacion) => (
            <div
              key={anotacion.id}
              className="flex items-start gap-3 rounded-lg border border-border/50 bg-card/60 p-3"
            >
              <div className="h-9 w-11 rounded-lg bg-amber-500/10 border border-amber-500/20 flex flex-col items-center justify-center flex-shrink-0">
                <span className="text-[8px] uppercase text-amber-600 dark:text-amber-400 font-bold leading-none">
                  Folio
                </span>
                <span className="text-sm font-mono font-bold text-amber-600 dark:text-amber-400 leading-tight">
                  {anotacion.folio}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs whitespace-pre-wrap leading-relaxed">{anotacion.descripcion}</p>
                <div className="flex items-center gap-3 mt-1.5 flex-wrap text-[10px] text-muted-foreground">
                  <span className="font-mono flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" />
                    {formatFechaLargaUTC(anotacion.fecha)}
                  </span>
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    {anotacion.realizadaPorNombre}
                  </span>
                  {anotacion.adjuntoUrl && (
                    <>
                      <a
                        href={anotacion.adjuntoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline flex items-center gap-1"
                      >
                        <FileText className="h-3 w-3" />
                        {anotacion.adjuntoNombre ?? 'Ver página'}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <button
                        type="button"
                        className="text-primary hover:text-primary/70 flex items-center gap-0.5"
                        onClick={() =>
                          setVisorIdx(docsConArchivo.findIndex((d) => d.id === anotacion.id))
                        }
                        title="Ver en la aplicación"
                      >
                        <Eye className="h-3 w-3" /> Ver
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
                  onClick={() => handleEliminar(anotacion)}
                  disabled={eliminar.isPending}
                  aria-label={`Eliminar anotación ${anotacion.folio}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Diálogo: nueva anotación */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nueva anotación del Libro de Obra</DialogTitle>
            <DialogDescription>
              Se registrará con el siguiente folio consecutivo del expediente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="anot-fecha">Fecha</Label>
              <Input
                id="anot-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="anot-texto">Anotación</Label>
              <Textarea
                id="anot-texto"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Asistencia técnica, indicaciones impartidas, comprobación de calidad, hechos que afecten la ejecución..."
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label>Foto de la página del libro (opcional)</Label>
              {/* v1.44.0: selector moderno con progreso porcentual */}
              <SelectorArchivo
                idHtml="anot-archivo"
                archivo={archivo}
                onArchivoChange={setArchivo}
                subiendo={agregar.isPending && !!archivo}
                progreso={progreso}
                mimes={['image/jpeg', 'image/png', 'image/webp']}
                accept=".jpg,.jpeg,.png,.webp"
                etiqueta="Foto de la página del libro"
              />
            </div>
          </div>

          <DialogFooter>
            <Button size="sm" onClick={handleAgregar} disabled={agregar.isPending}>
              {agregar.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  {archivo ? `Subiendo… ${progreso}%` : 'Registrando…'}
                </>
              ) : (
                <><Save className="h-3.5 w-3.5 mr-1.5" /> Registrar anotación</>
              )}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDialogOpen(false)}>
              <X className="h-3.5 w-3.5 mr-1" />
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Visor in-app de las fotos de páginas */}
      <VisorAdjuntos
        adjuntos={docsConArchivo.map((a) => ({
          id: a.id,
          url: a.adjuntoUrl!,
          nombre: a.adjuntoNombre ?? `Folio ${a.folio}`,
          mimeType: adivinarMimeType(a.adjuntoNombre ?? a.adjuntoUrl!),
          createdAt: a.fecha,
        }))}
        indice={visorIdx}
        onIndiceChange={setVisorIdx}
      />
    </div>
  )
}
