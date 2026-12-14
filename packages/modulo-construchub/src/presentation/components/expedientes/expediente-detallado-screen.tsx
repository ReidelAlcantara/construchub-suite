// ===================================================================
// COMPONENTE: ExpedienteDetalladoScreen — Pantalla de expediente
// detallado de un objeto de obra (v1.35.0).
// ===================================================================
// El EXPEDIENTE DIGITAL del objeto, reorganizado según el proceso
// inversionista cubano (Decreto 327/2014) en 5 FASES:
//
//   FASE 1 — SELECCIÓN DEL CONTRATISTA
//     · Solicitudes de Oferta a constructores (mín. 3, una ACEPTADA,
//       el resto NEGATIVAS, todas con documento anexo)
//     · Comunicaciones del inversionista (aceptación/negación)
//   FASE 2 — CONTRATACIÓN
//     · Contrato de Ejecución de Obra (PDF/foto)
//     · Dictámenes técnicos (negativos repetibles + aprobatorio)
//   FASE 3 — DESIGNACIÓN E INICIO
//     · Representantes designados (inversionista + constructor)
//     · Acta de inicio de los trabajos (vínculo fechaInicio del objeto)
//     · Libro de Obra (Res. 742/2000 MICONS)
//     · Cartas límites y áreas de ejecución (módulos vinculados)
//   FASE 4 — EJECUCIÓN
//     · Certificaciones de obra (módulo vinculado)
//     · Actas de revisión de certificaciones (aprobatorias/negativas)
//     · Actas de trabajos ocultos y de paralización
//     · Registro fotográfico y almacén vinculado
//   FASE 5 — TERMINACIÓN Y ENTREGA
//     · Acta de terminación de la obra (constructor)
//     · Acta de terminación y entrega al explotador (inversionista)
//
// El encabezado muestra el PORCENTAJE DE CONFORMACIÓN del expediente
// (checklist de requisitos obligatorios) y el botón del EXPEDIENTE
// IMPRESO (exportación PDF completa).
// ===================================================================

'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  FolderOpen, Loader2, ArrowLeft, FileText, ScrollText, HardHat,
  Camera, Warehouse, FileCheck2, Settings2, Building2, Calendar, Printer,
  Handshake, Gavel, UserCog, BookOpen, SearchCheck, Eye, Award, Building,
  Download, ExternalLink, History,
} from 'lucide-react'
import { Card, CardContent } from '../../../components/ui/card'
import { Button } from '../../../components/ui/button'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Textarea } from '../../../components/ui/textarea'
import { Badge } from '../../../components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '../../../components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../../../components/ui/select'
import {
  useExpedientePorObjeto,
  useExpedienteDetallado,
  useActualizarExpediente,
  type ExpedienteItem,
  type ExpedienteDetalladoData,
} from '../../viewmodels/expedientes.viewmodel'
import { ContratoEjecucionSeccion } from './expediente-secciones'
import { SolicitudesOfertaSeccion } from './solicitudes-oferta-seccion'
import { ActasDocumentosSeccion } from './actas-documentos-seccion'
import { RepresentantesSeccion } from './representantes-seccion'
import { LibroObraSeccion } from './libro-obra-seccion'
import {
  DocumentosSeccion,
  CartasLimitesSeccion,
  AreasSeccion,
  CertificacionesSeccion,
  FotosSeccion,
  AlmacenSeccion,
} from './secciones-vinculadas'
import { generarBlobExpediente, descargarBlobArchivo } from './exportar-expediente-pdf'
import { FaseCard, SeccionTimeline, CargandoSeccion, type EstadoSeccion } from './expediente-helpers'
import { calcularConformacionExpediente, etiquetaEstadoExpediente } from '../../../domain/expediente-obra'
import type { ConformacionExpediente, RequisitoEvaluado } from '../../../domain/expediente-obra'
import { GradientText } from '../ui-futurista'
import { toast } from 'sonner'
import { cn } from '../../../lib/utils'
import type { EstadoExpediente } from '../../../domain/types'
import { formatFechaUTC, formatTiempoRelativo, formatFechaHoraLocal } from '../../../lib/format'
import { rutaInterna } from '../../../rutas'

// ===================================================================
// COMPONENTE PRINCIPAL
// ===================================================================

interface ExpedienteDetalladoScreenProps {
  objetoId: string
  nombreObjeto: string
  nombreObra: string
  constructorContratado: string
  numeroContrato: string
  onVolver: () => void
}

export function ExpedienteDetalladoScreen({
  objetoId,
  nombreObjeto,
  nombreObra,
  constructorContratado,
  numeroContrato,
  onVolver,
}: ExpedienteDetalladoScreenProps) {
  // Expediente editable (get-or-create) y agregados detallados
  const { data: expediente, isLoading: cargandoExp } = useExpedientePorObjeto(objetoId)
  const { data: detallado, isLoading: cargandoDet } = useExpedienteDetallado(objetoId)

  const [dialogEstado, setDialogEstado] = useState(false)
  // v1.37.0: exportación del PDF asíncrona (carga de miniaturas)
  const [exportando, setExportando] = useState(false)
  // v1.38.0: PREVISUALIZACIÓN del PDF antes de descargarlo — el PDF
  // se genera como blob y se muestra embebido en un diálogo; la
  // descarga se confirma desde el propio diálogo (mismo blob).
  const [vistaPrevia, setVistaPrevia] = useState<{
    url: string
    blob: Blob
    nombre: string
  } | null>(null)

  // v1.40.0 — sello «Última edición»: al montar la pantalla detallada,
  // estampa al usuario que ABRE el expediente (fire-and-forget; la
  // ruta crea el expediente si aún no existe y refresca el sello).
  useEffect(() => {
    if (!objetoId) return
    fetch(rutaInterna(`/api/expedientes/objeto/${objetoId}/apertura`), { method: 'POST' }).catch(() => {})
  }, [objetoId])

  const documentos = expediente?.documentos ?? []
  const fin = detallado?.finanzas

  // === Conformación del expediente (checklist por fases) ===
  // v1.36.0: sin "Solicitud de Servicio" — es la misma Solicitud de
  // Oferta al constructor (Fase 1).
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
    certificaciones: detallado?.certificaciones.length ?? 0,
    actasRevisionCertificacion: documentos.filter(
      (d) => d.tipo === 'ACTA_REVISION_CERTIFICACION',
    ).length,
    actasTrabajosOcultos: documentos.filter((d) => d.tipo === 'ACTA_TRABAJOS_OCULTOS').length,
    actasParalizacion: documentos.filter((d) => d.tipo === 'ACTA_PARALIZACION').length,
    actaTerminacionObra: documentos.some((d) => d.tipo === 'ACTA_TERMINACION_OBRA'),
    actaEntregaExplotador: documentos.some((d) => d.tipo === 'ACTA_ENTREGA_EXPLOTADOR'),
  })

  /** Estado de un requisito del checklist (por clave). */
  const requisito = (clave: string): RequisitoEvaluado | undefined => {
    for (const fase of conformacion.fases) {
      const r = fase.requisitos.find((x) => x.clave === clave)
      if (r) return r
    }
    return undefined
  }
  const estadoReq = (clave: string): EstadoSeccion =>
    (requisito(clave)?.estado.toLowerCase() ?? 'pendiente') as EstadoSeccion
  const detalleReq = (clave: string): string | undefined => requisito(clave)?.detalle

  // v1.37.0/v1.38.0: el expediente impreso embebe las miniaturas de
  // los anexos (imágenes + primera página de los PDF transformables)
  // y se PREVISUALIZA en un diálogo antes de descargarse.
  const handleExportarPDF = async () => {
    if (!expediente || !detallado) {
      toast.error('El expediente aún se está cargando')
      return
    }
    if (exportando) return
    setExportando(true)
    try {
      const { blob, nombre } = await generarBlobExpediente({ detallado, expediente })
      // Libera la URL del blob anterior (si había una previsualización abierta)
      setVistaPrevia((prev) => {
        if (prev) URL.revokeObjectURL(prev.url)
        return { url: URL.createObjectURL(blob), blob, nombre }
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al generar el PDF')
    } finally {
      setExportando(false)
    }
  }

  // v1.38.0: cierra la previsualización liberando el blob URL
  const cerrarVistaPrevia = () => {
    setVistaPrevia((prev) => {
      if (prev) URL.revokeObjectURL(prev.url)
      return null
    })
  }

  // v1.38.0: descarga desde la previsualización (mismo blob, sin regenerar)
  const descargarVistaPrevia = () => {
    if (!vistaPrevia) return
    descargarBlobArchivo(vistaPrevia.blob, vistaPrevia.nombre)
    toast.success('Expediente impreso descargado')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-4 max-w-7xl mx-auto"
    >
      {/* === Header del expediente === */}
      <Card className="glass border-primary/30">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              size="sm"
              variant="ghost"
              onClick={onVolver}
              className="h-9 w-9 p-0 flex-shrink-0"
              aria-label="Volver a la selección de objetos"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <FolderOpen className="h-5.5 w-5.5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold truncate">
                Expediente: <GradientText>{nombreObjeto}</GradientText>
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {nombreObra} · {constructorContratado} · Contrato {numeroContrato}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={handleExportarPDF}
                disabled={!expediente || !detallado || exportando}
                title="Previsualizar el expediente impreso (PDF con miniaturas de anexos)"
              >
                {exportando ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    <span className="hidden sm:inline">Generando…</span>
                  </>
                ) : (
                  <>
                    <Printer className="h-3.5 w-3.5 mr-1.5" />
                    <span className="hidden sm:inline">Expediente impreso</span>
                  </>
                )}
              </Button>
              <button
                onClick={() => setDialogEstado(true)}
                aria-label="Gestionar estado del expediente"
              >
                <Badge
                  variant="outline"
                  className={cn(
                    'text-[10px] cursor-pointer hover:bg-muted/50 transition-colors',
                    expediente?.estado === 'ABIERTO' && 'bg-green-500/10 text-green-500 border-green-500/20',
                    expediente?.estado === 'EN_REVISION' && 'bg-amber-500/10 text-amber-500 border-amber-500/20',
                    expediente?.estado === 'CERRADO' && 'bg-red-500/10 text-red-500 border-red-500/20',
                  )}
                >
                  <Settings2 className="h-2.5 w-2.5 mr-1" />
                  {etiquetaEstadoExpediente(expediente?.estado ?? 'ABIERTO')}
                </Badge>
              </button>
            </div>
          </div>

          {/* Conformación + metadatos */}
          {expediente && (
            <div className="space-y-2 pl-12">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex-1 min-w-[180px] max-w-sm">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                    <span className="font-semibold uppercase tracking-wide">
                      Conformación del expediente
                    </span>
                    <span className="font-mono font-bold text-primary">
                      {conformacion.porcentaje}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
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
                  <p className="text-[9px] text-muted-foreground mt-0.5">
                    {conformacion.obligatoriosCompletos} de {conformacion.obligatoriosTotal} requisitos
                    obligatorios · Decreto 327/2014
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[10px] text-muted-foreground flex-wrap">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Apertura: {formatFechaUTC(expediente.fechaApertura)}
                  </span>
                  {detallado && (
                    <span className="flex items-center gap-1">
                      <Building2 className="h-3 w-3" />
                      Ejercicio {detallado.objeto.ejercicioAnio}
                    </span>
                  )}
                  {/* v1.40.0 — sello «Última edición» del expediente */}
                  {(() => {
                    const nombre = expediente.nombreUltimaEdicion
                    const fecha = expediente.ultimaEdicionEn
                    return (
                      <span
                        className="flex items-center gap-1"
                        title={
                          nombre
                            ? `Última edición: ${nombre} · ${formatFechaHoraLocal(fecha)}`
                            : 'Aún sin ediciones registradas'
                        }
                      >
                        <History className="h-3 w-3 text-primary/70" />
                        Última edición:{' '}
                        <strong className="text-foreground">{nombre ?? '—'}</strong>
                        {fecha && <span>· {formatTiempoRelativo(fecha)}</span>}
                      </span>
                    )
                  })()}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {(cargandoExp || cargandoDet) && !expediente ? (
        <Card className="glass">
          <CardContent className="py-10 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
            <p className="text-sm text-muted-foreground mt-2">Cargando expediente detallado...</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* === KPIs financieros (del ejercicio activo) === */}
          {fin && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KPIFinanciero
                titulo="Total contratado"
                valor={formatoMoneda(fin.valorTotalContratado)}
                detalle={fin.suplementos > 0 ? `Incluye ${formatoMoneda(fin.suplementos)} en suplementos` : undefined}
              />
              <KPIFinanciero
                titulo="Total certificado"
                valor={formatoMoneda(fin.totalCertificado)}
                detalle={`${fin.cantidadCertificaciones} certificación(es)`}
              />
              <KPIFinanciero
                titulo="Pendiente por facturar"
                valor={formatoMoneda(fin.pendientePorFacturar)}
                detalle={fin.pendientePorFacturar < 0 ? 'Objeto sobregirado' : 'Dentro de presupuesto'}
                alerta={fin.pendientePorFacturar < 0}
              />
              <KPIFinanciero
                titulo="Pagado / Pendiente de pago"
                valor={formatoMoneda(fin.totalPagado)}
                detalle={`${formatoMoneda(fin.totalPendientePago)} por cobrar`}
              />
            </div>
          )}

          {/* ================================================
              FASES DEL EXPEDIENTE (proceso inversionista)
              ================================================ */}
          <div className="space-y-6">

            {/* ---------- FASE 1: SELECCIÓN DEL CONTRATISTA ---------- */}
            <FaseCard
              numero={1}
              titulo="Selección del Contratista"
              descripcion="Solicitud de Oferta a mínimo 3 constructores; una ACEPTADA, las demás NEGATIVAS. A partir de la oferta aceptada comienza la conformación del expediente."
              legalRef="Decreto 327/2014 — Reglamento del Proceso Inversionista"
              estado={estadoFase(conformacion, 'SELECCION_CONTRATISTA')}
              detalle={detalleFase(conformacion, 'SELECCION_CONTRATISTA')}
            >
              <SeccionTimeline
                icon={Building}
                color="text-cyan-500 bg-cyan-500/10 border-cyan-500/30"
                label="Solicitudes de Oferta a Constructores"
                descripcion="Cada constructor presenta su oferta (se anexa como imagen o PDF); el inversionista selecciona una. La antigua 'Solicitud de Servicio' es este mismo documento."
                estado={estadoReq('SOLICITUDES_OFERTA')}
                detalle={detalleReq('SOLICITUDES_OFERTA')}
              >
                {expediente ? (
                  <SolicitudesOfertaSeccion
                    expedienteId={expediente.id}
                    ofertas={expediente.solicitudesOferta}
                    constructorObjeto={constructorContratado}
                    nombreObjeto={nombreObjeto}
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>

              <SeccionTimeline
                icon={FileCheck2}
                color="text-teal-500 bg-teal-500/10 border-teal-500/30"
                label="Comunicaciones del Inversionista"
                descripcion="Documentos de aceptación y negación por parte del inversionista a los constructores sobre las ofertas presentadas."
                estado={estadoReq('COMUNICACIONES_OFERTA')}
                detalle={detalleReq('COMUNICACIONES_OFERTA')}
              >
                {expediente ? (
                  <ActasDocumentosSeccion
                    expedienteId={expediente.id}
                    documentos={documentos}
                    tipos={['COMUNICACION_ACEPTACION_OFERTA', 'COMUNICACION_NEGACION_OFERTA']}
                    etiquetaAnadir="Añadir comunicación"
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>
            </FaseCard>

            {/* ---------- FASE 2: CONTRATACIÓN ---------- */}
            <FaseCard
              numero={2}
              titulo="Contratación"
              descripcion="Contrato de ejecución de obra (PDF o foto) y dictámenes técnicos de la oferta de contrato."
              legalRef="Decreto 327/2014 · Res. 240/2023 MICONS"
              estado={estadoFase(conformacion, 'CONTRATACION')}
              detalle={detalleFase(conformacion, 'CONTRATACION')}
            >
              <SeccionTimeline
                icon={FileText}
                color="text-violet-500 bg-violet-500/10 border-violet-500/30"
                label="Contrato de Ejecución de Obra"
                descripcion="Contrato anexado (PDF o foto). Su valor, plazo y fechas son los MISMOS registrados en el objeto de obra — vinculados, sin duplicar."
                estado={estadoReq('CONTRATO_EJECUCION')}
                detalle={detalleReq('CONTRATO_EJECUCION')}
              >
                {expediente ? (
                  <ContratoEjecucionSeccion
                    expediente={expediente}
                    valores={
                      detallado
                        ? {
                            constructorContratado,
                            numeroContrato,
                            constructorNit: detallado.objeto.constructorNit,
                            valorContratoInicial: detallado.finanzas.valorContratoInicial,
                            suplementos: detallado.finanzas.suplementos,
                            valorTotalContratado: detallado.finanzas.valorTotalContratado,
                            fechaInicio: detallado.objeto.fechaInicio,
                            fechaFin: detallado.objeto.fechaFin,
                          }
                        : undefined
                    }
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>

              <SeccionTimeline
                icon={Gavel}
                color="text-fuchsia-500 bg-fuchsia-500/10 border-fuchsia-500/30"
                label="Dictámenes Técnicos de la Oferta de Contrato"
                descripcion="Negativos (varios, hasta solventar los problemas detectados) y el aprobatorio que cierra el ciclo."
                estado={estadoReq('DICTAMENES_TECNICOS')}
                detalle={detalleReq('DICTAMENES_TECNICOS')}
              >
                {expediente ? (
                  <ActasDocumentosSeccion
                    expedienteId={expediente.id}
                    documentos={documentos}
                    tipos={['DICTAMEN_TECNICO']}
                    etiquetaAnadir="Añadir dictamen"
                    requiereResultado
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>
            </FaseCard>

            {/* ---------- FASE 3: DESIGNACIÓN E INICIO ---------- */}
            <FaseCard
              numero={3}
              titulo="Designación e Inicio"
              descripcion="Representantes designados, acta de inicio de los trabajos y Libro de Obra para las anotaciones de la ejecución."
              legalRef="Res. 742/2000 MICONS — Reglamento del Libro de Obra"
              estado={estadoFase(conformacion, 'DESIGNACION_INICIO')}
              detalle={detalleFase(conformacion, 'DESIGNACION_INICIO')}
            >
              <SeccionTimeline
                icon={UserCog}
                color="text-sky-500 bg-sky-500/10 border-sky-500/30"
                label="Representantes Designados"
                descripcion="Un documento por el inversionista y otro por el constructor, para la atención y control del objeto."
                estado={estadoReq('REPRESENTANTES')}
                detalle={detalleReq('REPRESENTANTES')}
              >
                {expediente ? (
                  <RepresentantesSeccion
                    expedienteId={expediente.id}
                    representantes={expediente.representantesDesignados}
                    entidadInversionista={detallado?.objeto.entidadInversionistaNombre}
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>

              <SeccionTimeline
                icon={FileCheck2}
                color="text-emerald-500 bg-emerald-500/10 border-emerald-500/30"
                label="Acta de Inicio de los Trabajos"
                descripcion={
                  detallado?.objeto.fechaInicio
                    ? `Vinculada al cronograma del objeto: inicio ${formatFechaUTC(detallado.objeto.fechaInicio)}.`
                    : 'Sin fecha de inicio registrada en el cronograma del objeto.'
                }
                estado={estadoReq('ACTA_INICIO')}
                detalle={detalleReq('ACTA_INICIO')}
              >
                {expediente ? (
                  <ActasDocumentosSeccion
                    expedienteId={expediente.id}
                    documentos={documentos}
                    tipos={['ACTA_INICIO']}
                    etiquetaAnadir="Añadir acta de inicio"
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>

              <SeccionTimeline
                icon={BookOpen}
                color="text-amber-500 bg-amber-500/10 border-amber-500/30"
                label="Libro de Obra — Registro de Anotaciones"
                descripcion="Modelo de libro de obra para realizar anotaciones, con folio consecutivo."
                legalRef="Res. 742/2000 MICONS (GOC-2000-850-O61)"
                estado={estadoReq('LIBRO_OBRA')}
                detalle={detalleReq('LIBRO_OBRA')}
              >
                {expediente ? (
                  <LibroObraSeccion
                    expedienteId={expediente.id}
                    anotaciones={expediente.anotacionesLibroObra}
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>

              <SeccionTimeline
                icon={ScrollText}
                color="text-yellow-500 bg-yellow-500/10 border-yellow-500/30"
                label="Cartas Límites por Especialidad"
                descripcion="Documentos técnico-normativos (NC 1134:2012) con el valor límite por especialidad."
                estado={detallado && detallado.cartasLimites.length > 0 ? 'parcial' : 'pendiente'}
                detalle={
                  detallado && detallado.cartasLimites.length > 0
                    ? `${detallado.cartasLimites.length} carta(s)`
                    : undefined
                }
              >
                <CartasLimitesSeccion
                  objetoId={objetoId}
                  nombreObjeto={nombreObjeto}
                  nombreObra={nombreObra}
                  detallado={detallado}
                />
              </SeccionTimeline>

              <SeccionTimeline
                icon={HardHat}
                color="text-cyan-500 bg-cyan-500/10 border-cyan-500/30"
                label="Áreas de Ejecución"
                descripcion="Estructura de áreas y cantidades ejecutadas por tipo de trabajo."
                estado={detallado && detallado.areasEjecucion.cantidadAreas > 0 ? 'parcial' : 'pendiente'}
                detalle={
                  detallado && detallado.areasEjecucion.cantidadAreas > 0
                    ? `${detallado.areasEjecucion.cantidadAreas} área(s)`
                    : undefined
                }
              >
                <AreasSeccion detallado={detallado} />
              </SeccionTimeline>
            </FaseCard>

            {/* ---------- FASE 4: EJECUCIÓN ---------- */}
            <FaseCard
              numero={4}
              titulo="Ejecución"
              descripcion="Certificaciones, actas de revisión, trabajos ocultos, paralizaciones, registro fotográfico y almacén."
              legalRef="Decreto 327/2014 · Res. 742/2000 MICONS"
              estado={estadoFase(conformacion, 'EJECUCION')}
              detalle={detalleFase(conformacion, 'EJECUCION')}
            >
              <SeccionTimeline
                icon={FileText}
                color="text-indigo-500 bg-indigo-500/10 border-indigo-500/30"
                label="Certificaciones de Obra"
                descripcion="Certificaciones de obra registradas para este objeto (módulo Certificaciones)."
                estado={estadoReq('CERTIFICACIONES')}
                detalle={detalleReq('CERTIFICACIONES')}
              >
                <CertificacionesSeccion detallado={detallado} />
              </SeccionTimeline>

              <SeccionTimeline
                icon={SearchCheck}
                color="text-blue-500 bg-blue-500/10 border-blue-500/30"
                label="Actas de Revisión de Certificaciones"
                descripcion="Aprobatorias o negativas como proceda, vinculadas a cada certificación revisada."
                estado={estadoReq('ACTAS_REVISION_CERTIFICACION')}
                detalle={detalleReq('ACTAS_REVISION_CERTIFICACION')}
              >
                {expediente ? (
                  <ActasDocumentosSeccion
                    expedienteId={expediente.id}
                    documentos={documentos}
                    tipos={['ACTA_REVISION_CERTIFICACION']}
                    etiquetaAnadir="Añadir acta de revisión"
                    requiereResultado
                    permiteRefCertificacion
                    certificaciones={(detallado?.certificaciones ?? []).map((c) => ({
                      id: c.id,
                      mes: c.mes,
                      numeroFactura: c.numeroFactura,
                      totalFactura: c.totalFactura,
                    }))}
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>

              <SeccionTimeline
                icon={Eye}
                color="text-orange-500 bg-orange-500/10 border-orange-500/30"
                label="Actas de Trabajos Ocultos y Paralización"
                descripcion="Trabajos ocultos (según se ejecuten) y paralizaciones de la obra — relacionadas con los paros técnicos del cronograma."
                estado={
                  (detallado?.objeto.terminada ?? false) ||
                  documentos.some((d) => d.tipo === 'ACTA_TRABAJOS_OCULTOS' || d.tipo === 'ACTA_PARALIZACION')
                    ? 'parcial'
                    : 'pendiente'
                }
                detalle={
                  documentos.filter(
                    (d) => d.tipo === 'ACTA_TRABAJOS_OCULTOS' || d.tipo === 'ACTA_PARALIZACION',
                  ).length > 0
                    ? `${documentos.filter((d) => d.tipo === 'ACTA_TRABAJOS_OCULTOS').length} ocultos · ${documentos.filter((d) => d.tipo === 'ACTA_PARALIZACION').length} paralización`
                    : undefined
                }
              >
                {expediente ? (
                  <ActasDocumentosSeccion
                    expedienteId={expediente.id}
                    documentos={documentos}
                    tipos={['ACTA_TRABAJOS_OCULTOS', 'ACTA_PARALIZACION']}
                    etiquetaAnadir="Añadir acta"
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>

              <SeccionTimeline
                icon={Camera}
                color="text-pink-500 bg-pink-500/10 border-pink-500/30"
                label="Registro Fotográfico"
                descripcion="Fotos del avance de la obra asociadas al objeto."
                estado={detallado && detallado.fotos.length > 0 ? 'parcial' : 'pendiente'}
                detalle={
                  detallado && detallado.fotos.length > 0
                    ? `${detallado.fotos.length} foto(s)`
                    : undefined
                }
              >
                <FotosSeccion detallado={detallado} />
              </SeccionTimeline>

              <SeccionTimeline
                icon={Warehouse}
                color="text-orange-500 bg-orange-500/10 border-orange-500/30"
                label="Almacén Vinculado"
                descripcion="Vales de salida y facturas comerciales asociados al objeto."
                estado={
                  detallado && (detallado.vales.length > 0 || detallado.facturasComerciales.length > 0)
                    ? 'parcial'
                    : 'pendiente'
                }
                detalle={
                  detallado && (detallado.vales.length > 0 || detallado.facturasComerciales.length > 0)
                    ? `${detallado.vales.length} vale(s) · ${detallado.facturasComerciales.length} factura(s)`
                    : undefined
                }
              >
                <AlmacenSeccion detallado={detallado} />
              </SeccionTimeline>
            </FaseCard>

            {/* ---------- FASE 5: TERMINACIÓN Y ENTREGA ---------- */}
            <FaseCard
              numero={5}
              titulo="Terminación y Entrega"
              descripcion="Acta de terminación del constructor y acta de terminación y entrega del inversionista al explotador."
              legalRef="Decreto 327/2014 — Reglamento del Proceso Inversionista"
              estado={estadoFase(conformacion, 'TERMINACION_ENTREGA')}
              detalle={detalleFase(conformacion, 'TERMINACION_ENTREGA')}
            >
              <SeccionTimeline
                icon={Award}
                color="text-emerald-500 bg-emerald-500/10 border-emerald-500/30"
                label="Acta de Terminación de la Obra (Constructor)"
                descripcion={
                  detallado?.objeto.terminada
                    ? `Objeto marcado como terminado${detallado.objeto.fechaFinReal ? ` el ${formatFechaUTC(detallado.objeto.fechaFinReal)}` : ''} — márquelo desde el detalle del objeto.`
                    : 'Emitida por el constructor al concluir la obra. El objeto aún no está marcado como terminado.'
                }
                estado={estadoReq('ACTA_TERMINACION_OBRA')}
                detalle={detalleReq('ACTA_TERMINACION_OBRA')}
              >
                {expediente ? (
                  <ActasDocumentosSeccion
                    expedienteId={expediente.id}
                    documentos={documentos}
                    tipos={['ACTA_TERMINACION_OBRA']}
                    etiquetaAnadir="Añadir acta de terminación"
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>

              <SeccionTimeline
                icon={Handshake}
                color="text-rose-500 bg-rose-500/10 border-rose-500/30"
                label="Acta de Terminación y Entrega (Inversionista → Explotador)"
                descripcion={`Emitida por el inversionista hacia el explotador: ${detallado?.objeto.obra.cadenaHotelera ?? 'cadena hotelera'}.`}
                estado={estadoReq('ACTA_ENTREGA_EXPLOTADOR')}
                detalle={detalleReq('ACTA_ENTREGA_EXPLOTADOR')}
              >
                {expediente ? (
                  <ActasDocumentosSeccion
                    expedienteId={expediente.id}
                    documentos={documentos}
                    tipos={['ACTA_ENTREGA_EXPLOTADOR']}
                    etiquetaAnadir="Añadir acta de entrega"
                  />
                ) : (
                  <CargandoSeccion />
                )}
              </SeccionTimeline>
            </FaseCard>

            {/* ---------- DOCUMENTACIÓN COMPLEMENTARIA ---------- */}
            <FaseCard
              numero={6}
              titulo="Documentación Complementaria"
              descripcion="Planos, licencias, especificaciones técnicas, cronogramas históricos y otros documentos de apoyo del expediente."
              estado={documentos.some(
                (d) => d.tipo === 'PLANO' || d.tipo === 'LICENCIA' || d.tipo === 'OTRO',
              ) ? 'parcial' : 'pendiente'}
              detalle={`${documentos.length} documento(s) en total`}
            >
              <SeccionTimeline
                icon={FileCheck2}
                color="text-muted-foreground bg-muted/20 border-border"
                label="Documentos del Expediente"
                descripcion="Documentos complementarios del objeto de obra (no evaluativos)."
                estado={
                  documentos.length === 0
                    ? 'pendiente'
                    : 'parcial'
                }
                detalle={documentos.length > 0 ? `${documentos.length} documento(s)` : undefined}
              >
                <DocumentosSeccion expediente={expediente} />
              </SeccionTimeline>
            </FaseCard>
          </div>
        </>
      )}

      {/* === Diálogo: gestionar estado del expediente === */}
      {expediente && (
        <DialogEstadoExpediente
          expediente={expediente}
          open={dialogEstado}
          onOpenChange={setDialogEstado}
        />
      )}

      {/* === v1.38.0: Diálogo de PREVISUALIZACIÓN del expediente impreso === */}
      <Dialog
        open={!!vistaPrevia}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarVistaPrevia()
        }}
      >
        <DialogContent className="max-w-4xl w-[95vw] max-h-[92vh] flex flex-col p-0 gap-0">
          <DialogHeader className="p-4 pb-3 border-b border-border/60">
            <DialogTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-primary" />
              <span className="truncate">{vistaPrevia?.nombre}</span>
            </DialogTitle>
            <DialogDescription className="text-[11px] flex items-center gap-2 flex-wrap">
              <span>
                Previsualización del expediente impreso ·{' '}
                {vistaPrevia ? `${(vistaPrevia.blob.size / (1024 * 1024)).toFixed(2)} MB` : ''}
              </span>
              <span className="text-muted-foreground/70">(descargue o cierre sin guardar)</span>
            </DialogDescription>
          </DialogHeader>

          {/* PDF embebido (visor nativo del navegador/webview) */}
          <div className="flex-1 min-h-0 bg-muted/40">
            {vistaPrevia && (
              <iframe
                src={vistaPrevia.url}
                title="Previsualización del expediente"
                className="w-full h-[62vh] border-0"
              />
            )}
          </div>

          <DialogFooter className="p-3 border-t border-border/60 flex-row items-center justify-between gap-2 flex-wrap">
            <p className="text-[10px] text-muted-foreground flex items-center gap-1 mr-auto">
              <Eye className="h-3 w-3" />
              Si el visor no carga, use «Descargar» o ábralo en una pestaña nueva.
            </p>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={cerrarVistaPrevia}>
                Cerrar
              </Button>
              {vistaPrevia && (
                <a
                  href={vistaPrevia.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center h-8 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground px-3 text-xs font-medium"
                >
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Abrir
                </a>
              )}
              <Button size="sm" onClick={descargarVistaPrevia}>
                <Download className="h-3.5 w-3.5 mr-1.5" /> Descargar
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}

// ===================================================================
// Helpers de fase
// ===================================================================

function estadoFase(conf: ConformacionExpediente, clave: string): EstadoSeccion {
  const fase = conf.fases.find((f) => f.clave === clave)
  return (fase?.estado.toLowerCase() ?? 'pendiente') as EstadoSeccion
}

function detalleFase(conf: ConformacionExpediente, clave: string): string | undefined {
  const fase = conf.fases.find((f) => f.clave === clave)
  if (!fase) return undefined
  if (fase.pendientesObligatorios > 0) {
    return `${fase.pendientesObligatorios} pendiente(s)`
  }
  return 'Completa'
}

// ===================================================================
// Subcomponentes de apoyo
// ===================================================================

function formatoMoneda(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

function KPIFinanciero({
  titulo,
  valor,
  detalle,
  alerta,
}: {
  titulo: string
  valor: string
  detalle?: string
  alerta?: boolean
}) {
  return (
    <Card className={cn('glass border-border/50', alerta && 'border-red-500/40 bg-red-500/5')}>
      <CardContent className="p-4">
        <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
          {titulo}
        </p>
        <p className={cn('text-sm sm:text-base font-mono font-bold mt-1', alerta && 'text-red-500')}>
          {valor}
        </p>
        {detalle && (
          <p className={cn('text-[10px] text-muted-foreground mt-0.5', alerta && 'text-red-500/80')}>
            {detalle}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

// ===================================================================
// Diálogo: gestionar estado del expediente
// ===================================================================

const ESTADOS_EXPEDIENTE: { value: EstadoExpediente; label: string; descripcion: string }[] = [
  { value: 'ABIERTO', label: 'Abierto', descripcion: 'En ejecución, admite nuevos documentos' },
  { value: 'EN_REVISION', label: 'En revisión', descripcion: 'En proceso de verificación documental' },
  { value: 'CERRADO', label: 'Cerrado', descripcion: 'Expediente finalizado y archivado' },
]

function DialogEstadoExpediente({
  expediente,
  open,
  onOpenChange,
}: {
  expediente: ExpedienteItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const actualizar = useActualizarExpediente()
  const [estado, setEstado] = useState<EstadoExpediente>(
    (expediente.estado as EstadoExpediente) ?? 'ABIERTO',
  )
  const [observaciones, setObservaciones] = useState(expediente.observaciones ?? '')

  const handleGuardar = async () => {
    try {
      await actualizar.mutateAsync({
        objetoObraId: expediente.objetoObraId,
        estado,
        observaciones: observaciones || undefined,
      })
      toast.success(`Estado del expediente actualizado a "${estado}"`)
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al actualizar estado')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Estado del expediente</DialogTitle>
          <DialogDescription>
            Defina el estado documental del expediente y añada observaciones si lo requiere.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="exp-estado">Estado</Label>
            <Select value={estado} onValueChange={(v) => setEstado(v as EstadoExpediente)}>
              <SelectTrigger id="exp-estado" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ESTADOS_EXPEDIENTE.map((e) => (
                  <SelectItem key={e.value} value={e.value}>
                    <div className="flex flex-col">
                      <span>{e.label}</span>
                      <span className="text-[10px] text-muted-foreground">{e.descripcion}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="exp-observaciones">Observaciones</Label>
            <Textarea
              id="exp-observaciones"
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Observaciones generales del expediente (opcional)"
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleGuardar} disabled={actualizar.isPending}>
            {actualizar.isPending ? (
              <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Guardando...</>
            ) : (
              'Guardar estado'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
