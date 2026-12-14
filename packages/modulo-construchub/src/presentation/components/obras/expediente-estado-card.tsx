// ===================================================================
// COMPONENTE: ExpedienteEstadoCard (v1.35.0)
// ===================================================================
// Tarjeta de resumen del EXPEDIENTE DIGITAL del objeto de obra,
// embebida en el detalle del objeto (módulo Obras). Muestra el estado
// de conformación por fases del proceso inversionista y enlaza
// visualmente con el módulo Expedientes, donde se gestiona toda la
// documentación (solicitudes de oferta, contrato, dictámenes,
// representantes, libro de obra, actas y anexos).
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import { FolderOpen, ChevronRight, Check, Minus } from 'lucide-react'
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from '../../../components/ui/card'
import { Badge } from '../../../components/ui/badge'
import { useExpedientePorObjeto } from '../../viewmodels/expedientes.viewmodel'
import {
  calcularConformacionExpediente,
  etiquetaEstadoExpediente,
  FASES_EXPEDIENTE,
} from '../../../domain/expediente-obra'
import { cn } from '../../../lib/utils'

export function ExpedienteEstadoCard({ objetoId }: { objetoId: string }) {
  const { data: expediente, isLoading } = useExpedientePorObjeto(objetoId)

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6 text-center">
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
          <p className="text-xs text-muted-foreground mt-2">Cargando expediente...</p>
        </CardContent>
      </Card>
    )
  }

  const documentos = expediente?.documentos ?? []
  // v1.36.0: sin "Solicitud de Servicio" (es la Solicitud de Oferta, F1)
  const conformacion = calcularConformacionExpediente({
    ofertas: (expediente?.solicitudesOferta ?? []).map((o) => ({
      id: o.id,
      estado: o.estado,
    })),
    comunicaciones: {
      aceptacion: documentos.some((d) => d.tipo === 'COMUNICACION_ACEPTACION_OFERTA'),
      negaciones: documentos.filter((d) => d.tipo === 'COMUNICACION_NEGACION_OFERTA').length,
    },
    contratoFirmado: !!expediente?.conFechaFirma,
    dictamenes: documentos
      .filter((d) => d.tipo === 'DICTAMEN_TECNICO')
      .map((d) => ({ resultado: d.resultado })),
    representantes: {
      inversionista: (expediente?.representantesDesignados ?? []).some(
        (r) => r.rol === 'INVERSIONISTA',
      ),
      constructor: (expediente?.representantesDesignados ?? []).some(
        (r) => r.rol === 'CONSTRUCTOR',
      ),
    },
    actaInicioRegistrada: documentos.some((d) => d.tipo === 'ACTA_INICIO'),
    anotacionesLibroObra: expediente?.anotacionesLibroObra.length ?? 0,
    certificaciones: 0, // el conteo vivo vive en el módulo Expedientes
    actasRevisionCertificacion: documentos.filter(
      (d) => d.tipo === 'ACTA_REVISION_CERTIFICACION',
    ).length,
    actasTrabajosOcultos: documentos.filter((d) => d.tipo === 'ACTA_TRABAJOS_OCULTOS').length,
    actasParalizacion: documentos.filter((d) => d.tipo === 'ACTA_PARALIZACION').length,
    actaTerminacionObra: documentos.some((d) => d.tipo === 'ACTA_TERMINACION_OBRA'),
    actaEntregaExplotador: documentos.some((d) => d.tipo === 'ACTA_ENTREGA_EXPLOTADOR'),
  })

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-primary" />
            Expediente de Obra
          </CardTitle>
          <CardDescription>
            Documentación del proceso inversionista — se gestiona en el módulo Expedientes
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Barra de conformación */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground font-semibold uppercase tracking-wide">
                Conformación
              </span>
              <span className="font-mono font-bold text-primary">
                {conformacion.porcentaje}% · {etiquetaEstadoExpediente(expediente?.estado ?? 'ABIERTO')}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-muted overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${conformacion.porcentaje}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className={cn(
                  'h-full rounded-full',
                  conformacion.porcentaje === 100
                    ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                    : 'bg-gradient-to-r from-primary to-accent',
                )}
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              {conformacion.obligatoriosCompletos} de {conformacion.obligatoriosTotal} requisitos
              obligatorios (Decreto 327/2014) · {documentos.length} documento(s) anexo(s)
            </p>
          </div>

          {/* Fases con su estado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {FASES_EXPEDIENTE.map((fase) => {
              const evaluada = conformacion.fases.find((f) => f.clave === fase.clave)
              const estado = evaluada?.estado ?? 'PENDIENTE'
              return (
                <div
                  key={fase.clave}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-card/60 px-3 py-1.5"
                >
                  <span className="text-[11px] font-medium truncate">
                    {fase.numero}. {fase.tituloCorto}
                  </span>
                  {estado === 'COMPLETO' ? (
                    <Badge className="text-[9px] bg-emerald-500/10 text-emerald-500 border-emerald-500/20 shrink-0">
                      <Check className="h-2.5 w-2.5 mr-0.5" /> Completa
                    </Badge>
                  ) : estado === 'PARCIAL' ? (
                    <Badge className="text-[9px] bg-amber-500/10 text-amber-500 border-amber-500/20 shrink-0">
                      {evaluada?.pendientesObligatorios ?? 0} pendiente(s)
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[9px] text-muted-foreground shrink-0">
                      <Minus className="h-2.5 w-2.5 mr-0.5" /> Pendiente
                    </Badge>
                  )}
                </div>
              )
            })}
          </div>

          <p className="text-[10px] text-muted-foreground flex items-center gap-1">
            <ChevronRight className="h-3 w-3" />
            Complete la documentación en el módulo <strong>Expedientes de Obra</strong>:
            solicitudes de oferta, contrato, dictámenes técnicos, representantes, libro de obra
            y actas.
          </p>
        </CardContent>
      </Card>
    </motion.div>
  )
}
