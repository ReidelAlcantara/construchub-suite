// ===================================================================
// COMPONENTE: SelectorArchivo
// ===================================================================
// Sustituye al <Input type="file"> plano que usaba el módulo de
// Expedientes de Obra. Aporta:
//   • Zona de arrastrar-y-soltar + clic para elegir (como el resto
//     de los módulos que ya funcionaban con SubirEscanerFactura).
//   • Vista previa del archivo elegido: icono por tipo, nombre,
//     tamaño y botón de quitar/cambiar.
//   • Barra de progreso con porcentaje durante la subida (XHR
//     upload.onprogress a través de enviarFormDataConProgreso).
//   • Validación inmediata de tipo MIME y tamaño (máx 10 MB),
//     espejo de la que hace el backend, con toasts claros.
// Es un componente CONTROLADO: el File vive en el estado del padre
// (archivo + onArchivoChange); el progreso lo informa el padre con
// <progreso> (0-100) y <subiendo>.
// ===================================================================

'use client'

import { useCallback, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  FileText,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react'
import { cn } from '../../../lib/utils'
import { toast } from 'sonner'

export interface SelectorArchivoProps {
  /** Archivo seleccionado (estado del padre). */
  archivo: File | null
  /** Establece/quita el archivo. */
  onArchivoChange: (archivo: File | null) => void
  /** MIME permitidos (espejo del backend). Default: PDF/JPG/PNG/WebP. */
  mimes?: string[]
  /** Atributo accept del input oculto. Default: .pdf,.jpg,.jpeg,.png,.webp */
  accept?: string
  /** true mientras la mutación sube el archivo → muestra barra de %. */
  subiendo?: boolean
  /** Porcentaje de subida 0-100 (lo calcula XHR upload.onprogress). */
  progreso?: number
  /** Texto de la etiqueta del campo. */
  etiqueta?: string
  /** Tamaño máximo en bytes. Default 10 MB. */
  tamanioMax?: number
  /** id HTML accesible del input. */
  idHtml?: string
}

const MIME_DEFAULT = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]

const ACCEPT_DEFAULT = '.pdf,.jpg,.jpeg,.png,.webp,.gif'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/** Infiere MIME por extensión cuando el navegador reporta type vacío. */
function inferirMimeType(nombre: string): string | null {
  const ext = nombre.toLowerCase().split('.').pop() ?? ''
  switch (ext) {
    case 'pdf':
      return 'application/pdf'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    case 'webp':
      return 'image/webp'
    case 'gif':
      return 'image/gif'
    default:
      return null
  }
}

export function SelectorArchivo({
  archivo,
  onArchivoChange,
  mimes = MIME_DEFAULT,
  accept = ACCEPT_DEFAULT,
  subiendo = false,
  progreso = 0,
  etiqueta = 'Documento (PDF o Foto)',
  tamanioMax = 10 * 1024 * 1024,
  idHtml = 'selector-archivo',
}: SelectorArchivoProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const aceptarArchivo = useCallback(
    (candidato: File) => {
      // type puede llegar vacío (drag&drop desde algunas fuentes):
      // inferir por extensión antes de rechazar.
      const mimeFinal = candidato.type || inferirMimeType(candidato.name) || ''
      if (!mimes.includes(mimeFinal)) {
        toast.error('Formato no permitido. Use PDF, JPG, PNG, WebP o GIF.')
        return
      }
      if (candidato.size > tamanioMax) {
        toast.error(
          `El archivo pesa ${formatBytes(candidato.size)} y excede el límite de ${formatBytes(tamanioMax)}.`,
        )
        return
      }
      onArchivoChange(candidato)
    },
    [mimes, tamanioMax, onArchivoChange],
  )

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const elegido = e.target.files?.[0]
    if (elegido) aceptarArchivo(elegido)
    // Permite re-elegir el mismo archivo tras quitarlo:
    e.target.value = ''
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (subiendo) return
    const elegido = e.dataTransfer.files?.[0]
    if (elegido) aceptarArchivo(elegido)
  }

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    if (!subiendo) setDragOver(true)
  }

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
  }

  const esPdf = archivo
    ? (archivo.type || inferirMimeType(archivo.name)) === 'application/pdf'
    : false
  const Icono = esPdf ? FileText : ImageIcon

  return (
    <div className="space-y-1.5">
      <input
        ref={inputRef}
        id={idHtml}
        type="file"
        accept={accept}
        onChange={onInputChange}
        disabled={subiendo}
        className="hidden"
      />

      {archivo ? (
        <div className="space-y-2">
          {/* Vista previa del archivo elegido */}
          <div
            className={cn(
              'group flex items-center gap-2.5 rounded-xl border p-3 transition-colors',
              subiendo
                ? 'border-primary/40 bg-primary/5'
                : 'border-border bg-card/60 hover:border-primary/40',
            )}
          >
            <div
              className={cn(
                'h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0',
                esPdf
                  ? 'bg-red-500/10 text-red-500'
                  : 'bg-blue-500/10 text-blue-500',
              )}
            >
              <Icono className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate" title={archivo.name}>
                {archivo.name}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {formatBytes(archivo.size)} · listo para subir
              </p>
            </div>
            {!subiendo && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                  onClick={() => inputRef.current?.click()}
                  title="Cambiar archivo"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
                  onClick={() => onArchivoChange(null)}
                  title="Quitar archivo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Barra de progreso con porcentaje */}
          {subiendo && (
            <div className="flex flex-col gap-1.5 px-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-primary flex items-center gap-1.5">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Subiendo… {Math.min(100, Math.max(0, progreso))}%
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {formatBytes(archivo.size)}
                </span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-primary to-accent"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, progreso))}%` }}
                  transition={{ duration: 0.2 }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Zona de arrastrar-y-soltar */
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onClick={() => !subiendo && inputRef.current?.click()}
          className={cn(
            'relative rounded-xl border-2 border-dashed transition-all p-4 text-center cursor-pointer',
            dragOver
              ? 'border-primary bg-primary/5 scale-[1.01]'
              : 'border-border hover:border-primary/50 hover:bg-muted/30',
            subiendo && 'opacity-60 pointer-events-none',
          )}
        >
          <div className="flex flex-col items-center gap-1.5 py-1">
            <div
              className={cn(
                'h-9 w-9 rounded-lg flex items-center justify-center transition-colors',
                dragOver
                  ? 'bg-primary/15 text-primary'
                  : 'bg-primary/10 text-primary',
              )}
            >
              <Upload className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-foreground">{etiqueta}</p>
            <p className="text-[10px] text-muted-foreground">
              Arrastre el archivo aquí o haga clic para elegir · PDF, JPG, PNG,
              WebP, GIF · máx {formatBytes(tamanioMax)}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
