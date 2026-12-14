// ===================================================================
// COMPONENTE: SubirEscanerFacturaPendiente
// ===================================================================
// Variante de <SubirEscanerFactura> para usar DENTRO de formularios
// de creación (donde aún no existe el refId del documento).
//
// Flujo:
//   1. Usuario selecciona archivo → se sube a Cloudinary (temp)
//   2. El componente almacena la metadata en estado local
//   3. El padre, al guardar el documento y obtener su ID, llama
//      a commit() para asociar los archivos al documento real
//
// Uso típico:
//   const ref = useRef<SubirEscanerPendienteRef>(null)
//   <SubirEscanerFacturaPendiente ref={ref} refTipo="FACTURA_COMERCIAL" />
//   // ... al guardar factura ...
//   await ref.current?.commit(factura.id)
// ===================================================================

'use client'

import { forwardRef, useImperativeHandle, useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  Download,
  Paperclip,
  Eye,
} from 'lucide-react'
import { Button } from '../../../components/ui/button'
import { cn } from '../../../lib/utils'
import {
  useSubirAdjuntoTemp,
  useEliminarAdjuntoTemp,
  useCommitAdjuntos,
  formatBytes,
  type AdjuntoPendiente,
} from '../../viewmodels/adjuntos.viewmodel'
import type { RefAdjunto } from '../../../domain/types'
import { VisorAdjuntos } from './visor-adjunto'
import { toast } from 'sonner'

export interface SubirEscanerPendienteRef {
  /** Lista de adjuntos pendientes */
  pendientes: AdjuntoPendiente[]
  /**
   * Commitea los adjuntos pendientes asociándolos al refId real.
   * Devuelve la cantidad de adjuntos guardados.
   */
  commit: (refId: string) => Promise<number>
  /** Elimina todos los archivos pendientes de Cloudinary (cleanup) */
  limpiar: () => Promise<void>
}

interface SubirEscanerFacturaPendienteProps {
  refTipo: RefAdjunto
  /** Carpeta en Cloudinary donde se guardan los temporales */
  carpeta?: string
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

export const SubirEscanerFacturaPendiente = forwardRef<
  SubirEscanerPendienteRef,
  SubirEscanerFacturaPendienteProps
>(function SubirEscanerFacturaPendiente(
  { refTipo, carpeta, compacto = false },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [progreso, setProgreso] = useState(0)
  const [subiendo, setSubiendo] = useState(false)
  const [pendientes, setPendientes] = useState<AdjuntoPendiente[]>([])
  // Visor in-app: índice del archivo pendiente visible (null = cerrado)
  const [visorIdx, setVisorIdx] = useState<number | null>(null)

  const subirTemp = useSubirAdjuntoTemp()
  const eliminarTemp = useEliminarAdjuntoTemp()
  const commitMutation = useCommitAdjuntos()

  // Expone métodos al padre
  useImperativeHandle(ref, () => ({
    pendientes,
    async commit(refId: string): Promise<number> {
      if (pendientes.length === 0) return 0
      const count = await commitMutation.mutateAsync({
        refTipo,
        refId,
        adjuntos: pendientes,
      })
      setPendientes([])
      return count
    },
    async limpiar(): Promise<void> {
      // Eliminar todos los archivos pendientes de Cloudinary
      await Promise.all(
        pendientes.map(async (p) => {
          if (p.publicId) {
            try {
              await eliminarTemp.mutateAsync(p.publicId)
            } catch {
              // Ignorar errores: el archivo puede quedar huérfano
            }
          }
        }),
      )
      setPendientes([])
    },
  }), [pendientes, refTipo, commitMutation, eliminarTemp])

  const manejarArchivo = useCallback(
    async (archivo: File) => {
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
        const pendiente = await subirTemp.mutateAsync({
          archivo,
          carpeta,
          onProgreso: setProgreso,
        })
        setPendientes((prev) => [...prev, pendiente])
        toast.success('Archivo subido')
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Error al subir')
      } finally {
        setSubiendo(false)
        setProgreso(0)
        if (inputRef.current) inputRef.current.value = ''
      }
    },
    [carpeta, subirTemp],
  )

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    if (archivo) manejarArchivo(archivo)
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (subiendo) return
    const archivo = e.dataTransfer.files?.[0]
    if (archivo) manejarArchivo(archivo)
  }

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    if (!subiendo) setDragOver(true)
  }

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
  }

  const handleEliminar = async (idx: number) => {
    const adj = pendientes[idx]
    if (adj.publicId) {
      try {
        await eliminarTemp.mutateAsync(adj.publicId)
      } catch {
        // Ignorar: el archivo puede quedar huérfano
      }
    }
    setPendientes((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleDescargar = (adj: AdjuntoPendiente) => {
    window.open(adj.url, '_blank', 'noopener,noreferrer')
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
        onClick={() => !subiendo && inputRef.current?.click()}
        className={cn(
          'relative rounded-xl border-2 border-dashed transition-all p-4 text-center cursor-pointer',
          subiendo
            ? 'border-primary bg-primary/5'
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
          disabled={subiendo}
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
            <div className="h-9 w-9 rounded-lg flex items-center justify-center bg-primary/10 text-primary">
              <Upload className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-foreground">
              Arrastre el archivo aquí o haga clic
            </p>
            <p className="text-[10px] text-muted-foreground">
              PDF, JPG, PNG, WebP · máx 10 MB
            </p>
          </div>
        )}
      </div>

      {/* Lista de adjuntos pendientes */}
      {pendientes.length > 0 && (
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {pendientes.map((adj, idx) => {
              const esPdf = adj.mimeType === 'application/pdf'
              const Icono = esPdf ? FileText : ImageIcon
              return (
                <motion.div
                  key={adj.publicId ?? idx}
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
                    onClick={() => setVisorIdx(idx)}
                    title="Ver archivo"
                  >
                    <p className="text-xs font-medium truncate" title={adj.nombre}>
                      {adj.nombre}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatBytes(adj.tamaño)}
                      <span className="ml-1 text-amber-500 font-medium">(pendiente de guardar)</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setVisorIdx(idx)}
                      title="Ver archivo"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => handleDescargar(adj)}
                      title="Descargar / abrir en pestaña"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => handleEliminar(idx)}
                      title="Eliminar"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Visor in-app de PDF / imágenes (modo pendiente) */}
      <VisorAdjuntos
        adjuntos={pendientes.map((p) => ({
          id: p.publicId ?? undefined,
          url: p.url,
          nombre: p.nombre,
          tamaño: p.tamaño,
          mimeType: p.mimeType,
        }))}
        indice={visorIdx}
        onIndiceChange={setVisorIdx}
      />
    </div>
  )
})
