'use client'

// ===================================================================
// DIÁLOGO: Importar cronograma desde IMAGEN (v1.28.0 · v1.30.0)
// ===================================================================
// Asistente para cronogramas ya elaborados que están en FOTO o PDF
// impreso (foto del Gantt, captura del cronograma del contratista…):
//   1. El usuario sube la imagen y queda visible (con zoom) junto al
//      área de transcripción.
//   2. v1.30.0 — RECONOCIMIENTO AUTOMÁTICO (OCR en el navegador,
//      español+inglés, sin subir nada a ningún servidor): la imagen
//      se preprocesa (escala + contraste), se reconoce y el texto se
//      LIMPIA (fechas partidas, O↔0, I/l↔1, líneas de marco y
//      cabeceras de tabla) antes de caer en el área de texto.
//   3. El texto pasa por el parser inteligente que detecta fechas,
//      duraciones, costos y % por TIPO, no por posición:
//        A-1 | Excavación | 05/01/2026 | 20/01/2026 | 50%
//        A-2 Cimentación y zapatas 21/01/2026 45d 120000
//        M-1 Hito: fundación terminada 05/03/2026
//   4. Vista previa editable → importación masiva (origen IMAGEN).
//
// El usuario SIEMPRE puede corregir la transcripción a mano: el OCR
// prepara el texto, no lo impone.
// ===================================================================

import { useMemo, useRef, useState } from 'react'
import {
  ImagePlus,
  Loader2,
  ZoomIn,
  ZoomOut,
  TriangleAlert,
  Eraser,
  CalendarRange,
  UnfoldVertical,
  ScanText,
} from 'lucide-react'
import {
  parsearFilasTexto,
  calcularExtensionPlazo,
  validarActividadEnPlazo,
  type FilaImportada,
  type PlazoObjeto,
} from '../../../../domain/cronograma-actividades'
import { mejorarTextoOCR } from '../../../../domain/importacion-inteligente'
import type { ModalidadDiasPlazo } from '../../../../domain/cronograma'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../../components/ui/dialog'
import { Button } from '../../../../components/ui/button'
import { Textarea } from '../../../../components/ui/textarea'
import { cn } from '../../../../lib/utils'
import { prepararImagenParaOCR, reconocerTextoImagen } from './ocr-imagen'

interface DialogoImportarImagenProps {
  abierto: boolean
  onCerrar: () => void
  ocupado?: boolean
  modalidad: ModalidadDiasPlazo
  /** Plazo del objeto (cronograma de ejecución): las filas con
   *  fechas fuera de él se marcan y el servidor las descarta
   *  (vínculo al 100 %, v1.28.2) — o se extiende el plazo del
   *  objeto al rango importado si el usuario lo pide (v1.29.0). */
  plazoObjeto?: PlazoObjeto
  onImportar: (
    filas: FilaImportada[],
    origen: 'IMAGEN',
    nombreArchivo: string | null,
    /** v1.29.0: ENSANCHAR el plazo del objeto al rango de las
     *  filas, en vez de descartar las que caen fuera. */
    extenderPlazo: boolean,
  ) => Promise<void>
}

const EJEMPLO = `A-1 | Excavación y movimiento de tierra | 05/01/2026 | 20/01/2026 | 50000
A-2 Cimentación y zapatas 21/01/2026 45d 120000 30%
M-1 Hito: fundación terminada 05/03/2026
A-3 Estructura de cubierta 2 semanas 80000`

export function DialogoImportarImagen({
  abierto,
  onCerrar,
  ocupado = false,
  modalidad,
  plazoObjeto,
  onImportar,
}: DialogoImportarImagenProps) {
  const [urlImagen, setUrlImagen] = useState<string | null>(null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  // v1.30.0: OCR en el navegador con progreso legible.
  const [ocr, setOcr] = useState<{ etapa: string; pct: number } | null>(null)
  const [ocrAviso, setOcrAviso] = useState<string | null>(null)
  // v1.29.0: extender el plazo del objeto al rango transcrito (en
  // vez de descartar las filas fuera de él).
  const [extender, setExtender] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const filas = useMemo(() => (texto.trim() ? parsearFilasTexto(texto, modalidad) : []), [texto, modalidad])
  const validas = filas.filter((f) => f.nombre.trim() !== '')
  const conAviso = filas.filter((f) => f.advertencia)

  // Filas con fechas FUERA del plazo del objeto (vínculo al 100 %
  // con el cronograma de ejecución — v1.28.2).
  const fueraPlazo = useMemo(() => {
    if (!plazoObjeto) return new Set<number>()
    const ids = new Set<number>()
    filas.forEach((f, i) => {
      if (!f.fechaInicio && !f.fechaFin) return
      const v = validarActividadEnPlazo(f, plazoObjeto)
      if (!v.ok) ids.add(i)
    })
    return ids
  }, [filas, plazoObjeto])
  const textoPlazo = useMemo(
    () => (plazoObjeto ? validarActividadEnPlazo({}, plazoObjeto).rangoTexto : null),
    [plazoObjeto],
  )

  // v1.29.0: propuesta de ENSANCHAR el plazo del objeto para cubrir
  // las fechas de las filas válidas (null si todas caen dentro).
  const extension = useMemo(
    () => (plazoObjeto ? calcularExtensionPlazo(validas, plazoObjeto) : null),
    [validas, plazoObjeto],
  )

  const reiniciar = () => {
    if (urlImagen) URL.revokeObjectURL(urlImagen)
    setUrlImagen(null)
    setArchivo(null)
    setNombreArchivo(null)
    setZoom(1)
    setTexto('')
    setError(null)
    setOcr(null)
    setOcrAviso(null)
    setExtender(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  // v1.30.0: OCR — preprocesar la imagen, reconocer y LIMPIAR el
  // texto antes de soltarlo en el área de transcripción.
  const reconocerAutomaticamente = async () => {
    if (!archivo) return
    setError(null)
    setOcrAviso(null)
    setOcr({ etapa: 'Preparando la imagen…', pct: 0.05 })
    try {
      const dataUrl = await prepararImagenParaOCR(archivo)
      setOcr({ etapa: 'Cargando el motor de reconocimiento…', pct: 0.1 })
      const crudo = await reconocerTextoImagen(dataUrl, (etapa, proporcion) => {
        setOcr({ etapa, pct: Math.max(0.05, Math.min(0.99, proporcion)) })
      })
      const limpio = mejorarTextoOCR(crudo)
      setTexto(limpio)
      if (!limpio.trim()) {
        setOcrAviso(
          'El reconocimiento no encontró texto legible. Pruebe con una foto más nítida o transcriba a mano.',
        )
      } else {
        setOcrAviso('Texto reconocido y limpio: revíselo y corrija lo que haga falta antes de importar.')
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? `No se pudo reconocer el texto (${e.message}). Puede transcribir a mano.`
          : 'No se pudo reconocer el texto. Puede transcribir a mano.',
      )
    } finally {
      setOcr(null)
    }
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(a) => {
        if (!a) {
          reiniciar()
          onCerrar()
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImagePlus className="size-4 text-accent" />
            Importar cronograma desde imagen
          </DialogTitle>
          <DialogDescription>
            Suba la foto/captura del cronograma y deje que el asistente reconozca el texto solo
            (OCR en su navegador, la imagen no se sube a ningún servidor) o transcríbalo a mano:
            el parser detecta fechas, duraciones y costos automáticamente.
          </DialogDescription>
        </DialogHeader>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (!f) return
            if (!f.type.startsWith('image/')) {
              setError('Solo imágenes (JPG, PNG, WebP…)')
              return
            }
            if (f.size > 15 * 1024 * 1024) {
              setError('La imagen supera 15 MB')
              return
            }
            setError(null)
            setOcrAviso(null)
            if (urlImagen) URL.revokeObjectURL(urlImagen)
            setArchivo(f)
            setUrlImagen(URL.createObjectURL(f))
            setNombreArchivo(f.name)
            setZoom(1)
          }}
        />

        <div className="grid gap-3 lg:grid-cols-[1.1fr_1fr]">
          {/* === Panel de imagen === */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" onClick={() => inputRef.current?.click()} disabled={ocupado || ocr !== null}>
                <ImagePlus className="mr-1.5 size-3.5" />
                {urlImagen ? 'Cambiar imagen' : 'Subir imagen'}
              </Button>
              {urlImagen ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="size-7 p-0"
                    onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                    aria-label="Alejar"
                  >
                    <ZoomOut className="size-3.5" />
                  </Button>
                  <span className="text-[0.6875rem] tabular-nums text-muted-foreground">
                    {Math.round(zoom * 100)}%
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="size-7 p-0"
                    onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
                    aria-label="Acercar"
                  >
                    <ZoomIn className="size-3.5" />
                  </Button>
                </>
              ) : null}
            </div>

            {/* v1.30.0: reconocimiento automático */}
            {urlImagen && !ocr ? (
              <Button
                type="button"
                size="sm"
                onClick={() => void reconocerAutomaticamente()}
                disabled={ocupado}
                className="w-fit"
              >
                <ScanText className="mr-1.5 size-3.5" />
                Reconocer el texto automáticamente
              </Button>
            ) : null}
            {ocr ? (
              <div className="flex flex-col gap-1 rounded-md border border-primary/40 bg-primary/5 p-2">
                <span className="flex items-center gap-1.5 text-xs text-primary">
                  <Loader2 className="size-3.5 animate-spin" />
                  {ocr.etapa}
                </span>
                <div className="h-1.5 overflow-hidden rounded-full bg-primary/15">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${Math.round(ocr.pct * 100)}%` }}
                  />
                </div>
                <span className="text-[0.625rem] text-muted-foreground">
                  La primera vez se descarga el modelo de idioma (~15 MB) y queda en caché.
                </span>
              </div>
            ) : null}
            {ocrAviso ? (
              <p className="rounded-md border border-primary/25 bg-primary/10 p-2 text-[0.6875rem] leading-snug text-primary">
                {ocrAviso}
              </p>
            ) : null}

            {urlImagen ? (
              <div className="max-h-72 overflow-auto rounded-md border bg-muted/30 p-2">
                <img
                  src={urlImagen}
                  alt="Cronograma importado (imagen subida por el usuario)"
                  style={{ width: `${zoom * 100}%` }}
                  className="block"
                />
              </div>
            ) : (
              <div className="flex h-40 items-center justify-center rounded-md border border-dashed text-center text-xs text-muted-foreground">
                La imagen del cronograma aparecerá aquí
                <br />
                (foto del Gantt, captura del PDF, tabla impresa…)
              </div>
            )}
            {nombreArchivo ? (
              <p className="truncate text-[0.625rem] text-muted-foreground">{nombreArchivo}</p>
            ) : null}
          </div>

          {/* === Panel de transcripción === */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[0.6875rem] font-medium text-muted-foreground uppercase">
                Transcripción (una actividad por línea)
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-[0.625rem]"
                onClick={() => setTexto('')}
                disabled={!texto}
                aria-label="Limpiar transcripción"
              >
                <Eraser className="mr-1 size-3" />
                Limpiar
              </Button>
            </div>
            <Textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={EJEMPLO}
              className="min-h-40 font-mono text-[0.6875rem]"
              spellCheck={false}
            />
            <p className="text-[0.625rem] leading-snug text-muted-foreground">
              El orden de las columnas da igual: fechas, «45d», «2 semanas», costos y «30%» se
              detectan solos. Las líneas que empiezan por «hito» se importan como hitos (rombo).
              {textoPlazo
                ? extender && extension
                  ? ` El plazo del objeto se EXTENDERÁ a ${extension.rangoPropuesto}: todas las filas entran y ninguna fecha queda fuera (vínculo al 100 %).`
                  : ` Las fechas deben caer dentro del plazo del objeto (${textoPlazo}): las filas fuera de él se marcan en rojo, se descartan… o extienda el plazo con la casilla de abajo.`
                : ''}
            </p>

            {error ? (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
                {error}
              </p>
            ) : null}

            {/* Vista previa */}
            {filas.length > 0 ? (
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium">
                    {validas.length} {validas.length === 1 ? 'actividad' : 'actividades'}
                  </span>
                  {conAviso.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-yellow-500">
                      <TriangleAlert className="size-3.5" />
                      {conAviso.length} con avisos
                    </span>
                  ) : null}
                  {fueraPlazo.size > 0 && textoPlazo && !extender ? (
                    <span className="inline-flex items-center gap-1 text-destructive">
                      <TriangleAlert className="size-3.5" />
                      {fueraPlazo.size} fuera del plazo
                    </span>
                  ) : null}
                  {extender && extension ? (
                    <span className="inline-flex items-center gap-1 text-primary">
                      <UnfoldVertical className="size-3.5" aria-hidden />
                      el plazo del objeto se extiende
                    </span>
                  ) : null}
                  {textoPlazo ? (
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <CalendarRange className="size-3.5" aria-hidden />
                      plazo: {textoPlazo}
                    </span>
                  ) : null}
                </div>

                {/* v1.29.0: la transcripción se sale del plazo del
                    objeto — ofrecer ENSANCHARLO para conservar todas
                    las filas (o desmarcar y descartar las que sobran). */}
                {extension ? (
                  <label
                    className={cn(
                      'flex cursor-pointer items-start gap-2 rounded-md border p-2 text-xs',
                      extender
                        ? 'border-primary/40 bg-primary/10'
                        : 'border-yellow-500/40 bg-yellow-500/10',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={extender}
                      onChange={(e) => setExtender(e.target.checked)}
                      className="mt-0.5 size-3.5 accent-primary"
                      aria-label="Extender el plazo del objeto al rango transcrito"
                    />
                    <span className="min-w-0">
                      <span
                        className={cn(
                          'font-medium',
                          extender ? 'text-primary' : 'text-yellow-600 dark:text-yellow-400',
                        )}
                      >
                        Extender el plazo del objeto a {extension.rangoPropuesto}
                      </span>
                      <span className="block text-[0.625rem] leading-snug text-muted-foreground">
                        {fueraPlazo.size}{' '}
                        {fueraPlazo.size === 1
                          ? 'fila transcrita cae fuera'
                          : 'filas transcritas caen fuera'}{' '}
                        del plazo vigente ({extension.rangoActual}). Marcada: se importan TODAS las
                        filas y el plazo de ejecución del objeto se actualiza en la misma operación.
                        Desmarcada: esas filas se descartan.
                      </span>
                    </span>
                  </label>
                ) : null}

                <div className="max-h-40 overflow-auto rounded-md border">
                  <div className="min-w-max text-[0.6875rem]">
                    <div className="grid grid-cols-[5rem_1fr_5.5rem_5.5rem_4rem_5.5rem_3.5rem_2.5rem] gap-1 border-b bg-muted/40 px-2 py-1 font-medium text-muted-foreground">
                      <span>Código</span>
                      <span>Actividad</span>
                      <span>Inicio</span>
                      <span>Fin</span>
                      <span>Dur.</span>
                      <span>Costo</span>
                      <span>%</span>
                      <span>Hito</span>
                    </div>
                    {filas.map((f, i) => (
                      <div
                        key={i}
                        className={cn(
                          'grid grid-cols-[5rem_1fr_5.5rem_5.5rem_4rem_5.5rem_3.5rem_2.5rem] gap-1 border-b border-border/40 px-2 py-1',
                          !f.nombre.trim() && 'opacity-50',
                          fueraPlazo.has(i) && !extender && 'bg-destructive/10',
                        )}
                        title={
                          fueraPlazo.has(i) && !extender
                            ? `Fuera del plazo del objeto (${textoPlazo}): no se importará${
                                extension ? ' — o extienda el plazo para conservarla' : ''
                              }`
                            : f.advertencia
                        }
                      >
                        <span className="truncate font-mono">{f.codigo ?? '—'}</span>
                        <span className="truncate">{f.nombre || '(sin nombre)'}</span>
                        <span className="tabular-nums">{f.fechaInicio ?? '—'}</span>
                        <span className="tabular-nums">{f.fechaFin ?? '—'}</span>
                        <span className="tabular-nums">{f.duracionDias ?? '—'}</span>
                        <span className="tabular-nums">{f.costoPlanificado ?? '—'}</span>
                        <span className="tabular-nums">{f.progreso ?? '—'}</span>
                        <span>{f.esHito ? '◆' : ''}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={reiniciar} disabled={ocupado}>
            Reiniciar
          </Button>
          <Button
            size="sm"
            disabled={ocupado || validas.length === 0}
            onClick={async () => {
              await onImportar(validas, 'IMAGEN', nombreArchivo, extender && Boolean(extension))
              reiniciar()
              onCerrar()
            }}
          >
            {ocupado ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            {extender && extension
              ? `Importar ${validas.length} ${validas.length === 1 ? 'actividad' : 'actividades'} y extender el plazo`
              : `Importar ${validas.length} ${validas.length === 1 ? 'actividad' : 'actividades'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
