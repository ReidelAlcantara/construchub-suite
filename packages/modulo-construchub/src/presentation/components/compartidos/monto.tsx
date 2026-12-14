'use client'

// ===================================================================
// MONTO — montos con tipografía tabular (Sprint 1 · Capa 3)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// Alinea los dígitos por columna en tablas y tarjetas (las cifras
// "bailan" menos al actualizar). Usa las utilidades .monto/.num-tabular
// definidas en globals.css (Capa 0) y el formatCUP centralizado de
// src/lib/format.ts — elimina las copias locales del formateador.
// ===================================================================

import { formatCUP } from '../../../lib/format'
import { cn } from '../../../lib/utils'

export function Monto({
  valor,
  className,
}: {
  valor: number | null | undefined
  className?: string
}) {
  return <span className={cn('monto num-tabular', className)}>{formatCUP(valor)}</span>
}
