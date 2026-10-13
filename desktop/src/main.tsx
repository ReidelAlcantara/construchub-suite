// ===================================================================
// PUNTO DE ENTRADA DESKTOP — ConstrucHub
// ===================================================================
// Equivalente al layout.tsx + page.tsx del repo web, pero para el
// webview de Tauri (Vite):
//   1. Instala el puente de API (interceptor de fetch) ANTES de que
//      cualquier componente haga peticiones.
//   2. Monta la misma jerarquía de providers (tema → query → conexión).
//   3. Sustituye el ServiceWorker de la PWA (innecesario aquí) y el
//      UpdateNotifier web (el desktop se actualiza vía tauri-updater
//      contra el repo público de releases).
// ===================================================================

import '@fontsource-variable/inter'
import '@fontsource-variable/outfit'
import '@fontsource-variable/jetbrains-mono'
import './globals.css'
import './desktop-tokens.css'

// El puente debe instalarse antes de que React ejecute cualquier fetch.
import { installDesktopBridge } from './desktop/api-bridge'
installDesktopBridge()

import { createRoot } from 'react-dom/client'
import App from './App'
import { QueryProvider } from './presentation/providers'
import { ThemeProvider } from './presentation/components/theme-provider'
import { ConexionProvider } from './presentation/contexts/conexion-context'
import { InterceptorSesion401 } from './presentation/components/interceptor-sesion'
import { ErrorBoundary } from './presentation/components/error-boundary'
import { Toaster } from './components/ui/toaster'
import { Toaster as SonnerToaster } from './components/ui/sonner'
import { DesktopUpdater } from './desktop/desktop-updater'

const contenedor = document.getElementById('root')
if (!contenedor) throw new Error('No se encontró el elemento #root')

createRoot(contenedor).render(
  <ErrorBoundary>
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <QueryProvider>
        <ConexionProvider>
          <InterceptorSesion401 />
          <App />
          <Toaster />
          <SonnerToaster position="top-right" richColors />
          <DesktopUpdater />
        </ConexionProvider>
      </QueryProvider>
    </ThemeProvider>
  </ErrorBoundary>,
)
