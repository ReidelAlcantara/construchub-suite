// ===================================================================
// COMPONENTE: LineaTiempoSeccion — línea de tiempo unificada de obra
// (F-E.4 · FD-10)
// ===================================================================
// «La línea de tiempo unificada de obra incorpora las anotaciones del
// libro de obra (Res. 742/2000)» (FD-10): una sola cronología de la
// obra de gestión que fusiona los acontecimientos reales del
// cronograma CPM (inicios/fines de actividad, hitos, cierre de
// objetos) con las anotaciones del Libro de Obra de cada expediente,
// folio a folio. Solo se monta si FD-10 está habilitado (bandera por
// flujo).
// ===================================================================

'use client'

import { useMemo, useState } from 'react'
import {
  PlayCircle, CheckCircle2, Diamond, BookOpen, Loader2, AlertTriangle,
  Flag, Filter, Clock3,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card'
import { GradientText } from '../ui-futurista'
import { formatFechaHoraLocal } from '../../../lib/format'
import { fdHabilitado } from '../../../flags'
import { useLineaTiempo } from '../../viewmodels/linea-tiempo.viewmodel'
import type { EventoLineaTiempo } from '../../viewmodels/linea-tiempo.viewmodel'

/** Metadatos visuales por tipo de acontecimiento. */
const TIPOS: Record<
  EventoLineaTiempo['tipo'],
  { icon: typeof PlayCircle; color: string; etiqueta: string }
> = {
  'actividad-iniciada': { icon: PlayCircle, color: 'text-blue-400 border-blue-400/40', etiqueta: 'Actividad iniciada' },
  'actividad-terminada': { icon: CheckCircle2, color: 'text-emerald-400 border-emerald-400/40', etiqueta: 'Actividad terminada' },
  hito: { icon: Diamond, color: 'text-violet-400 border-violet-400/40', etiqueta: 'Hito cumplido' },
  'anotacion-libro-obra': { icon: BookOpen, color: 'text-amber-400 border-amber-400/40', etiqueta: 'Libro de Obra' },
  'objeto-terminado': { icon: Flag, color: 'text-cyan-400 border-cyan-400/40', etiqueta: 'Objeto terminado' },
}

/** Un nodo de la cronología (la línea vertical con su tarjeta). */
function NodoEvento({ e }: { e: EventoLineaTiempo }) {
  const meta = TIPOS[e.tipo]
  const Icon = meta.icon
  return (
    <li className="relative pl-10 pb-5 last:pb-0">
      {/* La línea vertical de la cronología */}
      <span
        className="absolute left-[15px] top-8 bottom-0 w-px bg-border last:hidden"
        aria-hidden
      />
      {/* El nodo del acontecimiento */}
      <span
        className={`absolute left-0 top-1.5 flex h-8 w-8 items-center justify-center rounded-full border bg-card ${meta.color}`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="pt-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground">{e.titulo}</span>
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${meta.color}`}>
            {meta.etiqueta}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {formatFechaHoraLocal(e.fecha)}
          {e.objetoNombre ? ` · ${e.objetoNombre}` : ''}
          {e.actor ? ` · ${e.actor}` : ''}
        </p>
        {e.detalle && <p className="mt-1 text-sm text-muted-foreground">{e.detalle}</p>}
        {e.adjuntoUrl && (
          <a
            href={e.adjuntoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-xs font-medium text-primary hover:underline"
          >
            Ver adjunto de la página física →
          </a>
        )}
      </div>
    </li>
  )
}

export function LineaTiempoSeccion({ obraId }: { obraId: string }) {
  const { data, isLoading, error } = useLineaTiempo(obraId)

  // Filtro: mostrar/ocultar las anotaciones del Libro de Obra (la
  // bitácora puede ser voluminosa; el resto de la línea queda limpio).
  const [conLibroObra, setConLibroObra] = useState(true)

  // Bandera por flujo: sin FD-10 la sección no existe.
  if (!fdHabilitado('FD-10')) return null

  const eventos = useMemo(
    () =>
      (data?.eventos ?? []).filter(
        (e) => conLibroObra || e.tipo !== 'anotacion-libro-obra',
      ),
    [data, conLibroObra],
  )

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
          Cargando la línea de tiempo de la obra…
        </CardContent>
      </Card>
    )
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          <AlertTriangle className="mx-auto mb-2 h-5 w-5 text-amber-400" />
          La línea de tiempo unificada no está disponible ahora.
        </CardContent>
      </Card>
    )
  }

  const hayLibro = data.resumen.porTipo['anotacion-libro-obra'] > 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock3 className="h-5 w-5 text-primary" />
          <GradientText>Línea de tiempo de la obra</GradientText>
        </CardTitle>
        <CardDescription>
          La cronología unificada de «{data.nombre}»: el cronograma CPM (inicios, fines e
          hitos reales) junto a las anotaciones del Libro de Obra (Res. 742/2000) de cada
          expediente — {data.resumen.totalEventos} acontecimiento
          {data.resumen.totalEventos === 1 ? '' : 's'}
          {data.resumen.primeraFecha ? `, de ${formatFechaHoraLocal(data.resumen.primeraFecha)}` : ''}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hayLibro && (
          <label className="mb-4 inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <input
              type="checkbox"
              checked={conLibroObra}
              onChange={(e) => setConLibroObra(e.target.checked)}
              className="h-3.5 w-3.5 accent-primary"
            />
            Incluir las anotaciones del Libro de Obra ({data.resumen.porTipo['anotacion-libro-obra']})
          </label>
        )}

        {eventos.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Todavía no hay acontecimientos en la línea de tiempo de esta obra: registre avance
            en los cronogramas o anotaciones en el Libro de Obra de sus expedientes.
          </p>
        ) : (
          <ul className="max-h-[480px] overflow-y-auto pr-2">
            {eventos.map((e) => (
              <NodoEvento key={`${e.tipo}-${e.refId ?? e.fecha}-${e.titulo}`} e={e} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
