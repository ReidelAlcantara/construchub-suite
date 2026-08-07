// ===================================================================
// THEME PROVIDER (next-themes)
// ===================================================================
// Permite alternar entre tema claro y oscuro. Está configurado para
// usar la clase "dark" en el elemento <html>, que es lo que Tailwind
// espera por defecto.
// ===================================================================

'use client'

import * as React from 'react'
import { ThemeProvider as NextThemesProvider } from 'next-themes'

type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>
}
