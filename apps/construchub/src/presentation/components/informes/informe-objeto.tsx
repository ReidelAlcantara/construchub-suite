// ===================================================================
// COMPONENTE: InformeObjeto — Ficha completa de un objeto de obra
// ===================================================================
// Vista de pantalla completa con:
//   - Datos generales (obra, constructor, entidad inversionista, NITs)
//   - Cronograma de ejecución: plazo, estado según la modalidad de
//     conteo de días y avance (v1.20.0 · v1.21.0)
//   - KPIs financieros (contratado, certificado, pendiente, pagado)
//   - BarChart: Contratado vs Certificado vs Pagado vs Pendiente
//   - AreaChart: Evolución mensual de certificaciones (12 meses)
//   - PieChart: Distribución % ejecutado / pendiente / sobregiro
//   - Tabla de certificaciones del ejercicio
//   - Almacén vinculado (vales, ofertas, facturas comerciales)
//   - Alertas (sobregiro, pendientes de pago, cronograma)
//   - Botón Exportar PDF
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Download, FileText, Loader2, AlertTriangle, Info,
  Building2, HardHat, Wallet, TrendingUp, TrendingDown, Calendar,
  CalendarRange, Flag, Package, Receipt, CheckCircle2, Clock, Paperclip,
  Briefcase,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Area, AreaChart, Legend,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useInformeObjeto } from '@/presentation/viewmodels/informes.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { exportarInformeObjetoPDF } from './export-informe-pdf'
import { GradientText, GlowBadge } from '@/presentation/components/ui-futurista'
import { LogoMarcaChip } from '@/presentation/components/compartidos/logo-marca-chip'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatFechaUTC as formatDate } from '@/lib/format'

interface InformeObjetoProps {
  objetoId: string
  onVolver: () => void
}

const COLORS = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#ef4444']

function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}


export function InformeObjeto({ objetoId, onVolver }: InformeObjetoProps) {
  const { data: informe, isLoading, error } = useInformeObjeto(objetoId)
  const { sesion } = useAuthViewModel()
  const [exportando, setExportando] = useState(false)

  const esAdmin = sesion?.rol === 'DUEÑO' || sesion?.rol === 'ADMINISTRADOR'
  // Factor y valor calculado SOLO visibles para DUEÑO (no ADMINISTRADOR ni USUARIO)
  const esDueno = sesion?.rol === 'DUEÑO'

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Generando informe...</p>
      </div>
    )
  }

  if (error || !informe) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-destructive/40" />
        <p className="text-sm text-muted-foreground mb-4">
          {error instanceof Error ? error.message : 'No se pudo cargar el informe'}
        </p>
        <Button variant="outline" onClick={onVolver}>Volver</Button>
      </div>
    )
  }

  const { objeto, cronograma, cronogramaModalidad, ultimoInformeEjecucion, finanzas, certificaciones, almacen, adjuntos, tendenciaMensual, alertas } = informe
  const progresoCronograma = cronograma.progreso
  // Cómo se contaron los días del plazo (v1.21.0): puede faltar en
  // informes cacheados de una versión anterior del servidor.
  const modalidadConteo = cronogramaModalidad ?? null

  // Datos para BarChart: Contratado vs Certificado vs Pagado vs Pendiente
  const barData = [
    { name: 'Contratado', value: finanzas.valorTotalContratado, color: COLORS[0] },
    { name: 'Certificado', value: finanzas.totalCertificado, color: COLORS[1] },
    { name: 'Pagado', value: finanzas.totalPagado, color: COLORS[2] },
    { name: 'Pendiente Pago', value: finanzas.totalPendientePago, color: COLORS[3] },
  ]

  // Datos para PieChart: distribución de la ejecución
  const pieData = [
    { name: 'Pagado', value: finanzas.totalPagado, color: COLORS[2] },
    { name: 'Pendiente Pago', value: finanzas.totalPendientePago, color: COLORS[3] },
    { name: 'Por certificar', value: Math.max(0, finanzas.pendientePorFacturar), color: COLORS[0] },
  ].filter((d) => d.value > 0)

  const handleExportarPDF = async () => {
    setExportando(true)
    try {
      await exportarInformeObjetoPDF(informe, { esAdmin: esDueno })
      toast.success('PDF generado correctamente')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al generar PDF')
    } finally {
      setExportando(false)
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* === HEADER === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onVolver} className="h-10 w-10">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <LogoMarcaChip className="h-11 w-11" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Informe de <GradientText>Objeto</GradientText>
            </h1>
            <p className="text-xs text-muted-foreground">
              {objeto.obra.nombre} · Ejercicio {objeto.ejercicio.anio}
            </p>
          </div>
        </div>
        <Button
          onClick={handleExportarPDF}
          disabled={exportando}
          className="h-11 bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20"
        >
          {exportando
            ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generando PDF...</>
            : <><Download className="mr-2 h-4 w-4" />Exportar PDF</>}
        </Button>
      </motion.div>

      {/* === ALERTAS === */}
      {alertas.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="space-y-2"
        >
          {alertas.map((alerta, idx) => (
            <div
              key={idx}
              className={cn(
                'flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm border',
                alerta.tipo === 'danger' && 'bg-destructive/5 border-destructive/20 text-destructive',
                alerta.tipo === 'warning' && 'bg-amber-500/5 border-amber-500/20 text-amber-700 dark:text-amber-400',
                alerta.tipo === 'info' && 'bg-blue-500/5 border-blue-500/20 text-blue-700 dark:text-blue-400',
              )}
            >
              {alerta.tipo === 'danger' && <AlertTriangle className="h-4 w-4 flex-shrink-0" />}
              {alerta.tipo === 'warning' && <Clock className="h-4 w-4 flex-shrink-0" />}
              {alerta.tipo === 'info' && <Info className="h-4 w-4 flex-shrink-0" />}
              <span>{alerta.mensaje}</span>
            </div>
          ))}
        </motion.div>
      )}

      {/* === DATOS GENERALES === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <FileText className="h-3.5 w-3.5" />
              Datos generales
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <DatoGeneral
                label="Objeto"
                valor={objeto.nombre}
                icon={<FileText className="h-3.5 w-3.5" />}
              />
              <DatoGeneral
                label="Obra"
                valor={objeto.obra.nombre}
                sub={objeto.obra.instalacionHotelera}
                icon={<Building2 className="h-3.5 w-3.5" />}
              />
              <DatoGeneral
                label="Constructor"
                valor={objeto.constructorContratado}
                sub={objeto.constructorNit ? `NIT: ${objeto.constructorNit}` : undefined}
                icon={<HardHat className="h-3.5 w-3.5" />}
              />
              <DatoGeneral
                label="Entidad inversionista"
                valor={objeto.entidadInversionistaNombre ?? '—'}
                sub={objeto.entidadInversionistaNit ? `NIT: ${objeto.entidadInversionistaNit}` : undefined}
                icon={<Building2 className="h-3.5 w-3.5" />}
              />
              <DatoGeneral
                label="Número de contrato"
                valor={objeto.numeroContrato}
                icon={<FileText className="h-3.5 w-3.5" />}
              />
              <DatoGeneral
                label="Responsable"
                valor={objeto.usuario.nombre}
                icon={<HardHat className="h-3.5 w-3.5" />}
              />
              <DatoGeneral
                label="Cadena hotelera"
                valor={objeto.obra.cadenaHotelera}
                icon={<Building2 className="h-3.5 w-3.5" />}
              />
              <DatoGeneral
                label="Habitaciones"
                valor={String(objeto.obra.habitacionesTotales)}
                icon={<Building2 className="h-3.5 w-3.5" />}
              />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === CRONOGRAMA DE EJECUCIÓN (v1.20.0 · v1.21.0) === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.18 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                <CalendarRange className="h-3.5 w-3.5" />
                Cronograma de ejecución
              </div>
              <GlowBadge variant={cronograma.variante} className="self-start sm:self-auto">
                {cronograma.etiqueta}
              </GlowBadge>
            </div>

            {/* Descripción del estado calculada según la modalidad */}
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {cronograma.descripcion}
            </p>

            {/* Fechas del cronograma (mientras alguna esté registrada) */}
            {(objeto.fechaInicio || objeto.fechaFin || objeto.fechaFinReal) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <DatoGeneral
                  label="Inicio"
                  valor={objeto.fechaInicio ? formatDate(objeto.fechaInicio) : '—'}
                  icon={<CalendarRange className="h-3.5 w-3.5" />}
                />
                <DatoGeneral
                  label="Plazo de terminación"
                  valor={objeto.fechaFin ? formatDate(objeto.fechaFin) : '—'}
                  icon={<Flag className="h-3.5 w-3.5" />}
                />
                <DatoGeneral
                  label="Terminación real"
                  valor={objeto.fechaFinReal ? formatDate(objeto.fechaFinReal) : '—'}
                  sub={objeto.terminada ? 'Registrada' : 'Sin registrar'}
                  icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                />
                <DatoGeneral
                  label="Avance del plazo"
                  valor={progresoCronograma != null ? `${Math.round(progresoCronograma * 100)}%` : '—'}
                  sub={modalidadConteo ? `en ${modalidadConteo.unidadPlural}` : undefined}
                  icon={<Clock className="h-3.5 w-3.5" />}
                />
              </div>
            )}

            {/* Barra de avance (solo con inicio + plazo registrados) */}
            {progresoCronograma != null && (
              <div className="space-y-1.5">
                <div
                  className="h-2 rounded-full bg-muted/40 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(progresoCronograma * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Avance del plazo del cronograma"
                >
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-500',
                      cronograma.variante === 'danger'
                        ? 'bg-destructive'
                        : cronograma.variante === 'warning'
                          ? 'bg-yellow-500'
                          : cronograma.variante === 'success'
                            ? 'bg-accent'
                            : 'bg-primary',
                    )}
                    style={{ width: `${Math.round(progresoCronograma * 100)}%` }}
                  />
                </div>
                <p className="text-[10px] text-muted-foreground/70">
                  Avance del plazo en {modalidadConteo ? modalidadConteo.unidadPlural : 'días del plazo'}
                  {modalidadConteo ? `: ${modalidadConteo.descripcion}` : '.'}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* === INFORME DE EJECUCIÓN DE INVERSIONES (v1.23.0) ===
          El último informe elaborado en el detalle del objeto:
          registro histórico con actores, cronograma (plan 100% /
          real %) y la redacción del estado de la inversión,
          suministros y afectaciones en su fecha. */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.19 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                <Briefcase className="h-3.5 w-3.5" />
                Informe de Ejecución de Inversiones
              </div>
              {ultimoInformeEjecucion && (
                <GlowBadge variant="info" className="self-start sm:self-auto">
                  Último · {formatDate(ultimoInformeEjecucion.fecha)}
                </GlowBadge>
              )}
            </div>

            {ultimoInformeEjecucion ? (
              <>
                {/* Actores del informe (snapshot al elaborar) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <DatoGeneral
                    label="Inversionista"
                    valor={ultimoInformeEjecucion.inversionista ?? '—'}
                    icon={<Building2 className="h-3.5 w-3.5" />}
                  />
                  <DatoGeneral
                    label="Operador"
                    valor={ultimoInformeEjecucion.operador ?? '—'}
                    sub="Cadena hotelera"
                    icon={<Briefcase className="h-3.5 w-3.5" />}
                  />
                  <DatoGeneral
                    label="Objeto de obra"
                    valor={ultimoInformeEjecucion.nombreObjeto}
                    icon={<FileText className="h-3.5 w-3.5" />}
                  />
                  <DatoGeneral
                    label="Ejecutor"
                    valor={ultimoInformeEjecucion.ejecutor ?? '—'}
                    sub="Constructor contratado"
                    icon={<HardHat className="h-3.5 w-3.5" />}
                  />
                </div>

                {/* Cronograma del informe (si procede) */}
                {ultimoInformeEjecucion.cronogramaInicio || ultimoInformeEjecucion.cronogramaFin ? (
                  <div className="rounded-lg border border-border/50 bg-muted/10 p-3 space-y-3">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Información del cronograma
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <DatoGeneral
                        label="Inicio"
                        valor={
                          ultimoInformeEjecucion.cronogramaInicio
                            ? formatDate(ultimoInformeEjecucion.cronogramaInicio)
                            : '—'
                        }
                        icon={<CalendarRange className="h-3.5 w-3.5" />}
                      />
                      <DatoGeneral
                        label="Terminación"
                        valor={
                          ultimoInformeEjecucion.cronogramaFin
                            ? formatDate(ultimoInformeEjecucion.cronogramaFin)
                            : '—'
                        }
                        icon={<Flag className="h-3.5 w-3.5" />}
                      />
                      <DatoGeneral
                        label="Plan (100%)"
                        valor={
                          ultimoInformeEjecucion.cronogramaDiasTotales !== null
                            ? `${ultimoInformeEjecucion.cronogramaDiasTotales} días`
                            : '—'
                        }
                        sub="Días totales del plazo"
                        icon={<Clock className="h-3.5 w-3.5" />}
                      />
                      <DatoGeneral
                        label="Real"
                        valor={
                          ultimoInformeEjecucion.cronogramaDiasTranscurridos !== null
                            ? `${ultimoInformeEjecucion.cronogramaDiasTranscurridos} días`
                            : '—'
                        }
                        sub={
                          ultimoInformeEjecucion.cronogramaPorcientoReal !== null
                            ? `${ultimoInformeEjecucion.cronogramaPorcientoReal}% del plazo`
                            : undefined
                        }
                        icon={<TrendingUp className="h-3.5 w-3.5" />}
                      />
                    </div>
                    {ultimoInformeEjecucion.cronogramaSituacion && (
                      <p className="text-sm">
                        <CheckCircle2 className="inline h-4 w-4 mr-1.5 -mt-0.5 text-primary" />
                        {ultimoInformeEjecucion.cronogramaSituacion}
                      </p>
                    )}
                  </div>
                ) : null}

                {/* Redacción del informe */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <BloqueInforme
                    icon={<TrendingUp className="h-3.5 w-3.5" />}
                    titulo="Estado de la Inversión"
                    texto={ultimoInformeEjecucion.estadoInversion}
                  />
                  <BloqueInforme
                    icon={<Package className="h-3.5 w-3.5" />}
                    titulo="Estado de Suministros"
                    texto={ultimoInformeEjecucion.estadoSuministros}
                  />
                  <BloqueInforme
                    icon={<AlertTriangle className="h-3.5 w-3.5" />}
                    titulo="Afectaciones"
                    texto={ultimoInformeEjecucion.afectaciones}
                    vacio="Sin afectaciones reportadas."
                  />
                </div>

                {ultimoInformeEjecucion.elaboradoPor && (
                  <p className="text-[10px] text-muted-foreground/70">
                    Informe elaborado por {ultimoInformeEjecucion.elaboradoPor} · registrado en el
                    detalle del objeto de obra.
                  </p>
                )}
              </>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-border/60 px-4 py-3">
                <Info className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <p className="text-sm text-muted-foreground">
                  Este objeto aún no tiene informes de ejecución de inversiones. Elabórelo
                  desde el detalle del objeto de obra, debajo de las Estructuras de Área de
                  Ejecución.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* === KPIs FINANCIEROS === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.2 }}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KPICard
            label="Total Contratado"
            value={formatCUP(finanzas.valorTotalContratado)}
            icon={<Wallet className="h-4 w-4" />}
            color="primary"
            sub={`Inicial + ${formatCUP(finanzas.valorTotalContratado - finanzas.valorContratoInicial)} supl.`}
          />
          <KPICard
            label="Total Certificado"
            value={formatCUP(finanzas.totalCertificado)}
            icon={<TrendingUp className="h-4 w-4" />}
            color="accent"
            sub={`${finanzas.porcentajeEjecucion.toFixed(1)}% ejecutado`}
          />
          <KPICard
            label="Pendiente Fact."
            value={formatCUP(finanzas.pendientePorFacturar)}
            icon={finanzas.sobregirado ? <TrendingDown className="h-4 w-4" /> : <TrendingUp className="h-4 w-4" />}
            color={finanzas.sobregirado ? 'red' : 'blue'}
            sub={finanzas.sobregirado ? '⚠ Sobregirado' : 'En presupuesto'}
          />
          <KPICard
            label="Total Pagado"
            value={formatCUP(finanzas.totalPagado)}
            icon={<CheckCircle2 className="h-4 w-4" />}
            color="green"
            sub={`${finanzas.porcentajePagado.toFixed(1)}% pagado`}
          />
        </div>
      </motion.div>

      {/* === GRÁFICOS === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* BarChart: Comparativo */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.25 }}>
          <Card className="glass border-border/50 h-full">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display font-semibold">Comparativo financiero</h3>
                  <p className="text-[11px] text-muted-foreground">Contratado vs Certificado vs Pagado (CUP)</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 5%)" />
                  <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px', color: 'white' }}
                    formatter={(v: number, name: string) => [formatCUP(v), name]}
                  />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                    {barData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* PieChart: Distribución */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.3 }}>
          <Card className="glass border-border/50 h-full">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display font-semibold">Distribución financiera</h3>
                  <p className="text-[11px] text-muted-foreground">Pagado, pendiente y por certificar</p>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                    nameKey="name"
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px', color: 'white' }}
                    labelStyle={{ color: 'white', fontWeight: 'bold', marginBottom: '4px' }}
                    itemStyle={{ color: 'white' }}
                    formatter={(v: number, _name: string, entry: { payload?: { name?: string } }) => {
                      const label = entry?.payload?.name ?? ''
                      return [formatCUP(v), label]
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '11px' }}
                    formatter={(value: string) => (
                      <span style={{ color: 'var(--foreground)' }}>{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* === EVOLUCIÓN MENSUAL === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.35 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-semibold">Evolución mensual de certificaciones</h3>
                <p className="text-[11px] text-muted-foreground">Pagado vs pendiente por mes (CUP)</p>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={tendenciaMensual} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorPagado" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorPendiente" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 5%)" />
                <XAxis dataKey="mes" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: 'oklch(0.15 0.01 280)', border: '1px solid oklch(1 0 0 / 10%)', borderRadius: '12px', fontSize: '12px', color: 'white' }}
                  formatter={(v: number, name: string) => [formatCUP(v), name]}
                />
                <Area type="monotone" dataKey="pagado" name="Pagado" stroke="#10b981" strokeWidth={2} fill="url(#colorPagado)" />
                <Area type="monotone" dataKey="pendiente" name="Pendiente" stroke="#f59e0b" strokeWidth={2} fill="url(#colorPendiente)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* === TABLA DE CERTIFICACIONES === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.4 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <h3 className="font-display font-semibold">Certificaciones del ejercicio</h3>
                <Badge variant="outline" className="text-xs">{certificaciones.length}</Badge>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  {finanzas.cantidadPagadas} pagadas
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3 text-yellow-500" />
                  {finanzas.cantidadPendientes} pendientes
                </span>
              </div>
            </div>

            {certificaciones.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground">
                No hay certificaciones registradas para este objeto en el ejercicio activo.
              </div>
            ) : (
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left border-b border-border/50 text-muted-foreground">
                      <th className="pb-2 pr-3 font-medium">Mes</th>
                      <th className="pb-2 pr-3 font-medium">Fecha</th>
                      <th className="pb-2 pr-3 font-medium">Factura</th>
                      <th className="pb-2 pr-3 font-medium text-right">Valor cert.</th>
                      <th className="pb-2 pr-3 font-medium text-right">Desc. mat.</th>
                      <th className="pb-2 pr-3 font-medium text-right">Total</th>
                      {esDueno && <th className="pb-2 pr-3 font-medium text-right">Valor calc.</th>}
                      <th className="pb-2 pr-3 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {certificaciones.map((c) => (
                      <tr key={c.id} className="border-b border-border/20 hover:bg-muted/20">
                        <td className="py-2 pr-3 font-medium">{c.mes}</td>
                        <td className="py-2 pr-3 text-muted-foreground">{formatDate(c.fecha)}</td>
                        <td className="py-2 pr-3 font-mono text-muted-foreground">{c.numeroFactura ?? '—'}</td>
                        <td className="py-2 pr-3 text-right font-mono">{formatCUP(c.valorCertificado)}</td>
                        <td className="py-2 pr-3 text-right font-mono text-muted-foreground">{formatCUP(c.descuentoMateriales)}</td>
                        <td className="py-2 pr-3 text-right font-mono font-semibold text-primary">{formatCUP(c.totalFactura)}</td>
                        {esDueno && (
                          <td className="py-2 pr-3 text-right font-mono text-primary/70">
                            {c.valorCalculado !== null ? formatCUP(c.valorCalculado) : '—'}
                          </td>
                        )}
                        <td className="py-2 pr-3">
                          {c.pagada ? (
                            <GlowBadge variant="success">Pagada</GlowBadge>
                          ) : (
                            <GlowBadge variant="warning">Pendiente</GlowBadge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-border/50 font-semibold">
                      <td colSpan={3} className="pt-2 pr-3 text-right">TOTALES</td>
                      <td className="pt-2 pr-3 text-right font-mono">{formatCUP(finanzas.totalCertificadoBruto)}</td>
                      <td className="pt-2 pr-3 text-right font-mono">{formatCUP(finanzas.totalDescuentoMateriales)}</td>
                      <td className="pt-2 pr-3 text-right font-mono text-primary">{formatCUP(finanzas.totalCertificado)}</td>
                      {esDueno && <td className="pt-2 pr-3"></td>}
                      <td className="pt-2 pr-3"></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* === ALMACÉN VINCULADO === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.45 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Package className="h-4 w-4 text-primary" />
              <h3 className="font-display font-semibold">Almacén vinculado</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <AlmacenMini
                label="Vales de salida"
                cantidad={almacen.cantidadVales}
                total={almacen.totalVales}
                icon={<Package className="h-3.5 w-3.5" />}
              />
              <AlmacenMini
                label="Ofertas comerciales"
                cantidad={almacen.cantidadOfertas}
                icon={<FileText className="h-3.5 w-3.5" />}
              />
              <AlmacenMini
                label="Facturas comerciales"
                cantidad={almacen.cantidadFacturasComerciales}
                icon={<Receipt className="h-3.5 w-3.5" />}
              />
            </div>

            {/* Lista de vales */}
            {almacen.vales.length > 0 && (
              <div className="mt-4 pt-4 border-t border-border/30">
                <p className="text-xs font-medium text-muted-foreground mb-2">Vales de salida</p>
                <div className="space-y-1.5">
                  {almacen.vales.map((v) => (
                    <div key={v.id} className="flex items-center justify-between text-xs py-1.5 px-2 rounded hover:bg-muted/20">
                      <div className="flex items-center gap-2 min-w-0">
                        <Calendar className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                        <span className="text-muted-foreground">{formatDate(v.fecha)}</span>
                        <span className="text-muted-foreground/50">·</span>
                        <span className="truncate">{v.cliente?.nombre ?? 'Sin cliente'}</span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Badge variant="outline" className="text-[10px]">{v.cantidadMateriales} mat.</Badge>
                        <span className="font-mono font-medium">{formatCUP(v.totalMateriales)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Lista de facturas comerciales */}
            {almacen.facturasComerciales.length > 0 && (
              <div className="mt-4 pt-4 border-t border-border/30">
                <p className="text-xs font-medium text-muted-foreground mb-2">Facturas comerciales</p>
                <div className="space-y-1.5">
                  {almacen.facturasComerciales.map((f) => (
                    <div key={f.id} className="flex items-center justify-between text-xs py-1.5 px-2 rounded hover:bg-muted/20">
                      <div className="flex items-center gap-2 min-w-0">
                        <Calendar className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                        <span className="text-muted-foreground">{formatDate(f.fecha)}</span>
                        <span className="text-muted-foreground/50">·</span>
                        <span className="truncate">{f.cliente?.nombre ?? 'Sin cliente'}</span>
                      </div>
                      <GlowBadge variant="info">{f.estado}</GlowBadge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {almacen.cantidadVales === 0 && almacen.cantidadOfertas === 0 && almacen.cantidadFacturasComerciales === 0 && (
              <p className="text-sm text-muted-foreground/60 text-center py-4">
                Este objeto no tiene documentos de almacén vinculados en el ejercicio activo.
              </p>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* === ADJUNTOS === */}
      {adjuntos.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.5 }}>
          <Card className="glass border-border/50">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <Paperclip className="h-4 w-4 text-primary" />
                <h3 className="font-display font-semibold">Adjuntos</h3>
                <Badge variant="outline" className="text-xs">{adjuntos.length}</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {adjuntos.map((adj) => (
                  <a
                    key={adj.id}
                    href={adj.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-lg border border-border/50 hover:border-primary/40 px-3 py-2 transition-colors group"
                  >
                    <FileText className="h-4 w-4 text-muted-foreground group-hover:text-primary flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{adj.nombre}</p>
                      <p className="text-[10px] text-muted-foreground">{formatDate(adj.createdAt)}</p>
                    </div>
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  )
}

// ===================================================================
// Subcomponentes
// ===================================================================

function DatoGeneral({ label, valor, sub, icon }: { label: string; valor: string; sub?: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-muted/20 border border-border/40 px-3 py-2 min-w-0">
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground/70 font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className="text-sm font-medium truncate" title={valor}>{valor}</p>
      {sub && <p className="text-[10px] text-muted-foreground/70 font-mono truncate">{sub}</p>}
    </div>
  )
}

/** Bloque de redacción del Informe de Ejecución de Inversiones (v1.23.0). */
function BloqueInforme({
  icon,
  titulo,
  texto,
  vacio,
}: {
  icon: React.ReactNode
  titulo: string
  texto: string
  vacio?: string
}) {
  const hay = texto && texto.trim() !== ''
  return (
    <div className="rounded-lg bg-muted/20 border border-border/40 px-3 py-2.5 min-w-0">
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground/70 font-semibold mb-1.5">
        {icon}
        {titulo}
      </p>
      <p className="text-xs whitespace-pre-wrap leading-relaxed">
        {hay ? texto : <span className="text-muted-foreground italic">{vacio ?? '—'}</span>}
      </p>
    </div>
  )
}

function KPICard({
  label,
  value,
  icon,
  color,
  sub,
}: {
  label: string
  value: string
  icon: React.ReactNode
  color: 'primary' | 'accent' | 'blue' | 'green' | 'red'
  sub?: string
}) {
  const colorMap = {
    primary: 'text-primary',
    accent: 'text-accent',
    blue: 'text-blue-500',
    green: 'text-green-500',
    red: 'text-destructive',
  }
  const bgMap = {
    primary: 'bg-primary/5 border-primary/20',
    accent: 'bg-accent/5 border-accent/20',
    blue: 'bg-blue-500/5 border-blue-500/20',
    green: 'bg-green-500/5 border-green-500/20',
    red: 'bg-destructive/5 border-destructive/20',
  }
  return (
    <div className={cn('rounded-xl border px-4 py-3 backdrop-blur-sm', bgMap[color])}>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className={cn('text-base sm:text-lg font-display font-bold font-mono truncate', colorMap[color])}>
        {value}
      </p>
      {sub && <p className="text-[10px] text-muted-foreground/70 mt-0.5 truncate">{sub}</p>}
    </div>
  )
}

function AlmacenMini({ label, cantidad, total, icon }: { label: string; cantidad: number; total?: number; icon: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border/40 bg-muted/20 px-3 py-3">
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className="text-2xl font-display font-bold">{cantidad}</p>
      {total !== undefined && (
        <p className="text-[10px] text-muted-foreground/70 font-mono mt-0.5">{formatCUP(total)}</p>
      )}
    </div>
  )
}
