// ===================================================================
// COMPONENTES: Skeletons reutilizables para estados de carga
// ===================================================================
// Placeholders con la misma estructura visual que el contenido final,
// para dar feedback inmediato al usuario mientras carga la data.
// ===================================================================

'use client'

import { Skeleton } from '../../../components/ui/skeleton'
import { Card, CardContent, CardHeader } from '../../../components/ui/card'

// === Skeleton para lista de obras ===
export function ObrasListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="border-border/50">
          <CardHeader>
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2 mt-1" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
            <div className="flex gap-2 pt-2">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// === Skeleton para lista de objetos de obra ===
export function ObjetosListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="border-border/50">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
            <div className="grid grid-cols-3 gap-2 pt-2">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// === Skeleton para detalle de objeto ===
export function ObjetoDetalleSkeleton() {
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <Skeleton className="h-4 w-48" />
      <div className="flex gap-4">
        <Skeleton className="h-16 w-16 rounded-2xl" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-8 w-2/3" />
          <div className="flex gap-2">
            <Skeleton className="h-5 w-32 rounded-full" />
            <Skeleton className="h-5 w-28 rounded-full" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-lg" />
    </div>
  )
}

// === Skeleton para listas de tarjetas-fila (vales, facturas, presupuestos)
// Sprint 1 · Capa 5 — misma forma que el dato real que reemplaza ===
export function FilasSkeleton({ filas = 5 }: { filas?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: filas }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border/50 bg-card/40 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-lg flex-shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <Skeleton className="h-3 w-52" />
            </div>
            <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
              <Skeleton className="h-9 w-24 rounded-lg" />
              <Skeleton className="h-9 w-16 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// === Skeleton para grillas de tarjetas (facturas de servicio, etc.) ===
export function TarjetasSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border/50 bg-card/40 p-4">
          <div className="flex items-start justify-between mb-3">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <Skeleton className="h-7 w-7 rounded-md" />
          </div>
          <Skeleton className="h-4 w-28 mb-1" />
          <Skeleton className="h-3 w-36 mb-3" />
          <div className="pt-3 border-t border-border/50 space-y-1">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-6 w-28" />
          </div>
          <div className="mt-2">
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

// === Skeleton genérico para tablas ===
export function TablaSkeleton({
  filas = 5,
  columnas = 4,
}: {
  filas?: number
  columnas?: number
}) {
  return (
    <div className="rounded-lg border border-border/50 overflow-hidden">
      <div className="bg-muted/30 px-3 py-2 border-b border-border/50">
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="p-3 space-y-2">
        {Array.from({ length: filas }).map((_, i) => (
          <div key={i} className="flex gap-2">
            {Array.from({ length: columnas }).map((_, j) => (
              <Skeleton key={j} className="h-8 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
