'use client'

// ===================================================================
// PÍLDORA DE % CERTIFICADO SOBRE EL VALOR CONTRATADO (v1.24.0)
// ===================================================================
// Pequeño diálogo (tooltip enfocable/hover) que acompaña a la
// estadística "Total Certificado" del resumen financiero — tanto en
// el detalle de la OBRA (consolidado de sus objetos) como en el
// detalle de un OBJETO de obra:
//
//   [ⓘ 42,3%]  →  "42,3% del valor contratado"
//                 CUP 5,100.00 certificados de CUP 12,000.00 contratados.
//                 Queda por certificar CUP 6,900.00 (57,7%).
//
// El porcentaje se calcula en vivo: totalCertificado / valorContratado.
// Estados: normal (primary), 100% exacto (accent) y sobregiro > 100%
// (destructive). Sin valor contratado → "N/D" con su explicación.
//
// Escrito solo con primitivas disponibles en web Y desktop
// (Tooltip de Radix) para mantener ambos src sincronizados.
// ===================================================================

import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip'
import { formatCUP, formatPorcentaje } from '../../../lib/format'
import { cn } from '../../../lib/utils'

interface PorcentajeCertificadoProps {
  /** Total certificado acumulado (CUP). */
  totalCertificado: number
  /** Valor total contratado de referencia (CUP). null si falta. */
  valorContratado: number | null | undefined
  /** Clases extra para la píldora. */
  className?: string
}

export function PorcentajeCertificado({
  totalCertificado,
  valorContratado,
  className,
}: PorcentajeCertificadoProps) {
  // === Cálculo del porcentaje real ===
  const calculable =
    typeof valorContratado === 'number' && Number.isFinite(valorContratado) && valorContratado > 0
  const porcentaje = calculable ? (totalCertificado / (valorContratado as number)) * 100 : null
  const excedido = porcentaje !== null && porcentaje > 100.05
  const justo = porcentaje !== null && Math.abs(porcentaje - 100) <= 0.05
  const restante = calculable ? (valorContratado as number) - totalCertificado : null

  // === Contenido del pequeño diálogo ===
  const contenido = calculable && porcentaje !== null ? (
    <div className="space-y-1">
      <p className="font-semibold">{formatPorcentaje(porcentaje, 1)} del valor contratado</p>
      <p className="text-[0.6875rem] leading-snug opacity-90">
        {formatCUP(totalCertificado)} certificados de {formatCUP(valorContratado)} contratados.
      </p>
      <p className="text-[0.6875rem] leading-snug opacity-90">
        {excedido
          ? 'La certificación excede el valor contratado (sobregiro).'
          : justo
            ? 'La certificación cubre exactamente el valor contratado.'
            : `Queda por certificar ${formatCUP(restante)} (${formatPorcentaje(100 - (porcentaje as number), 1)}).`}
      </p>
    </div>
  ) : (
    <p>No hay valor contratado registrado para calcular el porcentaje.</p>
  )

  // === Píldora (disparador del tooltip) ===
  const textoPildora = calculable ? formatPorcentaje(porcentaje, 1) : 'N/D'
  const etiquetaAccesible = calculable
    ? `${textoPildora} del valor contratado — ver detalle`
    : 'Porcentaje del valor contratado no disponible'

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={etiquetaAccesible}
          className={cn(
            'inline-flex flex-shrink-0 cursor-help items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
            !calculable
              ? 'border-border bg-muted/40 text-muted-foreground'
              : excedido
                ? 'border-destructive/40 bg-destructive/10 text-destructive'
                : justo
                  ? 'border-accent/40 bg-accent/10 text-accent'
                  : 'border-primary/40 bg-primary/10 text-primary',
            className,
          )}
        >
          <Info className="size-3" aria-hidden />
          {textoPildora}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="max-w-64 text-left">
        {contenido}
      </TooltipContent>
    </Tooltip>
  )
}
