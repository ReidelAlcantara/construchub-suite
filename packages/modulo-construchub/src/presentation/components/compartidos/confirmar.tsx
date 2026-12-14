'use client'

// ===================================================================
// CONFIRMAR — confirmaciones destructivas unificadas (Sprint 3 · Capa 4)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// AlertDialog destructivo estándar. Antes había 21 copias del mismo
// patrón (`bg-destructive text-destructive-foreground hover:...`)
// repartidas por 18 archivos, cada una con texto y estructura
// ligeramente distintos. Esta es la única fuente a partir de ahora.
//
// Estructura común:
//   · Título con icono en chip destructivo ("¿Eliminar {entidad}?").
//   · Descripción con el contexto específico que aporta el llamador.
//   · Aviso estándar de irreversibilidad (siempre visible).
//   · Cancelar / {etiquetaConfirmar} con estilo destructive y estado
//     de carga durante la mutación.
// ===================================================================

import type { ReactNode } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../components/ui/alert-dialog'

export function ConfirmarEliminacion({
  abierto,
  onAbrir,
  titulo,
  descripcion,
  onConfirmar,
  cargando = false,
  etiquetaConfirmar = 'Eliminar',
}: {
  /** Controlado por el llamador: `!!entidadEliminar`. */
  abierto: boolean
  /** Cierra (se ignora al confirmar mientras `cargando`). */
  onAbrir: (abierto: boolean) => void
  /** "¿Eliminar obra?" — se genera el signo de interrogación aquí. */
  titulo: string
  /** Contexto específico: qué se pierde, qué se recalcula, etc. */
  descripcion: ReactNode
  onConfirmar: () => void
  cargando?: boolean
  etiquetaConfirmar?: string
}) {
  return (
    <AlertDialog
      open={abierto}
      onOpenChange={(abierto) => {
        if (cargando) return
        onAbrir(abierto)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive/10">
              <Trash2 className="h-4 w-4 text-destructive" />
            </span>
            {titulo}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-left">
              <div className="text-sm text-muted-foreground">{descripcion}</div>
              <p className="text-xs font-medium text-destructive">
                Esta acción no se puede deshacer.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={cargando}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={cargando}
            onClick={(e) => {
              // preventDefault mantiene el diálogo abierto durante la
              // mutación: lo cierra el llamador en su onSuccess; si
              // falla, queda abierto con el toast de error.
              e.preventDefault()
              onConfirmar()
            }}
          >
            {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {etiquetaConfirmar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
