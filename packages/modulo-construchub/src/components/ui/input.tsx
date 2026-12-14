import * as React from "react"

import { cn } from '../../lib/utils'

// CAPA 1 — PRIMITIVOS DE MARCA: focus ring violeta de marca (primary)
// con halo suave (shadow-e1) y afinidad en hover. El borde reactivo
// al foco es primary (no ring genérico) para identidad de marca;
// .campo-invalido sigue mandando en estado de error (Capa 4).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "hover:border-primary/35",
        "focus-visible:border-primary focus-visible:ring-ring/35 focus-visible:ring-[3px] focus-visible:shadow-e1",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
