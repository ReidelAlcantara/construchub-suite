// ===================================================================
// COMPONENTE: InformesPanel — selector de objeto para informe
// ===================================================================
// Panel principal del módulo Informes. Permite al usuario:
//   - Seleccionar una obra y luego un objeto para generar su informe
//   - Ver accesos directos a futuros tipos de informe
//
// Por ahora solo está implementado el "Informe de Objeto de Obra".
// ===================================================================

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  FileText, Loader2, Building2, HardHat, ChevronRight, Search,
  TrendingUp, BarChart3, FileBarChart, Calculator, GitCompare, type LucideIcon,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useObras } from '@/presentation/viewmodels/obras.viewmodel'
import { useObjetosObra } from '@/presentation/viewmodels/objetos.viewmodel'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { GradientText } from '@/presentation/components/ui-futurista'
import { cn } from '@/lib/utils'

interface InformesPanelProps {
  onSeleccionarObjeto: (objetoId: string) => void
  onVerComparativa?: () => void
  onVerCertificaciones?: () => void
  onVerFactorCalculado?: () => void
  onVerComparativoEjercicios?: () => void
}

function formatCUP(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return new Intl.NumberFormat('es-CU', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n) + ' CUP'
}

export function InformesPanel({ onSeleccionarObjeto, onVerComparativa, onVerCertificaciones, onVerFactorCalculado, onVerComparativoEjercicios }: InformesPanelProps) {
  const { sesion } = useAuthViewModel()
  const esDueno = sesion?.rol === 'DUEÑO'
  const { data: obras = [], isLoading: cargandoObras } = useObras()
  const [obraId, setObraId] = useState<string>('')
  const { data: objetos = [], isLoading: cargandoObjetos } = useObjetosObra(obraId || null)
  const [busqueda, setBusqueda] = useState('')

  const objetosFiltrados = objetos.filter((o) => {
    const q = busqueda.toLowerCase()
    return (
      o.nombre.toLowerCase().includes(q) ||
      o.constructorContratado.toLowerCase().includes(q) ||
      o.numeroContrato.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
          <FileText className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Informes de <GradientText>Obra</GradientText>
          </h1>
          <p className="text-sm text-muted-foreground">
            Genere informes detallados por objeto de obra
          </p>
        </div>
      </motion.div>

      {/* Tipos de informe disponibles */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className={cn(
          "grid grid-cols-1 sm:grid-cols-3 gap-3",
          esDueno && "lg:grid-cols-5"
        )}
      >
        <TipoInformeCard
          icon={FileBarChart}
          titulo="Ficha de Objeto"
          descripcion="Informe completo con datos, finanzas, certificaciones y almacén"
          estado="disponible"
        />
        <TipoInformeCard
          icon={BarChart3}
          titulo="Comparativa de Objetos"
          descripcion="Ranking y comparativa de objetos del ejercicio"
          estado="disponible"
          onClick={onVerComparativa}
        />
        <TipoInformeCard
          icon={TrendingUp}
          titulo="Estado de Certificaciones"
          descripcion="Tabla pivote mes × objeto con heatmap"
          estado="disponible"
          onClick={onVerCertificaciones}
        />
        {esDueno && (
          <TipoInformeCard
            icon={Calculator}
            titulo="Factor Calculado"
            descripcion="Valores calculados del factor por certificación y constructor (solo Dueño)"
            estado="disponible"
            onClick={onVerFactorCalculado}
          />
        )}
        <TipoInformeCard
          icon={GitCompare}
          titulo="Comparativo de Ejercicios"
          descripcion="Compara dos años: métricas, variaciones y top obras con mayor crecimiento"
          estado="disponible"
          onClick={onVerComparativoEjercicios}
        />
      </motion.div>

      {/* Selector de obra + objeto */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        <Card className="glass border-border/50">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground font-semibold">
              <FileText className="h-3.5 w-3.5" />
              Generar informe de objeto
            </div>

            {/* Selector de obra */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">
                1. Seleccione la obra
              </label>
              {cargandoObras ? (
                <div className="flex items-center gap-2 py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Cargando obras...</span>
                </div>
              ) : (
                <Select value={obraId} onValueChange={setObraId}>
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
            </div>

            {/* Selector de objeto */}
            {obraId && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  2. Seleccione el objeto de obra
                </label>
                {cargandoObjetos ? (
                  <div className="flex items-center gap-2 py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Cargando objetos...</span>
                  </div>
                ) : objetos.length === 0 ? (
                  <div className="text-center py-6 text-sm text-muted-foreground">
                    Esta obra no tiene objetos en el ejercicio activo.
                  </div>
                ) : (
                  <>
                    {/* Búsqueda */}
                    <div className="relative max-w-md">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Buscar por nombre, constructor..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="pl-9"
                      />
                    </div>

                    {/* Lista de objetos */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
                      {objetosFiltrados.map((obj) => {
                        const sobregirado = obj.pendientePorFacturar !== null && obj.pendientePorFacturar < 0
                        return (
                          <button
                            key={obj.id}
                            onClick={() => onSeleccionarObjeto(obj.id)}
                            className="group text-left rounded-xl border border-border hover:border-primary/40 hover:bg-muted/30 transition-all p-3"
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                                <HardHat className="h-4 w-4 text-primary" />
                              </div>
                              <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-1 transition-all" />
                            </div>
                            <p className="font-medium text-sm truncate">{obj.nombre}</p>
                            <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                              {obj.constructorContratado}
                            </p>
                            <div className="flex items-center gap-2 mt-2 flex-wrap">
                              <Badge variant="outline" className="text-[10px] font-mono">
                                {formatCUP(obj.valorTotalContratado)}
                              </Badge>
                              {sobregirado ? (
                                <Badge variant="destructive" className="text-[10px]">
                                  Sobregirado
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-[10px]">
                                  {obj.totalCertificado > 0 ? `${((obj.totalCertificado / (obj.valorTotalContratado || 1)) * 100).toFixed(0)}% ejecutado` : 'Sin certificar'}
                                </Badge>
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    {objetosFiltrados.length === 0 && busqueda && (
                      <div className="text-center py-6 text-sm text-muted-foreground">
                        No se encontraron objetos con "{busqueda}"
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

// ===================================================================
// Subcomponentes
// ===================================================================

function TipoInformeCard({
  icon: Icon,
  titulo,
  descripcion,
  estado,
  onClick,
}: {
  icon: LucideIcon
  titulo: string
  descripcion: string
  estado: 'disponible' | 'proximo'
  onClick?: () => void
}) {
  const clickable = estado === 'disponible' && onClick
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!clickable}
      className={cn(
        'rounded-xl border p-4 transition-all text-left',
        clickable
          ? 'border-primary/30 bg-primary/5 hover:bg-primary/10 hover:border-primary/50 cursor-pointer'
          : estado === 'disponible'
            ? 'border-primary/30 bg-primary/5 cursor-default'
            : 'border-border/40 bg-muted/20 opacity-70 cursor-default',
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className={cn(
          'h-10 w-10 rounded-lg flex items-center justify-center',
          estado === 'disponible' ? 'bg-primary/10' : 'bg-muted',
        )}>
          <Icon className={cn('h-5 w-5', estado === 'disponible' ? 'text-primary' : 'text-muted-foreground')} />
        </div>
        {estado === 'disponible' ? (
          <Badge className="text-[10px] bg-accent/10 text-accent border border-accent/20">Disponible</Badge>
        ) : (
          <Badge variant="outline" className="text-[10px] text-muted-foreground">Próximamente</Badge>
        )}
      </div>
      <h3 className="font-display font-semibold text-sm mb-1">{titulo}</h3>
      <p className="text-xs text-muted-foreground leading-relaxed">{descripcion}</p>
    </button>
  )
}
