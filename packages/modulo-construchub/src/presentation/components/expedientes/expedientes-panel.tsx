// ===================================================================
// COMPONENTE: ExpedientesPanel — Módulo Expedientes de Obra
// ===================================================================
// Cada obra tiene su propia pantalla de expediente detallado:
//   1. Selección de obra
//   2. Tarjetas de objetos de obra con el PROGRESO de su expediente
//      (solicitud, contrato y documentos creados hasta el momento)
//   3. Pantalla de expediente detallado del objeto seleccionado
//      (ExpedienteDetalladoScreen), que se va construyendo a medida
//      que se van creando los elementos.
//
// Las secciones editables (Solicitud y Contrato) viven en
// expediente-secciones.tsx y se reutilizan desde la pantalla
// detallada.
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  FolderOpen, Search, Loader2, HardHat, Check, Minus, FileText, ClipboardList, History,
} from 'lucide-react'
import { calcularConformacionExpediente, FASES_EXPEDIENTE } from '../../../domain/expediente-obra'
import { Card, CardContent } from '../../../components/ui/card'
import { Input } from '../../../components/ui/input'
import { Badge } from '../../../components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '../../../components/ui/select'
import { useObras } from '../../viewmodels/obras.viewmodel'
import { useObjetosObra } from '../../viewmodels/objetos.viewmodel'
import { useExpedientes } from '../../viewmodels/expedientes.viewmodel'
import { ExpedienteDetalladoScreen } from './expediente-detallado-screen'
import { GradientText } from '../ui-futurista'
import { cn } from '../../../lib/utils'
import { formatTiempoRelativo, formatFechaHoraLocal } from '../../../lib/format'
import { rutaInterna } from '../../../rutas'

// === Helper de formato monetario ===
function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

// === Mini badge de progreso para las tarjetas de objeto ===
function MiniProgreso({ activo, label }: { activo: boolean; label: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'text-[9px] gap-1',
        activo
          ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
          : 'text-muted-foreground/70 border-border/60',
      )}
    >
      {activo ? <Check className="h-2.5 w-2.5" /> : <Minus className="h-2.5 w-2.5" />}
      {label}
    </Badge>
  )
}

export function ExpedientesPanel() {
  const { data: obras = [], isLoading: cargandoObras } = useObras()
  const [obraId, setObraId] = useState<string>('')
  const { data: objetos = [], isLoading: cargandoObjetos } = useObjetosObra(obraId || null)
  const [objetoId, setObjetoId] = useState<string>('')
  const [busqueda, setBusqueda] = useState('')

  // Expedientes del ejercicio: para mostrar el progreso en cada tarjeta
  const { data: expedientes = [] } = useExpedientes()
  const mapaExpedientes = new Map(expedientes.map((e) => [e.objetoObraId, e]))

  const objetoSeleccionado = objetos.find((o) => o.id === objetoId)
  const obraSeleccionada = obras.find((o) => o.id === obraId)

  const objetosFiltrados = objetos.filter((o) => {
    if (!busqueda.trim()) return true
    const q = busqueda.toLowerCase()
    return (
      o.nombre.toLowerCase().includes(q) ||
      o.constructorContratado.toLowerCase().includes(q) ||
      o.numeroContrato.toLowerCase().includes(q)
    )
  })

  // === Pantalla detallada del expediente del objeto seleccionado ===
  if (objetoId && objetoSeleccionado && obraSeleccionada) {
    return (
      <ExpedienteDetalladoScreen
        objetoId={objetoId}
        nombreObjeto={objetoSeleccionado.nombre}
        nombreObra={obraSeleccionada.nombre}
        constructorContratado={objetoSeleccionado.constructorContratado}
        numeroContrato={objetoSeleccionado.numeroContrato}
        onVolver={() => setObjetoId('')}
      />
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* === Header === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
          <FolderOpen className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Expedientes de <GradientText>Obra</GradientText>
          </h1>
          <p className="text-sm text-muted-foreground">
            Documentación y registro cronológico de cada obra
          </p>
        </div>
      </motion.div>

      {/* === Selector de obra === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <Card className="glass border-border/50">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <FolderOpen className="h-3.5 w-3.5" />
              Seleccione la obra para ver sus expedientes
            </div>

            {cargandoObras ? (
              <div className="flex items-center gap-2 py-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground">Cargando obras...</span>
              </div>
            ) : obras.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">
                No hay obras registradas en el ejercicio activo.
              </p>
            ) : (
              <Select value={obraId} onValueChange={(v) => { setObraId(v); setObjetoId('') }}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Seleccionar obra..." />
                </SelectTrigger>
                <SelectContent>
                  {obras.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      <div className="flex flex-col min-w-0 max-w-full">
                        <span className="truncate">{o.nombre}</span>
                        <span className="text-[10px] text-muted-foreground truncate">
                          {o.instalacionHotelera} · {o.totalObjetosEnEjercicio} objeto(s)
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* === Objetos de la obra con progreso de expediente === */}
            {obraId && (
              <div className="space-y-2 pt-2 border-t border-border/40">
                <label className="text-xs font-medium text-muted-foreground">
                  Objetos de obra — el progreso se construye a medida que se crean los expedientes
                </label>
                {cargandoObjetos ? (
                  <div className="flex items-center gap-2 py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Cargando objetos...</span>
                  </div>
                ) : objetos.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-2">
                    No hay objetos en esta obra para el ejercicio activo.
                  </p>
                ) : (
                  <>
                    {objetos.length > 3 && (
                      <div className="relative mb-2">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          value={busqueda}
                          onChange={(e) => setBusqueda(e.target.value)}
                          placeholder="Buscar por nombre, constructor o contrato..."
                          className="pl-9"
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
                      {objetosFiltrados.map((o) => {
                        const exp = mapaExpedientes.get(o.id)
                        return (
                          <button
                            key={o.id}
                            onClick={() => {
                              // v1.40.0 — estampa la apertura del expediente
                              // (fire-and-forget) al entrar a su pantalla.
                              fetch(rutaInterna(`/api/expedientes/objeto/${o.id}/apertura`), { method: 'POST' }).catch(() => {})
                              setObjetoId(o.id)
                            }}
                            className="text-left rounded-lg border border-border/50 hover:border-primary/40 hover:bg-primary/5 transition-colors p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="font-medium text-sm truncate">{o.nombre}</p>
                                <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                                  {o.constructorContratado} · {o.numeroContrato}
                                </p>
                                {o.valorContratoInicial !== null && (
                                  <p className="text-[10px] text-muted-foreground/70 font-mono mt-0.5">
                                    {formatCUP(o.valorContratoInicial)}
                                  </p>
                                )}
                                {(() => {
                                  // v1.40.0 — sello «Última edición» (nombre +
                                  // tiempo relativo, tooltip con fecha-hora).
                                  const nombre =
                                    exp?.nombreUltimaEdicion ?? o.nombreUltimaEdicion ?? o.nombreResponsable
                                  const fecha =
                                    exp?.ultimaEdicionEn ?? o.ultimaEdicionEn ?? o.updatedAt
                                  return (
                                    <p
                                      className="flex items-center gap-1 text-[10px] text-muted-foreground mt-1 truncate"
                                      title={`Última edición: ${nombre} · ${formatFechaHoraLocal(fecha)}`}
                                    >
                                      <History className="h-3 w-3 flex-shrink-0 text-primary/70" />
                                      <span className="truncate">{nombre}</span>
                                      <span className="text-muted-foreground/70 flex-shrink-0">· {formatTiempoRelativo(fecha)}</span>
                                    </p>
                                  )
                                })()}
                              </div>
                            </div>
                            {/* Conformación del expediente (5 fases, v1.35.0) */}
                            {(() => {
                              const docs = exp?.documentos ?? []
                              // v1.36.0: sin solicitud de servicio (es la oferta, F1)
                              const conf = calcularConformacionExpediente({
                                ofertas: (exp?.solicitudesOferta ?? []).map((o) => ({
                                  id: o.id,
                                  estado: o.estado,
                                })),
                                comunicaciones: {
                                  aceptacion: docs.some(
                                    (d) => d.tipo === 'COMUNICACION_ACEPTACION_OFERTA',
                                  ),
                                  negaciones: docs.filter(
                                    (d) => d.tipo === 'COMUNICACION_NEGACION_OFERTA',
                                  ).length,
                                },
                                contratoFirmado: !!exp?.conFechaFirma,
                                dictamenes: docs
                                  .filter((d) => d.tipo === 'DICTAMEN_TECNICO')
                                  .map((d) => ({ resultado: d.resultado })),
                                representantes: {
                                  inversionista: (exp?.representantesDesignados ?? []).some(
                                    (r) => r.rol === 'INVERSIONISTA',
                                  ),
                                  constructor: (exp?.representantesDesignados ?? []).some(
                                    (r) => r.rol === 'CONSTRUCTOR',
                                  ),
                                },
                                actaInicioRegistrada: docs.some((d) => d.tipo === 'ACTA_INICIO'),
                                anotacionesLibroObra: exp?.anotacionesLibroObra.length ?? 0,
                                certificaciones: 0,
                                actasRevisionCertificacion: docs.filter(
                                  (d) => d.tipo === 'ACTA_REVISION_CERTIFICACION',
                                ).length,
                                actasTrabajosOcultos: docs.filter(
                                  (d) => d.tipo === 'ACTA_TRABAJOS_OCULTOS',
                                ).length,
                                actasParalizacion: docs.filter(
                                  (d) => d.tipo === 'ACTA_PARALIZACION',
                                ).length,
                                actaTerminacionObra: docs.some(
                                  (d) => d.tipo === 'ACTA_TERMINACION_OBRA',
                                ),
                                actaEntregaExplotador: docs.some(
                                  (d) => d.tipo === 'ACTA_ENTREGA_EXPLOTADOR',
                                ),
                              })
                              return (
                                <div className="mt-2 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[9px] uppercase tracking-wide text-muted-foreground font-semibold">
                                      Conformación
                                    </span>
                                    <span className="text-[10px] font-mono font-bold text-primary">
                                      {conf.porcentaje}%
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                    <div
                                      className={
                                        conf.porcentaje === 100
                                          ? 'h-full rounded-full bg-emerald-500'
                                          : 'h-full rounded-full bg-gradient-to-r from-primary to-accent'
                                      }
                                      style={{ width: `${conf.porcentaje}%` }}
                                    />
                                  </div>
                                  <div className="flex items-center gap-1 flex-wrap">
                                    {FASES_EXPEDIENTE.map((fase) => {
                                      const est = conf.fases.find((f) => f.clave === fase.clave)?.estado
                                      return (
                                        <MiniProgreso
                                          key={fase.clave}
                                          activo={est === 'COMPLETO'}
                                          label={`F${fase.numero}`}
                                        />
                                      )
                                    })}
                                    <MiniProgreso
                                      activo={(exp?.totalDocumentos ?? 0) > 0}
                                      label={`${exp?.totalDocumentos ?? 0} doc.`}
                                    />
                                  </div>
                                </div>
                              )
                            })()}
                          </button>
                        )
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* === Estado vacío: obra sin seleccionar objeto === */}
      {obraId && !objetoId ? (
        <Card className="border-dashed border-2 border-border glass">
          <CardContent className="p-8 text-center">
            <HardHat className="h-10 w-10 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Seleccione un objeto de obra para ver su expediente detallado.
            </p>
            <div className="flex items-center justify-center gap-4 mt-3 text-[10px] text-muted-foreground/70">
              <span className="flex items-center gap-1">
                <ClipboardList className="h-3 w-3" /> Solicitud
              </span>
              <span className="flex items-center gap-1">
                <FileText className="h-3 w-3" /> Contrato
              </span>
              <span className="flex items-center gap-1">
                <FolderOpen className="h-3 w-3" /> Documentos y más
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
