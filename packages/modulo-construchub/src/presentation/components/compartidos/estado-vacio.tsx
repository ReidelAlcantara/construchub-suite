'use client'

// ===================================================================
// ESTADO VACÍO — estados vacíos homologados (Sprint 1 · Capa 5)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// Patrón único: icono + título + descripción + acción primaria.
// Toda lista vacía ofrece una salida (crear, quitar el filtro, etc.).
// Sustituye los bloques dashed ad-hoc de vales, facturas, presupuestos,
// facturas de servicio y obras.
// ===================================================================

import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Card, CardContent } from '../../../components/ui/card'
import { cn } from '../../../lib/utils'

export function EstadoVacio({
  icono: Icon,
  titulo,
  descripcion,
  accion,
  className,
}: {
  icono: LucideIcon
  titulo: string
  descripcion?: string
  accion?: ReactNode
  className?: string
}) {
  return (
    <Card className={cn('border-dashed border-2 border-border bg-card/30', className)}>
      <CardContent className="p-10 sm:p-12 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/10 bg-primary/5">
          <Icon className="h-8 w-8 text-muted-foreground/60" />
        </div>
        <p className="text-sm font-semibold text-foreground mb-1">{titulo}</p>
        {descripcion && (
          <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">{descripcion}</p>
        )}
        {accion && <div className="mt-1">{accion}</div>}
      </CardContent>
    </Card>
  )
}
