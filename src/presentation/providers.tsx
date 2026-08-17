// ===================================================================
// PROVIDER: React Query
// ===================================================================
// Configuración optimizada para evitar refetch innecesarios:
// - staleTime: 30s → los datos se consideran frescos por 30s
//   (evita refetch al cambiar entre vistas o recuperar foco)
// - refetchOnMount: true (no 'always') → solo refetch si está stale
// - refetchOnWindowFocus: false → no refetch al recuperar foco de la ventana
// - gcTime: 5 min → cache de queries inactivos por 5 minutos
//
// Las mutaciones invalidan queries específicas con refetchType: 'active'
// para que solo se refetchen las que están visibles.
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
            refetchOnWindowFocus: false,
            staleTime: 30 * 1000, // 30s: datos considerados frescos
            refetchOnMount: true, // solo refetch si está stale
            gcTime: 5 * 60 * 1000, // 5 minutos de cache para queries inactivos
          },
        },
      }),
  )

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
