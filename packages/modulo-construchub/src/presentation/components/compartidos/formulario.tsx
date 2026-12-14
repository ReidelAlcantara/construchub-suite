'use client'

// ===================================================================
// FORMULARIO — kit estándar de formularios (Sprint 3 · Capa 4)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// Layout estándar para TODOS los flujos de alta (obra, vale,
// certificación, factura, presupuesto...):
//   · DialogoFormulario — diálogo con cabecera y medidas unificadas.
//   · SeccionFormulario — separador de sección (antes duplicado en 8
//     archivos con el mismo markup de líneas `h-px flex-1 bg-border`).
//   · CampoFormulario — etiqueta arriba, control, ayuda abajo y error
//     inline consistente (antes el botón simplemente quedaba mudo).
//   · CampoAuto — caja de solo lectura para valores calculados o
//     derivados ("Mes certificado (auto)", "Total factura"...).
//   · PieFormulario — pie con Cancelar + acción primaria y estado de
//     carga homologado.
//
// El estilo de error vive en globals.css (.campo-invalido) para que
// Inputs, Textareas y Selects adopten el borde destructivo sin
// repetir clases en cada control.
// ===================================================================

import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Button } from '../../../components/ui/button'
import { Label } from '../../../components/ui/label'
import { cn } from '../../../lib/utils'

// -------------------------------------------------------------------
// Diálogo estándar de formulario
// -------------------------------------------------------------------

export function DialogoFormulario({
  open,
  onOpenChange,
  titulo,
  descripcion,
  icono,
  /** 'amplio' para formularios con muchas secciones (vale, certificación). */
  anchura = 'normal',
  /** Añade el acabado glass-strong (diálogos sobre paneles con grid). */
  vidrio = false,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  titulo: ReactNode
  descripcion?: ReactNode
  icono?: ReactNode
  anchura?: 'normal' | 'amplio'
  vidrio?: boolean
  children: ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'max-h-[90vh] overflow-y-auto',
          anchura === 'amplio' ? 'sm:max-w-2xl' : 'sm:max-w-lg',
          vidrio && 'glass-strong',
        )}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
              {icono}
              {titulo}
            </DialogTitle>
            {descripcion && (
              <DialogDescription className="text-sm text-muted-foreground">
                {descripcion}
              </DialogDescription>
            )}
          </div>
          {children}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// -------------------------------------------------------------------
// Separador de sección
// -------------------------------------------------------------------

export function SeccionFormulario({
  titulo,
  icono,
  className,
}: {
  titulo: string
  icono?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground',
        className,
      )}
    >
      <span className="h-px flex-1 bg-border" />
      {icono}
      {titulo}
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

// -------------------------------------------------------------------
// Campo: etiqueta arriba · control · ayuda abajo · error inline
// -------------------------------------------------------------------

export function CampoFormulario({
  id,
  etiqueta,
  requerido = false,
  ayuda,
  error,
  className,
  children,
}: {
  /** id del control (la etiqueta se asocia con htmlFor). */
  id: string
  etiqueta: string
  requerido?: boolean
  /** Texto de ayuda bajo el control (siempre visible). */
  ayuda?: string
  /** Mensaje de error inline; se anuncia con role="alert". */
  error?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('space-y-1.5', error && 'campo-invalido', className)}>
      <Label htmlFor={id} className="text-xs font-medium">
        {etiqueta}
        {requerido && (
          <span className="ml-0.5 text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs font-medium text-destructive"
        >
          {error}
        </p>
      ) : ayuda ? (
        <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">
          {ayuda}
        </p>
      ) : null}
    </div>
  )
}

// -------------------------------------------------------------------
// Campo de solo lectura / valor calculado
// -------------------------------------------------------------------

export function CampoAuto({
  etiqueta,
  valor,
  className,
  destacado = false,
  nota,
}: {
  etiqueta: string
  valor: ReactNode
  className?: string
  /** Resalta el valor con el color primario (totales, derivados clave). */
  destacado?: boolean
  /** Micro-explicación bajo el valor ("Calc. automático"). */
  nota?: string
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label className="text-xs font-medium text-muted-foreground">
        {etiqueta}
      </Label>
      <div
        className={cn(
          'rounded-lg border px-3 py-2',
          destacado
            ? 'border-primary/20 bg-primary/5'
            : 'border-border/40 bg-muted/20',
        )}
      >
        <p
          className={cn(
            'text-sm font-semibold',
            destacado ? 'text-primary' : 'text-foreground',
          )}
        >
          {valor}
        </p>
        {nota && (
          <p className="text-[10px] text-muted-foreground/70">{nota}</p>
        )}
      </div>
    </div>
  )
}

// -------------------------------------------------------------------
// Pie de formulario: Cancelar + acción primaria con carga
// -------------------------------------------------------------------

export function PieFormulario({
  onCancelar,
  onGuardar,
  cargando,
  etiquetaGuardar,
  deshabilitado = false,
  className,
}: {
  onCancelar: () => void
  onGuardar: () => void
  cargando: boolean
  etiquetaGuardar: string
  /** Además de `cargando`: p. ej. cuando el guardado requiere datos externos. */
  deshabilitado?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
        className,
      )}
    >
      <Button
        type="button"
        variant="outline"
        onClick={onCancelar}
        disabled={cargando}
      >
        Cancelar
      </Button>
      <Button
        type="button"
        onClick={onGuardar}
        disabled={cargando || deshabilitado}
      >
        {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {etiquetaGuardar}
      </Button>
    </div>
  )
}
