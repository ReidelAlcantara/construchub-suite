'use client'

// ===================================================================
// ESTADO BADGE — badges de estado unificados (Sprint 1 · Capa 3)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// ANTES: el mapa ESTADO_CONFIG estaba duplicado en 5 módulos
// (vales, facturas, ofertas, facturas-servicio, presupuestos) y cada
// módulo renderizaba GlowBadge a su manera. AHORA: una sola fuente de
// verdad para etiquetas y colores por estado de documento/expediente.
// ===================================================================

import type { EstadoDocumento, EstadoExpediente } from '@/domain/types'
import { GlowBadge } from '@/presentation/components/ui-futurista'

type GlowVariant = 'default' | 'success' | 'warning' | 'danger' | 'info'

export interface EstadoCfg {
  label: string
  variant: GlowVariant
}

/** Fuente única para estados de documento (BORRADOR/EMITIDO/APROBADO/ANULADO) */
export const ESTADO_DOCUMENTO_CONFIG: Record<EstadoDocumento, EstadoCfg> = {
  BORRADOR: { label: 'Borrador', variant: 'default' },
  EMITIDO: { label: 'Emitido', variant: 'info' },
  APROBADO: { label: 'Aprobado', variant: 'success' },
  ANULADO: { label: 'Anulado', variant: 'danger' },
}

/** Fuente única para estados de expediente (ABIERTO/EN_REVISION/CERRADO) */
export const ESTADO_EXPEDIENTE_CONFIG: Record<EstadoExpediente, EstadoCfg> = {
  ABIERTO: { label: 'Abierto', variant: 'info' },
  EN_REVISION: { label: 'En revisión', variant: 'warning' },
  CERRADO: { label: 'Cerrado', variant: 'default' },
}

/** Badge de estado de documento homologado */
export function EstadoBadge({
  estado,
  className,
}: {
  estado: EstadoDocumento
  className?: string
}) {
  const cfg = ESTADO_DOCUMENTO_CONFIG[estado]
  return (
    <GlowBadge variant={cfg.variant} className={className}>
      {cfg.label}
    </GlowBadge>
  )
}

/** Badge de estado de expediente homologado */
export function ExpedienteBadge({
  estado,
  className,
}: {
  estado: EstadoExpediente
  className?: string
}) {
  const cfg = ESTADO_EXPEDIENTE_CONFIG[estado]
  return (
    <GlowBadge variant={cfg.variant} className={className}>
      {cfg.label}
    </GlowBadge>
  )
}

/** Badge de estado de pago: pagada (verde) / pendiente (ámbar) */
export function PagoBadge({ pagada, className }: { pagada: boolean; className?: string }) {
  return (
    <GlowBadge variant={pagada ? 'success' : 'warning'} className={className}>
      {pagada ? 'Pagada' : 'Pendiente'}
    </GlowBadge>
  )
}
