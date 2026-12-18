// ===================================================================
// COMPONENTE: Logo de ConstrucHub
// ===================================================================
// Muestra el isotipo + wordmark de la aplicación.
// Variantes: completa (con texto) o solo icono.
//
// Sesión 37: la ruta del isotipo pasa por rutaInterna (patrón F-D.3
// de los assets del módulo — mismo precedente que los datos de
// PreconsNav): cada host sirve el PNG bajo su base. Montado en el
// shell es /gestion/icons/icon-192.png (el 404 de /icons/* en el
// splash y el header de /gestion era un logo roto en producción);
// en el despliegue propio y el escritorio sigue siendo /icons/*.
// ===================================================================

import Image from 'next/image'
import { cn } from '../../lib/utils'
import { rutaInterna } from '../../rutas'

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
      <Image
        src={rutaInterna('/icons/icon-192.png')}
        alt="ConstrucHub"
        width={size}
        height={size}
        priority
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
