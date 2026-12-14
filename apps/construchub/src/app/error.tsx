// ===================================================================
// PANTALLA DE ERROR (App Router) — v1.43.1
// ===================================================================
// Next.js muestra su error genérico en inglés («This page couldn't
// load. Reload to try again, or go back.») cuando un componente
// cliente lanza durante el render y NO existe error.tsx. La app no
// lo tenía: cualquier excepción de render tumbaba la página con un
// mensaje críptico para el usuario.
//
// Esta pantalla cubre ese hueco: mensaje claro en español, el
// detalle técnico del error (colapsado) y dos salidas — Reintentar
// (reset del árbol) y Recargar la app. El detalle técnico ayuda a
// reportar el fallo con contexto real.
// ===================================================================

'use client'

import { useEffect } from 'react'
import { AlertTriangle, RotateCcw, RefreshCw } from 'lucide-react'
import { Button } from '@suite/modulo-construchub/components/ui/button'

export default function PantallaError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // El error llega también a la consola del navegador (Vercel lo
    // recoge en los logs del cliente si hay integración de telemetry).
    console.error('[app] Error de render:', error)
  }, [error])

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-md w-full rounded-2xl border border-border bg-card/50 p-8 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/10">
          <AlertTriangle className="h-8 w-8 text-destructive" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-xl font-bold tracking-tight">
            La aplicación encontró un problema
          </h1>
          <p className="text-sm text-muted-foreground">
            Algo falló al mostrar esta pantalla. Sus datos están a salvo:
            las operaciones no guardadas permanecen en la cola de
            sincronización.
          </p>
        </div>

        {error?.message && (
          <details className="text-left rounded-lg border border-border bg-muted/30 px-3 py-2">
            <summary className="text-xs font-medium cursor-pointer select-none text-muted-foreground">
              Detalle técnico
            </summary>
            <p className="mt-2 text-[11px] font-mono break-words text-muted-foreground">
              {error.message}
              {error.digest ? ` (digest: ${error.digest})` : ''}
            </p>
          </details>
        )}

        <div className="flex items-center justify-center gap-3">
          <Button onClick={() => reset()} className="h-11">
            <RotateCcw className="mr-2 h-4 w-4" />
            Reintentar
          </Button>
          <Button
            variant="outline"
            className="h-11"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Recargar la app
          </Button>
        </div>
      </div>
    </div>
  )
}
