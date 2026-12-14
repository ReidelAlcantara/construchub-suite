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
//
// v1.24.0 (fix overflow, obra y detalle de objeto): los ítems se
// construyen con las primitivas crudas de Radix para que SOLO la
// etiqueta viaje dentro de ItemText. Radix espeja TODO el contenido
// de ItemText en el disparador (SelectValue): al incluir también la
// descripción larga, el disparador medía ~380 px de ancho y sobresalía
// de la grilla/tarjeta que lo contiene (y el menú, igual de ancho).
// La descripción se renderiza FUERA de ItemText: visible en el menú,
// nunca en el disparador.
// ===================================================================

import * as SelectPrimitive from '@radix-ui/react-select'
import { CalendarClock, CheckIcon } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select'
import { MODALIDADES_DIAS_PLAZO } from '../../../domain/cronograma'
import { useModalidadDias } from '../../hooks/use-modalidad-dias'
import { cn } from '../../../lib/utils'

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
        // el control asociado es el trigger siguiente (la regla
        // jsx-a11y no viaja en el lint del paquete: reactConfig)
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
        {/* v1.23.0: anchura ligada al disparador y alineada al borde
            derecho para crecer hacia adentro. v1.24.0: min-w para que
            las descripciones respiren sin ensanchar el disparador. */}
        <SelectContent
          align="end"
          className="w-[var(--radix-select-trigger-width)] min-w-56 max-w-[calc(100vw-2rem)]"
        >
          {MODALIDADES_DIAS_PLAZO.map((m) => (
            // Ítem crudo (no el wrapper SelectItem): el wrapper
            // envuelve TODOS los hijos en ItemText y Radix los espeja
            // en el disparador. Aquí ItemText recibe solo la etiqueta.
            <SelectPrimitive.Item
              key={m.valor}
              value={m.valor}
              className="focus:bg-accent focus:text-accent-foreground relative flex w-full cursor-default select-none flex-col items-start gap-0.5 rounded-sm py-1.5 pr-8 pl-2 text-xs outline-hidden data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
            >
              <span className="absolute right-2 top-2 flex size-3.5 items-center justify-center">
                <SelectPrimitive.ItemIndicator>
                  <CheckIcon className="size-4" />
                </SelectPrimitive.ItemIndicator>
              </span>
              <SelectPrimitive.ItemText asChild>
                <span className="font-medium">{m.etiqueta}</span>
              </SelectPrimitive.ItemText>
              <span className="text-[0.6875rem] leading-snug text-muted-foreground">
                {m.descripcion}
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
