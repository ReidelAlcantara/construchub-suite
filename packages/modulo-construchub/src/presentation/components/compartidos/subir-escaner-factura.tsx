// ===================================================================
// COMPONENTE: SubirEscanerFactura
// ===================================================================
// Componente reutilizable para subir escaneos de facturas (PDF o
// imágenes) a Cloudinary. Soporta drag & drop, muestra progreso,
// lista los adjuntos existentes y permite eliminarlos.
//
// Uso:
//   <SubirEscanerFactura
//     refTipo="FACTURA_COMERCIAL"
//     refId={factura.id}
//   />
//
// Si refId es null/undefined (ej. factura aún no guardada), se
// deshabilita con un mensaje indicando que se debe guardar primero.
// ===================================================================

'use client'

import { useCallback, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  Download,
  Trash2,
  Paperclip,
  CheckCircle2,
  AlertCircle,
  Eye,
} from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { cn } from '../../../lib/utils'
import {
  useAdjuntos,
  useSubirAdjunto,
  useEliminarAdjunto,
  formatBytes,
  type AdjuntoItem,
} from '../../viewmodels/adjuntos.viewmodel'
import type { RefAdjunto } from '../../../domain/types'
import { VisorAdjuntos } from './visor-adjunto'
import { toast } from 'sonner'

interface SubirEscanerFacturaProps {
  refTipo: RefAdjunto
  refId: string | null | undefined
  /** Compacto = sin título, ideal dentro de dialogs */
  compacto?: boolean
}

const MIME_ACEPTADOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]

const MIME_ACEPTADOS_STR = '.pdf,.jpg,.jpeg,.png,.webp'

export function SubirEscanerFactura({
  refTipo,
  refId,
  compacto = false,
}: SubirEscanerFacturaProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [progreso, setProgreso] = useState(0)
  const [subiendo, setSubiendo] = useState(false)
  // Visor in-app: índice del adjunto visible (null = cerrado)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)

  const { data: adjuntos = [], isLoading } = useAdjuntos(
    refId ? refTipo : null,
    refId ?? null,
  )
  const subir = useSubirAdjunto()
  const eliminar = useEliminarAdjunto()

  const disabled = !refId

  const manejarArchivo = useCallback(
    async (archivo: File) => {
      if (!refId) {
        toast.error('Debe guardar la factura antes de subir archivos')
        return
      }
      if (!MIME_ACEPTADOS.includes(archivo.type)) {
        toast.error('Formato no permitido. Use PDF, JPG, PNG o WebP.')
        return
      }
      if (archivo.size > 10 * 1024 * 1024) {
        toast.error('El archivo excede el límite de 10 MB')
        return
      }

      setSubiendo(true)
      setProgreso(0)
      try {
        await subir.mutateAsync({
          refTipo,
          refId,
          archivo,
          onProgreso: setProgreso,
        })
        toast.success('Archivo subido correctamente')
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Error al subir')
      } finally {
        setSubiendo(false)
        setProgreso(0)
        if (inputRef.current) inputRef.current.value = ''
      }
    },
    [refId, refTipo, subir],
  )

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    if (archivo) manejarArchivo(archivo)
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (disabled || subiendo) return
    const archivo = e.dataTransfer.files?.[0]
    if (archivo) manejarArchivo(archivo)
  }

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    if (!disabled && !subiendo) setDragOver(true)
  }

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
  }

  const handleEliminar = async (adjunto: AdjuntoItem) => {
    try {
      await eliminar.mutateAsync({
        id: adjunto.id,
        refTipo,
        refId: refId!,
      })
      toast.success('Archivo eliminado')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al eliminar')
    }
  }

  const handleDescargar = (adjunto: AdjuntoItem) => {
    window.open(adjunto.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-3">
      {!compacto && (
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
          <span className="h-px flex-1 bg-border" />
          <Paperclip className="h-3.5 w-3.5" />
          Escáner de factura
          <span className="h-px flex-1 bg-border" />
        </div>
      )}

      {/* Zona drop */}
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onClick={() => !disabled && !subiendo && inputRef.current?.click()}
        className={cn(
          'relative rounded-xl border-2 border-dashed transition-all p-4 text-center cursor-pointer',
          disabled
            ? 'border-border/40 bg-muted/10 opacity-60 cursor-not-allowed'
            : dragOver
              ? 'border-primary bg-primary/5 scale-[1.01]'
              : 'border-border hover:border-primary/50 hover:bg-muted/30',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={MIME_ACEPTADOS_STR}
          onChange={onInputChange}
          disabled={disabled || subiendo}
          className="hidden"
        />

        {subiendo ? (
          <div className="flex flex-col items-center gap-2 py-2">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-xs font-medium text-primary">
              Subiendo... {progreso}%
            </p>
            <div className="w-full max-w-[200px] h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-primary to-accent"
                initial={{ width: 0 }}
                animate={{ width: `${progreso}%` }}
                transition={{ duration: 0.2 }}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5 py-1">
            <div className={cn(
              'h-9 w-9 rounded-lg flex items-center justify-center transition-colors',
              disabled ? 'bg-muted/30 text-muted-foreground/50' : 'bg-primary/10 text-primary',
            )}>
              <Upload className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-foreground">
              {disabled ? 'Guarde la factura primero' : 'Arrastre el archivo aquí o haga clic'}
            </p>
            <p className="text-[10px] text-muted-foreground">
              PDF, JPG, PNG, WebP · máx 10 MB
            </p>
          </div>
        )}
      </div>

      {/* Lista de adjuntos */}
      {isLoading ? (
        <div className="flex items-center justify-center py-2">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      ) : adjuntos.length > 0 ? (
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {adjuntos.map((adj, idx) => (
              <AdjuntoRow
                key={adj.id}
                adjunto={adj}
                onVer={() => setVisorIdx(idx)}
                onDescargar={() => handleDescargar(adj)}
                onEliminar={() => handleEliminar(adj)}
                eliminando={eliminar.isPending}
              />
            ))}
          </AnimatePresence>
        </div>
      ) : refId ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground/70 justify-center py-1">
          <AlertCircle className="h-3.5 w-3.5" />
          <span>No hay archivos adjuntos</span>
        </div>
      ) : null}

      {/* Visor in-app de PDF / imágenes */}
      <VisorAdjuntos
        adjuntos={adjuntos}
        indice={visorIdx}
        onIndiceChange={setVisorIdx}
      />
    </div>
  )
}

function AdjuntoRow({
  adjunto,
  onVer,
  onDescargar,
  onEliminar,
  eliminando,
}: {
  adjunto: AdjuntoItem
  onVer: () => void
  onDescargar: () => void
  onEliminar: () => void
  eliminando: boolean
}) {
  const esPdf = adjunto.mimeType === 'application/pdf'
  const Icono = esPdf ? FileText : ImageIcon

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="group flex items-center gap-2 rounded-lg border border-border bg-card/40 hover:border-primary/40 transition-colors p-2"
    >
      <div className={cn(
        'h-8 w-8 rounded-md flex items-center justify-center flex-shrink-0',
        esPdf ? 'bg-red-500/10 text-red-500' : 'bg-blue-500/10 text-blue-500',
      )}>
        <Icono className="h-4 w-4" />
      </div>
      {/* Zona de información: clic = abrir el visor in-app */}
      <div
        className="flex-1 min-w-0 cursor-pointer"
        onClick={onVer}
        title="Ver archivo"
      >
        <p className="text-xs font-medium truncate" title={adjunto.nombre}>
          {adjunto.nombre}
        </p>
        <p className="text-[10px] text-muted-foreground flex items-center gap-1">
          <span>{formatBytes(adjunto.tamaño)}</span>
          <span>·</span>
          <span>{new Date(adjunto.createdAt).toLocaleDateString('es-CU')}</span>
        </p>
      </div>
      <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onVer}
          title="Ver archivo"
        >
          <Eye className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onDescargar}
          title="Descargar / abrir en pestaña"
        >
          <Download className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-destructive hover:text-destructive"
          onClick={onEliminar}
          disabled={eliminando}
          title="Eliminar"
        >
          {eliminando ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>
    </motion.div>
  )
}

/**
 * Variant compacta: solo un pequeño botón "📎 Adjuntar" que abre el dialog.
 * Útil en listas de facturas con tarjetas pequeñas.
 */
export function BotonAdjuntos({
  refTipo,
  refId,
  onClick,
}: {
  refTipo: RefAdjunto
  refId: string
  onClick?: () => void
}) {
  const { data: adjuntos = [] } = useAdjuntos(refTipo, refId)
  const cantidad = adjuntos.length

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 relative"
      onClick={onClick}
      title={cantidad > 0 ? `${cantidad} archivo(s) adjunto(s)` : 'Sin archivos adjuntos'}
    >
      <Paperclip className="h-4 w-4" />
      {cantidad > 0 && (
        <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">
          {cantidad}
        </span>
      )}
    </Button>
  )
}

/**
 * Componente simple que muestra "✓ Archivo subido" o "✗ Sin adjuntos"
 * para usar en listas compactas.
 */
export function EstadoAdjunto({ refTipo, refId }: { refTipo: RefAdjunto; refId: string }) {
  const { data: adjuntos = [] } = useAdjuntos(refTipo, refId)
  if (adjuntos.length === 0) return null
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-500 font-medium">
      <CheckCircle2 className="h-3 w-3" />
      {adjuntos.length} adjunto{adjuntos.length !== 1 ? 's' : ''}
    </span>
  )
}
