// ===================================================================
// PROVIDER: React Query
// ===================================================================
// Configura el cliente de TanStack Query con valores por defecto
// apropiados para la aplicación.
// ===================================================================

'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // No reintentar automáticamente en errores 4xx.
            retry: 1,
            // Refrescar cuando la ventana recupera el foco.
            refetchOnWindowFocus: false,
            // Tiempo de cache antes de considerarse obsoleto.
            staleTime: 30 * 1000, // 30 segundos
          },
        },
      }),
  )

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
