'use client'

// ===================================================================
// SELECTOR DE MODALIDAD DE DÍAS (v1.21.0)
// ===================================================================
// Control compartido (web y desktop) para elegir cómo se cuentan
// los días de plazo del cronograma de ejecución:
//   - Sábados hábiles (por defecto del negocio)
//   - Lunes a viernes
//   - Días calendario
//
// Autocontenido: lee y persiste la preferencia vía
// useModalidadDias (localStorage + evento de sincronización). Al
// cambiar, TODOS los consumidores del hook (listas, detalle de
// obra, secciones del cronograma) se recalculan al instante.
//
// Variantes de presentación:
//   - completa (por defecto): etiqueta + select + ayuda de la
//     modalidad activa — para cabeceras de sección.
//   - compacta: solo el select — para toolbars de listas.
// ===================================================================

import { CalendarClock } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MODALIDADES_DIAS_PLAZO } from '@/domain/cronograma'
import { useModalidadDias } from '@/presentation/hooks/use-modalidad-dias'
import { cn } from '@/lib/utils'

interface SelectorModalidadDiasProps {
  /** Clases extra para el contenedor. */
  className?: string
  /** Solo el control, sin etiqueta ni ayuda (toolbars). */
  compacto?: boolean
  /** Etiqueta alternativa (por defecto: "Conteo de días"). */
  etiqueta?: string
}

export function SelectorModalidadDias({
  className,
  compacto = false,
  etiqueta = 'Conteo de días',
}: SelectorModalidadDiasProps) {
  const { modalidad, establecerModalidad } = useModalidadDias()
  const activa = MODALIDADES_DIAS_PLAZO.find((m) => m.valor === modalidad)

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label
        className="text-xs font-medium text-muted-foreground"
        // eslint-disable-next-line jsx-a11y/label-has-associated-control -- el control asociado es el trigger siguiente
      >
        {compacto ? null : (
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="size-3.5" aria-hidden />
            {etiqueta}
          </span>
        )}
        <span className="sr-only">
          {etiqueta}: cómo se cuentan los días de plazo del cronograma
        </span>
      </label>
      <Select value={modalidad} onValueChange={(v) => establecerModalidad(v as typeof modalidad)}>
        <SelectTrigger
          aria-label={etiqueta}
          className={cn('h-8 w-full text-xs', compacto && 'w-full sm:w-auto sm:min-w-36 gap-1.5')}
        >
          <SelectValue placeholder="Conteo de días" />
        </SelectTrigger>
        {/* v1.23.0 (fix): el menú ya no se desborda fuera de la tarjeta
            que lo contiene — su anchura se ajusta a la del disparador
            (las descripciones envuelven) y se alinea al borde derecho
            para crecer hacia adentro en tarjetas estrechas. */}
        <SelectContent
          align="end"
          className="w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-2rem)]"
        >
          {MODALIDADES_DIAS_PLAZO.map((m) => (
            <SelectItem key={m.valor} value={m.valor} className="text-xs">
              <span className="flex flex-col gap-0.5 py-0.5">
                <span>{m.etiqueta}</span>
                <span className="text-[0.6875rem] leading-snug text-muted-foreground">
                  {m.descripcion}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {compacto || !activa ? null : (
        <p className="text-[0.6875rem] leading-snug text-muted-foreground">
          {activa.descripcion}
        </p>
      )}
    </div>
  )
}
