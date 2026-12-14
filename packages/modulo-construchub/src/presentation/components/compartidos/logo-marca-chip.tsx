// ===================================================================
// COMPONENTE: LogoMarcaChip — logo de la Oficina Isla (v1.36.0)
// ===================================================================
// Chip blanco con el logo oficial de la Oficina Isla para los
// encabezados de los INFORMES EN PANTALLA de todos los módulos.
// Usa el mismo JPEG base64 del kit PDF (logo-marca.ts), por lo que
// funciona idéntico en web y desktop, sin red ni assets externos.
// ===================================================================

import { LOGO_OFICINA_ISLA } from './logo-marca'
import { cn } from '../../../lib/utils'

export function LogoMarcaChip({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
        'border border-border/60 bg-white p-1 shadow-sm',
        className,
      )}
    >
      {/* <img> directo: data URI base64 embebida, next/image no la procesa
          (la regla @next/next/no-img-element está desactivada en el config) */}
      <img
        src={LOGO_OFICINA_ISLA}
        alt="Logo Oficina Isla"
        className="h-full w-full rounded-lg object-contain"
        draggable={false}
      />
    </div>
  )
}
