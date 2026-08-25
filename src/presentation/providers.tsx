// ===================================================================
// PROVIDER: React Query
// ===================================================================
// Configuración optimizada para actualizaciones rápidas:
// - staleTime: 0 → los datos se consideran stale inmediatamente.
//   invalidateQueries dispara un refetch instantáneo.
// - refetchOnWindowFocus: true → refetch al recuperar foco
// - gcTime: 5 min → cache de queries inactivos por 5 minutos
//
// IMPORTANTE: cada fetch en los viewmodels usa cache: 'no-store'
// para evitar que el navegador sirva respuestas HTTP cacheadas.
// Esto asegura que la UI se actualice inmediatamente después de
// crear/editar/eliminar.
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
            staleTime: 0, // 0s: invalidar → refetch inmediato
            refetchOnMount: true,
            gcTime: 5 * 60 * 1000,
          },
          mutations: {
            retry: 0,
          },
        },
      }),
  )

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
