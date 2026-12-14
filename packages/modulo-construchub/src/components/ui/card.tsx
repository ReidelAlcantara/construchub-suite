import * as React from "react"

import { cn } from '../../lib/utils'

// ===================================================================
// CAPA 1 — PRIMITIVOS DE MARCA (Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md)
// ===================================================================
// Card glassmorphism: el token --card es translúcido (70%) desde
// Capa 0; con backdrop-blur el borde de la tarjeta se comporta como
// vidrio real sobre los gradientes del fondo. Dos acabados:
//   - default: vidrio fino (blur-lg, elevación e2)
//   - glass:   vidrio hero (blur-2xl, elevación e3, borde de luz)
// Sin soporte de backdrop-filter, la translucidez del token sigue
// funcionando como degradación elegante.
// ===================================================================

function Card({ className, variant = "default", ...props }: React.ComponentProps<"div"> & {
  variant?: "default" | "glass"
}) {
  return (
    <div
      data-slot="card"
      className={cn(
        "bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6",
        variant === "glass" ? "card-brillo backdrop-blur-2xl border-white/50 shadow-e3 dark:border-white/10" : "backdrop-blur-lg border-border/70 shadow-e2",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("leading-none font-semibold", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-6", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6 [.border-t]:pt-6", className)}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
