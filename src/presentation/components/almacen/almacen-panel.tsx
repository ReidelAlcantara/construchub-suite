// ===================================================================
// COMPONENTE: Módulo Almacén - contenedor principal
// ===================================================================
// Vista principal del módulo Almacén con tabs para:
//   - Vales de Salida
//   - Ofertas Comerciales
//   - Facturas Comerciales
//   - Inventario (placeholder)
// ===================================================================

'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Package, FileText, Receipt, Boxes } from 'lucide-react'
import { ValesList } from './vales-list'
import { OfertasList } from './ofertas-list'
import { FacturasList } from './facturas-list'
import { ModuloEnConstruccion } from '@/presentation/components/dashboard/modulo-en-construccion'
import { cn } from '@/lib/utils'

type Tab = 'vales' | 'ofertas' | 'facturas' | 'inventario'

const TABS: { id: Tab; label: string; icon: typeof Package; descripcion: string }[] = [
  { id: 'vales', label: 'Vales de Salida', icon: FileText, descripcion: 'Salida de materiales' },
  { id: 'ofertas', label: 'Ofertas Comerciales', icon: Receipt, descripcion: 'Asociadas a vales' },
  { id: 'facturas', label: 'Facturas Comerciales', icon: Receipt, descripcion: 'Asociadas a ofertas' },
  { id: 'inventario', label: 'Inventario', icon: Boxes, descripcion: 'Control de existencias' },
]

export function AlmacenPanel() {
  const [tabActiva, setTabActiva] = useState<Tab>('vales')
  const [valeSeleccionado, setValeSeleccionado] = useState<string | null>(null)

  return (
    <div className="space-y-6">
      {/* Header del módulo */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-3"
      >
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
          <Package className="h-7 w-7 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Módulo de <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Almacén</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Gestión integral de vales, ofertas y facturas comerciales
          </p>
        </div>
      </motion.div>

      {/* Tabs con diseño futurista */}
      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-card/40 border border-border backdrop-blur-sm">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const activo = tabActiva === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => {
                setTabActiva(tab.id)
                setValeSeleccionado(null)
              }}
              className={cn(
                'relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                activo
                  ? 'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md shadow-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50',
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
            </button>
          )
        })}
      </div>

      {/* Contenido según tab activa */}
      <AnimatePresence mode="wait">
        <motion.div
          key={tabActiva}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {tabActiva === 'vales' && (
            <ValesList onSeleccionarVale={setValeSeleccionado} />
          )}
          {tabActiva === 'ofertas' && <OfertasList />}
          {tabActiva === 'facturas' && <FacturasList />}
          {tabActiva === 'inventario' && (
            <ModuloEnConstruccion
              titulo="Inventario"
              descripcion="Control de existencias de materiales en almacén"
              icon={Boxes}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
