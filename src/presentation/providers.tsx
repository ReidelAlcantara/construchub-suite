// ===================================================================
// PROVIDER: React Query
// ===================================================================
// staleTime: 0 + refetchOnMount: 'always' garantiza refetch inmediato.
// gcTime: Infinity para mantener cache de queries no activas disponible.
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
            retry: 1,
            refetchOnWindowFocus: true,
            staleTime: 0,
            // 'always' = siempre refetchear al montar, incluso si hay cache fresco.
            refetchOnMount: 'always' as const,
            gcTime: 5 * 60 * 1000, // 5 minutos de cache para queries inactivos
          },
        },
      }),
  )

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
