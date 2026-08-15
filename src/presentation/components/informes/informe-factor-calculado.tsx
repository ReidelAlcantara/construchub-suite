// ===================================================================
// COMPONENTE: InformeFactorCalculado — valores del factor (solo Dueño)
// ===================================================================
// Muestra los valores calculados del factor por:
//   - Certificación individual (tabla detallada)
//   - Constructor (agrupado con subtotales)
//   - Total general (suma de todos los valores calculados)
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Loader2, AlertTriangle, Calculator, TrendingUp,
  HardHat, Building2, Calendar, Wallet, ChevronDown, ChevronRight, Globe, Download,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useInformeFactorCalculado, type ConstructorFactorGroup } from '@/presentation/viewmodels/informes.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { exportarInformeFactorCalculadoPDF } from './export-factor-pdf'
import { GradientText, GlowBadge } from '@/presentation/components/ui-futurista'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface InformeFactorCalculadoProps {
  onVolver: () => void
}

function formatCUP(n: number): string {
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' CUP'
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function InformeFactorCalculado({ onVolver }: InformeFactorCalculadoProps) {
  const { sesion } = useAuthViewModel()
  const { data: informe, isLoading, error } = useInformeFactorCalculado(sesion?.rol)
  const [constructorExpandido, setConstructorExpandido] = useState<string | null>(null)
  const [exportando, setExportando] = useState(false)

  const handleExportarPDF = async () => {
    if (!informe) return
    setExportando(true)
    try {
      await exportarInformeFactorCalculadoPDF(informe)
      toast.success('PDF generado correctamente')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al generar PDF')
    } finally {
      setExportando(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Generando informe de factor...</p>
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

  const { factorGlobal, porConstructor, totales, resumenFactores } = informe

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* === HEADER === */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <Button variant="ghost" size="icon" onClick={onVolver} className="h-10 w-10">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            Factor <GradientText>Calculado</GradientText>
            <Badge className="bg-destructive/10 text-destructive border border-destructive/20 text-[10px]">
              Solo Dueño
            </Badge>
          </h1>
          <p className="text-xs text-muted-foreground">
            Ejercicio {informe.ejercicio.anio} · {totales.cantidadCertificaciones} certificación(es) pendientes con factor
          </p>
        </div>
        <Button
          onClick={handleExportarPDF}
          disabled={exportando}
          className="ml-auto h-10 bg-gradient-to-r from-primary to-accent text-primary-foreground"
        >
          {exportando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Exportar PDF
        </Button>
      </motion.div>

      {/* === KPIs === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <KPICard
            label="Total Facturado"
            value={formatCUP(totales.totalGeneralFacturado)}
            icon={<Wallet className="h-4 w-4" />}
            color="primary"
          />
          <KPICard
            label="Total Calculado"
            value={formatCUP(totales.totalGeneralCalculado)}
            icon={<Calculator className="h-4 w-4" />}
            color="accent"
            highlight
          />
          <KPICard
            label="Certificaciones"
            value={String(totales.cantidadCertificaciones)}
            icon={<TrendingUp className="h-4 w-4" />}
            color="blue"
          />
          <KPICard
            label="Constructores"
            value={String(totales.cantidadConstructores)}
            icon={<HardHat className="h-4 w-4" />}
            color="green"
          />
        </div>
      </motion.div>

      {/* === Resumen de factores === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Globe className="h-4 w-4 text-primary" />
              <h3 className="font-display font-semibold">Factores aplicados</h3>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="rounded-lg bg-primary/5 border border-primary/20 px-4 py-2">
                <p className="text-[10px] text-muted-foreground uppercase font-semibold">Factor Global</p>
                <p className="font-display text-lg font-bold text-primary font-mono">
                  {factorGlobal !== null ? `${factorGlobal}%` : 'No configurado'}
                </p>
              </div>
              {resumenFactores.constructoresPersonalizados.map((c, idx) => (
                <div key={idx} className="rounded-lg bg-violet-500/5 border border-violet-500/20 px-4 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase font-semibold truncate max-w-[150px]">{c.nombre}</p>
                  <p className="font-display text-lg font-bold text-violet-500 font-mono">{c.factor}%</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* === Tabla por constructor (expandible) === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.2 }}>
        <Card className="glass border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <HardHat className="h-4 w-4 text-primary" />
                <h3 className="font-display font-semibold">Detalle por constructor</h3>
              </div>
            </div>

            {porConstructor.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground">
                No hay certificaciones con factor aplicado en este ejercicio.
              </div>
            ) : (
              <div className="space-y-3">
                {porConstructor.map((grupo, idx) => (
                  <ConstructorGroup
                    key={idx}
                    grupo={grupo}
                    expandido={constructorExpandido === grupo.constructorNombre}
                    onToggle={() => {
                      setConstructorExpandido(
                        constructorExpandido === grupo.constructorNombre ? null : grupo.constructorNombre
                      )
                    }}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* === Total general destacado === */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.25 }}>
        <Card className="glass border-primary/30 border-glow">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                  <Calculator className="h-6 w-6 text-primary-foreground" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                    Suma total de valores calculados
                  </p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-gradient font-mono">
                    {formatCUP(totales.totalGeneralCalculado)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-muted-foreground">
                  Sobre {formatCUP(totales.totalGeneralFacturado)} facturado
                </p>
                <p className="text-xs font-mono text-muted-foreground">
                  {totales.totalGeneralFacturado > 0
                    ? `${((totales.totalGeneralCalculado / totales.totalGeneralFacturado) * 100).toFixed(2)}%`
                    : '0%'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

// ===================================================================
// Subcomponente: Grupo por constructor (expandible)
// ===================================================================

function ConstructorGroup({
  grupo,
  expandido,
  onToggle,
}: {
  grupo: ConstructorFactorGroup
  expandido: boolean
  onToggle: () => void
}) {
  return (
    <div className="rounded-xl border border-border/50 overflow-hidden">
      {/* Header del grupo */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-3 hover:bg-muted/20 transition-colors text-left"
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {expandido ? <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" /> : <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />}
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{grupo.constructorNombre}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <Badge variant="outline" className="text-[10px]">
                {grupo.cantidadCertificaciones} cert.
              </Badge>
              {grupo.factor !== null && (
                <span className="text-[10px] text-muted-foreground font-mono">
                  Factor: {grupo.factor}%
                </span>
              )}
              {grupo.factorOrigen === 'constructor' && (
                <GlowBadge variant="info">
                  Personalizado
                </GlowBadge>
              )}
              {grupo.factorOrigen === 'global' && (
                <GlowBadge variant="default">
                  Global
                </GlowBadge>
              )}
              {grupo.factorOrigen === 'mixto' && (
                <GlowBadge variant="warning">
                  Mixto
                </GlowBadge>
              )}
            </div>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-[10px] text-muted-foreground">Calculado</p>
          <p className="font-display text-sm font-bold text-primary font-mono">
            {formatCUP(grupo.totalCalculado)}
          </p>
        </div>
      </button>

      {/* Detalle de certificaciones (expandido) */}
      {expandido && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="border-t border-border/30"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left bg-muted/20 text-muted-foreground">
                  <th className="p-2 font-medium">Mes</th>
                  <th className="p-2 font-medium">Fecha</th>
                  <th className="p-2 font-medium">Obra / Objeto</th>
                  <th className="p-2 font-medium text-right">Facturado</th>
                  <th className="p-2 font-medium text-right">Factor</th>
                  <th className="p-2 font-medium text-right">Calculado</th>
                </tr>
              </thead>
              <tbody>
                {grupo.certificaciones.map((cert) => (
                  <tr key={cert.id} className="border-b border-border/20 hover:bg-muted/10">
                    <td className="p-2 font-medium">{cert.mes}</td>
                    <td className="p-2 text-muted-foreground">{formatDate(cert.fecha)}</td>
                    <td className="p-2">
                      <p className="truncate max-w-[200px]" title={cert.obraNombre}>{cert.obraNombre}</p>
                      <p className="text-[10px] text-muted-foreground truncate max-w-[200px]" title={cert.objetoNombre}>
                        {cert.objetoNombre}
                      </p>
                    </td>
                    <td className="p-2 text-right font-mono">{formatCUP(cert.totalFactura)}</td>
                    <td className="p-2 text-right">
                      <span className={cn(
                        'font-mono font-medium',
                        cert.factorOrigen === 'constructor' ? 'text-violet-500' : 'text-muted-foreground'
                      )}>
                        {cert.factor}%
                      </span>
                    </td>
                    <td className="p-2 text-right font-mono font-bold text-primary">
                      {formatCUP(cert.valorCalculado)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border/50 font-semibold bg-primary/5">
                  <td colSpan={3} className="p-2 text-right">Subtotal {grupo.constructorNombre}</td>
                  <td className="p-2 text-right font-mono">{formatCUP(grupo.totalFacturado)}</td>
                  <td className="p-2"></td>
                  <td className="p-2 text-right font-mono text-primary">{formatCUP(grupo.totalCalculado)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  )
}

// ===================================================================
// Subcomponentes
// ===================================================================

function KPICard({
  label, value, icon, color, highlight,
}: {
  label: string
  value: string
  icon: React.ReactNode
  color: 'primary' | 'accent' | 'blue' | 'green'
  highlight?: boolean
}) {
  const colorMap = {
    primary: 'text-primary bg-primary/5 border-primary/20',
    accent: 'text-accent bg-accent/5 border-accent/20',
    blue: 'text-blue-500 bg-blue-500/5 border-blue-500/20',
    green: 'text-green-500 bg-green-500/5 border-green-500/20',
  }
  return (
    <div className={cn(
      'rounded-xl border px-4 py-3 backdrop-blur-sm',
      colorMap[color],
      highlight && 'ring-1 ring-primary/30 shadow-md shadow-primary/10'
    )}>
      <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
        {icon}
        {label}
      </p>
      <p className={cn('text-base sm:text-lg font-display font-bold font-mono truncate', colorMap[color].split(' ')[0])}>
        {value}
      </p>
    </div>
  )
}
