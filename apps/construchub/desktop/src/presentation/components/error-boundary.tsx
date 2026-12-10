// ===================================================================
// LÍMITE DE ERRORES (ErrorBoundary) — desktop, v1.43.1
// ===================================================================
// La web tiene src/app/error.tsx (Next.js App Router); el desktop es
// un SPA de Vite sin ninguna red de seguridad: una excepción de
// render desmonta el árbol de React y la ventana queda en blanco
// para siempre (el usuario tiene que cerrar y abrir la app).
//
// Este ErrorBoundary clase-based (la única API para capturar errores
// de render) envuelve el árbol en main.tsx: muestra un mensaje claro
// en español con el detalle técnico y dos salidas — Reintentar
// (desmonta/remonta el árbol, mismo truco que el reset de Next.js) y
// Recargar (window.location.reload reinicia el webview).
// ===================================================================

import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw, RefreshCw } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[desktop] Error de render:', error, info.componentStack)
  }

  private reintentar = () => {
    // Desmonta el árbol caído y arranca limpio (mismo efecto que el
    // reset() del error.tsx de Next.js).
    this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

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
              las operaciones no sincronizadas permanecen en la cola local.
            </p>
          </div>

          <details className="text-left rounded-lg border border-border bg-muted/30 px-3 py-2">
            <summary className="text-xs font-medium cursor-pointer select-none text-muted-foreground">
              Detalle técnico
            </summary>
            <p className="mt-2 text-[11px] font-mono break-words text-muted-foreground">
              {error.message}
            </p>
          </details>

          <div className="flex items-center justify-center gap-3">
            <button
              onClick={this.reintentar}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
              Reintentar
            </button>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-border text-sm font-medium hover:bg-muted/50 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              Recargar la app
            </button>
          </div>
        </div>
      </div>
    )
  }
}
