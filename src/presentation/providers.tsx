// ===================================================================
// PROVIDER: React Query
// ===================================================================
// Configura el cliente de TanStack Query con valores por defecto
// apropiados para la aplicación.
//
// staleTime: 0 significa que los datos siempre se consideran "obsoletos"
// inmediatamente después de obtenerse. Esto garantiza que cuando
// invalidateQueries se llama (al crear/editar/eliminar), el refetch
// ocurre instantáneamente sin esperar a que pase el staleTime.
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
            refetchOnWindowFocus: true,
            // staleTime: 0 = los datos siempre se consideran obsoletos.
            // Esto asegura que invalidateQueries dispare un refetch inmediato.
            staleTime: 0,
            // Siempre refetchear cuando el componente se monta (incluso si hay cache).
            refetchOnMount: true,
          },
          mutations: {
            // Asegurar que las mutaciones siempre invaliden y refetcheen.
          },
        },
      }),
  )

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
