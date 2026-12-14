// ===================================================================
// COMPONENTE: VisorAdjuntos (+ ImagenAmpliable)
// ===================================================================
// Visor in-app de archivos (PDF o imágenes) en un diálogo a pantalla
// casi completa. Se usa desde el gestor de adjuntos (fila de cada
// archivo), en el modo "pendiente" de los formularios de creación,
// en los expedientes (solicitud, contrato y documentos) y donde
// cualquier módulo necesite previsualizar un archivo.
//
// - Imágenes: <ImagenAmpliable> (exportado, reutilizable) con zoom
//   1–6× (botones + doble clic + indicador %), rotación de 90°,
//   modo "ajustar" y desplazamiento bidireccional al ampliar.
// - PDF: el archivo se descarga en segundo plano (fetch → Blob → URL
//   local blob:) y se muestra con el visor nativo del navegador dentro
//   de un iframe. Al usar una URL local el embebido queda inmune a
//   cualquier cabecera restrictiva del CDN (X-Frame-Options, etc.). Si
//   la descarga falla, se recurre a la URL remota directa (requiere
//   frame-src https://res.cloudinary.com en la CSP).
// - Navegación entre varios archivos del mismo documento (flechas).
// - Acciones: abrir en pestaña nueva y descargar.
//
// El tipo de entrada (VisorAdjuntoData) es mínimo y genérico:
// AdjuntoItem del viewmodel lo cumple, y los módulos que solo tienen
// una URL + nombre (expedientes, fotos) también pueden usarlo.
//
// Uso:
//   const [visorIdx, setVisorIdx] = useState<number | null>(null)
//   <VisorAdjuntos
//     adjuntos={adjuntos}
//     indice={visorIdx}        // null = visor cerrado
//     onIndiceChange={setVisorIdx}
//   />
// ===================================================================

'use client'

import { useEffect, useRef, useState } from 'react'
import {
  FileText,
  Image as ImageIcon,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Download,
  Loader2,
  X,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import { cn } from '../../../lib/utils'
import { formatBytes } from '../../viewmodels/adjuntos.viewmodel'

// ===================================================================
// TIPOS Y HELPERS COMPARTIDOS
// ===================================================================

/**
 * Datos mínimos que el visor necesita para mostrar un archivo.
 * `AdjuntoItem` (adjuntos.viewmodel) cumple este contrato, y los
 * módulos que solo disponen de URL + nombre (expedientes, fotos de
 * obra, adjuntos pendientes) también pueden construirlo fácilmente.
 */
export interface VisorAdjuntoData {
  /** Identificador opcional (para React key y navegación) */
  id?: string
  url: string
  nombre: string
  /** Tamaño en bytes (opcional: si falta no se muestra) */
  tamaño?: number
  mimeType: string
  /** Fecha ISO opcional (si falta no se muestra) */
  createdAt?: string
}

/**
 * Deduce el tipo MIME a partir del nombre o la URL de un archivo.
 * Útil para módulos que solo guardan la URL (expedientes), donde no
 * hay un mimeType persistido.
 */
export function adivinarMimeType(nombreOUrl: string): string {
  const s = (nombreOUrl || '').toLowerCase().split('?')[0]
  if (s.endsWith('.pdf')) return 'application/pdf'
  if (s.endsWith('.png')) return 'image/png'
  if (s.endsWith('.webp')) return 'image/webp'
  if (s.endsWith('.gif')) return 'image/gif'
  if (s.endsWith('.bmp')) return 'image/bmp'
  // jpg y el resto de extensiones de imagen
  return 'image/jpeg'
}

// ===================================================================
// IMAGEN AMPLIABLE (reutilizable)
// ===================================================================

/**
 * Visor de imagen con controles propios de zoom (1–6×), rotación de
 * 90°, modo "ajustar a pantalla" y desplazamiento al ampliar.
 * Reutilizable fuera del visor completo: p. ej. el lightbox de fotos
 * de obra la usa para ganar zoom y rotación.
 *
 * El contenedor debe fijar la altura (className: "h-full w-full" en
 * el visor, "h-[70vh] w-full" en lightboxes, etc.).
 */
export function ImagenAmpliable({
  url,
  alt,
  className,
}: {
  url: string
  alt: string
  className?: string
}) {
  const [zoom, setZoom] = useState(1)
  const [rotacion, setRotacion] = useState(0)
  const [cargando, setCargando] = useState(true)

  const ampliar = () => setZoom((z) => Math.min(6, +(z + 0.5).toFixed(1)))
  const reducir = () => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))
  const rotar = () => {
    setRotacion((r) => (r + 90) % 360)
    // Al rotar fuera del eje, el modo "ajustar" recorta visualmente:
    // pasar a modo ampliado con desplazamiento.
    setZoom((z) => (z === 1 ? 2 : z))
  }
  const reiniciar = () => {
    setZoom(1)
    setRotacion(0)
  }

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      {/* === Controles de imagen === */}
      <div className="flex flex-wrap items-center gap-1 border-b border-border/40 bg-card/50 px-3 py-1.5">
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={reducir}
          disabled={zoom <= 1}
          aria-label="Reducir zoom"
          title="Reducir zoom"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <span className="w-12 text-center text-[11px] font-mono font-medium text-muted-foreground">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={ampliar}
          disabled={zoom >= 6}
          aria-label="Ampliar zoom"
          title="Ampliar zoom"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={rotar}
          aria-label="Rotar 90 grados"
          title="Rotar 90°"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={reiniciar}
          disabled={zoom === 1 && rotacion === 0}
          aria-label="Ajustar a la pantalla"
          title="Ajustar a la pantalla"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* === Área de visualización === */}
      <div className="relative min-h-0 flex-1 bg-muted/30">
        {cargando && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background/80 backdrop-blur-sm">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-xs font-medium text-muted-foreground">Cargando archivo...</p>
          </div>
        )}

        {zoom === 1 ? (
          // Modo "ajustar": la imagen completa centrada
          <div className="flex h-full w-full items-center justify-center overflow-auto p-2">
            <img
              src={url}
              alt={alt}
              className={cn(
                'max-h-full max-w-full select-none object-contain transition-transform',
                rotacion !== 0 && 'scale-95',
              )}
              style={rotacion !== 0 ? { transform: `rotate(${rotacion}deg) scale(0.95)` } : undefined}
              onLoad={() => setCargando(false)}
              onError={() => setCargando(false)}
              onDoubleClick={() => setZoom(2.5)}
              draggable={false}
            />
          </div>
        ) : (
          // Modo ampliado: scroll en ambos ejes, ancho relativo al contenedor
          <div className="h-full w-full overflow-auto p-2">
            <div className="w-full">
              <img
                src={url}
                alt={alt}
                className="max-w-none select-none"
                style={{
                  width: `${zoom * 100}%`,
                  transform: rotacion !== 0 ? `rotate(${rotacion}deg)` : undefined,
                }}
                onLoad={() => setCargando(false)}
                onError={() => setCargando(false)}
                onDoubleClick={() => setZoom(1)}
                draggable={false}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ===================================================================
// VISOR COMPLETO (diálogo)
// ===================================================================

interface VisorAdjuntosProps {
  adjuntos: VisorAdjuntoData[]
  /** Índice del archivo visible · null = visor cerrado */
  indice: number | null
  onIndiceChange: (indice: number | null) => void
}

export function VisorAdjuntos({ adjuntos, indice, onIndiceChange }: VisorAdjuntosProps) {
  const abierto = indice !== null && adjuntos[indice] !== undefined
  const actual = abierto ? adjuntos[indice as number] : null

  const hayAnterior = abierto && (indice as number) > 0
  const haySiguiente = abierto && (indice as number) < adjuntos.length - 1

  // Navegación con flechas del teclado cuando hay varios archivos
  const manejarTeclas = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft' && hayAnterior) {
      e.preventDefault()
      onIndiceChange((indice as number) - 1)
    }
    if (e.key === 'ArrowRight' && haySiguiente) {
      e.preventDefault()
      onIndiceChange((indice as number) + 1)
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(open) => !open && onIndiceChange(null)}>
      <DialogContent
        showCloseButton={false}
        onKeyDown={manejarTeclas}
        className="flex h-[88dvh] w-[95vw] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
      >
        {actual && (
          <VisorContenido
            key={actual.id ?? actual.url}
            adjunto={actual}
            posicion={(indice as number) + 1}
            total={adjuntos.length}
            onAnterior={hayAnterior ? () => onIndiceChange((indice as number) - 1) : undefined}
            onSiguiente={haySiguiente ? () => onIndiceChange((indice as number) + 1) : undefined}
            onCerrar={() => onIndiceChange(null)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function VisorContenido({
  adjunto,
  posicion,
  total,
  onAnterior,
  onSiguiente,
  onCerrar,
}: {
  adjunto: VisorAdjuntoData
  posicion: number
  total: number
  onAnterior: (() => void) | undefined
  onSiguiente: (() => void) | undefined
  onCerrar: () => void
}) {
  const esPdf = adjunto.mimeType === 'application/pdf'

  // === PDF: descarga local vía Blob ===
  // Cloudinary entrega los archivos con CORS abierto (access-control-
  // allow-origin: *), por lo que fetch() puede descargarlos y crear una
  // URL local (blob:) del documento. Ventajas frente al iframe directo:
  //   1) No depende de que el CDN permita el embebido (X-Frame-Options).
  //   2) Normaliza el MIME a application/pdf (algunos CDNs entregan
  //      octet-stream, lo que provoca descarga en vez de visualización).
  //   3) El botón «Descargar» puede forzar la descarga real (mismo origen).
  // Si la descarga falla (sin conexión, CORS, etc.) se recurre a la URL
  // remota directa dentro del iframe (comportamiento de respaldo).
  const [cargando, setCargando] = useState(true)
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [falloBlob, setFalloBlob] = useState(false)
  const blobUrlRef = useRef<string | null>(null)

  useEffect(() => {
    if (!esPdf) return
    let cancelado = false
    setBlobUrl(null)
    setFalloBlob(false)
    setCargando(true)

    // Límite de 30 s para la descarga: si la red es muy lenta o se
    // estanca, pasamos al respaldo (iframe con URL remota).
    const controller = new AbortController()
    const agotarDescarga = setTimeout(() => controller.abort(), 30_000)

    fetch(adjunto.url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.blob()
      })
      .then((b) => {
        if (cancelado) return
        const blob =
          b.type === 'application/pdf' ? b : b.slice(0, b.size, 'application/pdf')
        const url = URL.createObjectURL(blob)
        blobUrlRef.current = url
        setBlobUrl(url)
      })
      .catch(() => {
        if (!cancelado) setFalloBlob(true)
      })
      .finally(() => clearTimeout(agotarDescarga))

    return () => {
      cancelado = true
      controller.abort()
      clearTimeout(agotarDescarga)
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }
  }, [adjunto.id, adjunto.url, esPdf])

  // Red de seguridad: si el onLoad del iframe no dispara (visores de
  // PDF del webview), ocultar el indicador tras 4 s. Para PDF solo se
  // arma cuando hay algo montado en el iframe (blob listo o respaldo),
  // nunca durante la descarga del archivo.
  useEffect(() => {
    if (esPdf && !blobUrl && !falloBlob) return
    const t = setTimeout(() => setCargando(false), 4000)
    return () => clearTimeout(t)
  }, [adjunto.id, esPdf, blobUrl, falloBlob])

  const abrirExterno = () => {
    window.open(adjunto.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* === Barra de herramientas === */}
      <div className="flex flex-col gap-2 border-b border-border/60 bg-card/60 px-3 py-2.5 sm:px-4">
        <div className="flex items-center gap-2">
          {/* Chip de tipo */}
          <div
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-lg flex-shrink-0',
              esPdf ? 'bg-red-500/10 text-red-500' : 'bg-blue-500/10 text-blue-500',
            )}
          >
            {esPdf ? <FileText className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
          </div>

          {/* Nombre + metadatos */}
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-sm font-semibold" title={adjunto.nombre}>
              {adjunto.nombre}
            </DialogTitle>
            <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span>{esPdf ? 'PDF' : 'Imagen'}</span>
              {adjunto.tamaño !== undefined && (
                <>
                  <span>·</span>
                  <span>{formatBytes(adjunto.tamaño)}</span>
                </>
              )}
              {adjunto.createdAt && (
                <>
                  <span>·</span>
                  <span>{new Date(adjunto.createdAt).toLocaleDateString('es-CU')}</span>
                </>
              )}
              {total > 1 && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-primary">
                    {posicion} / {total}
                  </span>
                </>
              )}
            </p>
          </div>

          {/* Navegación entre archivos */}
          {total > 1 && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={onAnterior}
                disabled={!onAnterior}
                aria-label="Archivo anterior"
                title="Archivo anterior (←)"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={onSiguiente}
                disabled={!onSiguiente}
                aria-label="Archivo siguiente"
                title="Archivo siguiente (→)"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Cerrar */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onCerrar}
            aria-label="Cerrar visor"
            title="Cerrar (Esc)"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Controles secundarios */}
        <div className="flex items-center gap-1">
          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 px-2.5 text-xs"
              onClick={abrirExterno}
              title="Abrir en una pestaña nueva"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Abrir</span>
            </Button>
            <Button variant="outline" size="sm" className="h-7 gap-1.5 px-2.5 text-xs" asChild>
              <a
                href={blobUrl ?? adjunto.url}
                download={adjunto.nombre}
                target="_blank"
                rel="noopener noreferrer"
                title="Descargar archivo"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Descargar</span>
              </a>
            </Button>
          </div>
        </div>
      </div>

      {/* === Área de visualización === */}
      {esPdf ? (
        <div className="relative min-h-0 flex-1 bg-muted/40">
          {cargando && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background/80 backdrop-blur-sm">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
              <p className="text-xs font-medium text-muted-foreground">Cargando archivo...</p>
            </div>
          )}

          {falloBlob ? (
            // Respaldo: la descarga local falló — iframe directo a la URL
            // remota (requiere frame-src https://res.cloudinary.com en CSP).
            <iframe
              src={adjunto.url}
              title={adjunto.nombre}
              className="h-full w-full border-0"
              onLoad={() => setCargando(false)}
            />
          ) : blobUrl ? (
            // Ruta principal: PDF descargado y servido desde URL local.
            <iframe
              src={blobUrl}
              title={adjunto.nombre}
              className="h-full w-full border-0"
              onLoad={() => setCargando(false)}
            />
          ) : (
            // Aún descargando el archivo: overlay de carga visible.
            <div />
          )}
        </div>
      ) : (
        <ImagenAmpliable
          url={adjunto.url}
          alt={adjunto.nombre}
          className="min-h-0 w-full flex-1"
        />
      )}
    </div>
  )
}
