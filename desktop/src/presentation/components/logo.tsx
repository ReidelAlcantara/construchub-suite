// ===================================================================
// COMPONENTE: Logo de ConstrucHub
// ===================================================================
// Muestra el isotipo + wordmark de la aplicación.
// Variantes: completa (con texto) o solo icono.
//
// DESKTOP: <img> nativo en lugar de next/image (no aplica el
// optimizador de imágenes de Next.js en Tauri).
// ===================================================================

import { cn } from '@/lib/utils'

interface LogoProps {
  /** Tamaño del icono en píxeles. */
  size?: number
  /** Mostrar el texto "ConstrucHub" al lado del icono. */
  conTexto?: boolean
  /** Clase adicional para personalizar. */
  className?: string
}

export function Logo({ size = 40, conTexto = true, className }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <img
        src="/icons/icon-192.svg"
        alt="ConstrucHub"
        width={size}
        height={size}
        className="rounded-xl"
      />
      {conTexto && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-xl font-bold tracking-tight">
            Construc<span className="text-primary">Hub</span>
          </span>
          <span className="text-[10px] text-muted-foreground tracking-wider uppercase">
            Construcción · Cuba
          </span>
        </div>
      )}
    </div>
  )
}
