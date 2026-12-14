// ===================================================================
// HELPERS COMPARTIDOS: Expedientes de Obra (v1.35.0)
// ===================================================================
// Elementos visuales y de catálogo compartidos por todas las
// secciones del expediente detallado: estados de sección, timeline,
// tarjetas de fase del proceso inversionista y catálogo de tipos.
// ===================================================================

'use client'

import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  Check, FileText, ScrollText, HardHat, Calendar, FileCheck2,
  Gavel, Ban, BookOpen, Eye, ShieldCheck, Flag, Handshake, Landmark,
  PauseCircle, SearchCheck, Award, Building2, type LucideIcon,
} from 'lucide-react'
import { Card, CardContent } from '../../../components/ui/card'
import { Badge } from '../../../components/ui/badge'
import { cn } from '../../../lib/utils'
import type { TipoDocumentoExpediente } from '../../../domain/types'

// === Catálogo de tipos de documento del expediente ===
const TIPOS_DOCUMENTO: { value: TipoDocumentoExpediente; label: string; icon: LucideIcon }[] = [
  { value: 'CONTRATO', label: 'Contrato', icon: FileText },
  // v1.36.0: 'Solicitud de trabajo' fuera del selector — la solicitud
  // de servicio/trabajo es el mismo documento que la Solicitud de
  // Oferta al constructor (Fase 1). El tipo se conserva en BD para
  // mostrar documentos históricos ya registrados.
  { value: 'CERTIFICACION', label: 'Certificación', icon: FileCheck2 },
  { value: 'ACTA_INICIO', label: 'Acta de inicio', icon: Flag },
  { value: 'ACTA_INSPECCION', label: 'Acta de inspección', icon: SearchCheck },
  { value: 'ACTA_ENTREGA_RECEPCION', label: 'Acta de entrega y recepción', icon: Handshake },
  { value: 'PLANO', label: 'Plano', icon: HardHat },
  { value: 'LICENCIA', label: 'Licencia', icon: Landmark },
  { value: 'ESPECIFICACION_TECNICA', label: 'Especificación técnica', icon: FileText },
  { value: 'CRONOGRAMA', label: 'Cronograma', icon: Calendar },
  { value: 'CONTROL_CALIDAD', label: 'Control de calidad', icon: ShieldCheck },
  { value: 'LIBRO_OBRA', label: 'Libro de obra', icon: BookOpen },
  { value: 'PRESUPUESTO', label: 'Presupuesto', icon: FileText },
  { value: 'LIQUIDACION', label: 'Liquidación', icon: Award },
  { value: 'OTRO', label: 'Otro', icon: FileText },
  // === v1.35.0: documentos de la conformación ===
  { value: 'COMUNICACION_ACEPTACION_OFERTA', label: 'Comunicación de aceptación de oferta', icon: Check },
  { value: 'COMUNICACION_NEGACION_OFERTA', label: 'Comunicación de negación de oferta', icon: Ban },
  { value: 'DICTAMEN_TECNICO', label: 'Dictamen técnico', icon: Gavel },
  { value: 'ACTA_TRABAJOS_OCULTOS', label: 'Acta de trabajos ocultos', icon: Eye },
  { value: 'ACTA_PARALIZACION', label: 'Acta de paralización', icon: PauseCircle },
  { value: 'ACTA_REVISION_CERTIFICACION', label: 'Acta de revisión de certificación', icon: SearchCheck },
  { value: 'ACTA_TERMINACION_OBRA', label: 'Acta de terminación de obra', icon: Award },
  { value: 'ACTA_ENTREGA_EXPLOTADOR', label: 'Acta de terminación y entrega', icon: Handshake },
]

export function labelTipoDoc(tipo: string): string {
  return TIPOS_DOCUMENTO.find((t) => t.value === tipo)?.label ?? tipo
}

export function iconTipoDoc(tipo: string): LucideIcon {
  return TIPOS_DOCUMENTO.find((t) => t.value === tipo)?.icon ?? FileText
}

// === Estados de progreso de una sección ===
export type EstadoSeccion = 'completo' | 'parcial' | 'pendiente'

export function BadgeEstado({ estado, detalle }: { estado: EstadoSeccion; detalle?: string }) {
  if (estado === 'completo') {
    return (
      <Badge className="text-[9px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
        <Check className="h-2.5 w-2.5 mr-0.5" />
        {detalle ?? 'Completo'}
      </Badge>
    )
  }
  if (estado === 'parcial') {
    return (
      <Badge className="text-[9px] bg-amber-500/10 text-amber-500 border-amber-500/20">
        {detalle ?? 'En progreso'}
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="text-[9px] text-muted-foreground">
      Pendiente
    </Badge>
  )
}

// === Badge de resultado de documento evaluativo ===
export function BadgeResultado({ resultado }: { resultado: string }) {
  if (resultado === 'APROBATORIO') {
    return (
      <Badge className="text-[9px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
        <Check className="h-2.5 w-2.5 mr-0.5" /> Aprobatorio
      </Badge>
    )
  }
  if (resultado === 'NEGATIVO') {
    return (
      <Badge className="text-[9px] bg-red-500/10 text-red-500 border-red-500/20">
        <Ban className="h-2.5 w-2.5 mr-0.5" /> Negativo
      </Badge>
    )
  }
  return null
}

// === Cargando sección ===
export function CargandoSeccion() {
  return (
    <div className="py-4 text-center">
      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
    </div>
  )
}

// === Envoltorio visual de cada paso dentro de una fase ===
export function SeccionTimeline({
  icon: Icon,
  color,
  label,
  descripcion,
  estado,
  detalle,
  legalRef,
  children,
}: {
  icon: LucideIcon
  color: string
  label: string
  descripcion: string
  estado: EstadoSeccion
  detalle?: string
  legalRef?: string
  children: ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="relative"
    >
      <Card className="glass border-border/50 overflow-hidden">
        <div className="flex items-start gap-3 p-4 pb-3">
          <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0', color)}>
            <Icon className="h-4.5 w-4.5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-medium text-sm mt-0.5">{label}</p>
              <BadgeEstado estado={estado} detalle={detalle} />
            </div>
            <p className="text-[10px] text-muted-foreground/70">{descripcion}</p>
            {legalRef && (
              <p className="text-[9px] text-muted-foreground/60 italic mt-0.5">{legalRef}</p>
            )}
          </div>
        </div>
        <div className="px-4 pb-4 border-t border-border/30 pt-4 bg-muted/5">
          {children}
        </div>
      </Card>
    </motion.div>
  )
}

// === Tarjeta de FASE del proceso inversionista ===
// Agrupa los pasos de una fase (1..5) con su estado global y el
// marco normativo cubano que la ampara.
export function FaseCard({
  numero,
  titulo,
  descripcion,
  legalRef,
  estado,
  detalle,
  children,
}: {
  numero: number
  titulo: string
  descripcion: string
  legalRef?: string
  estado: EstadoSeccion
  detalle?: string
  children: ReactNode
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: numero * 0.05 }}
      className="space-y-3"
      aria-labelledby={`fase-${numero}`}
    >
      <Card className="glass border-primary/30">
        <CardContent className="p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div
              className={cn(
                'h-10 w-10 rounded-xl border flex items-center justify-center flex-shrink-0 font-display text-base font-bold',
                estado === 'completo' && 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500',
                estado === 'parcial' && 'bg-amber-500/10 border-amber-500/30 text-amber-500',
                estado === 'pendiente' && 'bg-primary/10 border-primary/30 text-primary',
              )}
            >
              {numero}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 id={`fase-${numero}`} className="font-display font-bold text-sm sm:text-base truncate">
                  {titulo}
                </h3>
                <BadgeEstado estado={estado} detalle={detalle} />
              </div>
              <p className="text-[10px] text-muted-foreground/70 mt-0.5">{descripcion}</p>
              {legalRef && (
                <p className="text-[9px] text-muted-foreground/60 italic mt-0.5 flex items-center gap-1">
                  <ScrollText className="h-2.5 w-2.5" /> {legalRef}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
      {/* Pasos de la fase */}
      <div className="space-y-3 lg:pl-3 lg:border-l lg:border-border/40">{children}</div>
    </motion.section>
  )
}
