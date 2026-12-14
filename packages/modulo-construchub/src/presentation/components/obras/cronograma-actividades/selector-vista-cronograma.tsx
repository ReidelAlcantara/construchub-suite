'use client'

// ===================================================================
// SELECTOR DE TIPO DE CRONOGRAMA (v1.28.0)
// ===================================================================
// Control compartido (web y desktop) para elegir QUÉ tipo de
// cronograma de actividades se muestra:
//   - Gantt — barras de tiempo con dependencias e hitos.
//   - Físico-financiero — plan/real por mes con certificaciones.
//   - Curva S — acumulado planificado vs ejecutado (SPI/CPI).
//   - Red CPM — ruta crítica, holguras, inicios/fin temprano-tardío.
//
// Mismo patrón visual y de persistencia que
// compartidos/selector-modalidad-dias: primitivas crudas de Radix
// para que SOLO la etiqueta viaje en ItemText (fix v1.24.0) y
// preferencia en localStorage vía useVistaCronograma.
// ===================================================================

import * as SelectPrimitive from '@radix-ui/react-select'
import { CheckIcon, GanttChartSquare } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from '../../../../components/ui/select'
import { VISTAS_CRONOGRAMA } from '../../../../domain/cronograma-actividades'
import { useVistaCronograma } from '../../../hooks/use-tipo-vista-cronograma'
import { cn } from '../../../../lib/utils'

interface SelectorVistaCronogramaProps {
  /** Clases extra para el contenedor. */
  className?: string
  /** Solo el control, sin etiqueta ni ayuda (toolbars). */
  compacto?: boolean
  /** Etiqueta alternativa (por defecto: "Tipo de cronograma"). */
  etiqueta?: string
}

export function SelectorVistaCronograma({
  className,
  compacto = false,
  etiqueta = 'Tipo de cronograma',
}: SelectorVistaCronogramaProps) {
  const { vista, establecerVista } = useVistaCronograma()
  const activa = VISTAS_CRONOGRAMA.find((v) => v.valor === vista)

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label
        className="text-xs font-medium text-muted-foreground"
         
      >
        {compacto ? null : (
          <span className="inline-flex items-center gap-1.5">
            <GanttChartSquare className="size-3.5" aria-hidden />
            {etiqueta}
          </span>
        )}
        <span className="sr-only">
          {etiqueta}: qué tipo de cronograma de actividades se muestra
        </span>
      </label>
      <Select value={vista} onValueChange={(v) => establecerVista(v as typeof vista)}>
        <SelectTrigger
          aria-label={etiqueta}
          className="h-8 w-full text-xs"
        >
          <SelectValue placeholder="Tipo de cronograma" />
        </SelectTrigger>
        <SelectContent
          align="end"
          className="w-[var(--radix-select-trigger-width)] min-w-56 max-w-[calc(100vw-2rem)]"
        >
          {VISTAS_CRONOGRAMA.map((v) => (
            <SelectPrimitive.Item
              key={v.valor}
              value={v.valor}
              className="focus:bg-accent focus:text-accent-foreground relative flex w-full cursor-default select-none flex-col items-start gap-0.5 rounded-sm py-1.5 pr-8 pl-2 text-xs outline-hidden data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
            >
              <span className="absolute right-2 top-2 flex size-3.5 items-center justify-center">
                <SelectPrimitive.ItemIndicator>
                  <CheckIcon className="size-4" />
                </SelectPrimitive.ItemIndicator>
              </span>
              <SelectPrimitive.ItemText asChild>
                <span className="font-medium">{v.etiqueta}</span>
              </SelectPrimitive.ItemText>
              <span className="text-[0.6875rem] leading-snug text-muted-foreground">
                {v.descripcion}
              </span>
            </SelectPrimitive.Item>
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
