// ===================================================================
// COMPONENTE: Placeholder para módulos en construcción
// ===================================================================
// Muestra un mensaje amigable indicando que el módulo está en
// desarrollo. Se usa para Informes, Fotos Obras, Expedientes, etc.
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import { Construction, type LucideIcon } from 'lucide-react'
import { Card, CardContent } from '../../../components/ui/card'

interface ModuloEnConstruccionProps {
  titulo: string
  descripcion: string
  icon?: LucideIcon
  /** Si el módulo tendrá submódulos, listarlos aquí. */
  submodulos?: { titulo: string; descripcion: string }[]
}

export function ModuloEnConstruccion({
  titulo,
  descripcion,
  icon: Icon = Construction,
  submodulos,
}: ModuloEnConstruccionProps) {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Icon className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              {titulo}
            </h1>
            <p className="text-muted-foreground text-sm">{descripcion}</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
          <CardContent className="p-10 text-center">
            <Construction className="h-16 w-16 mx-auto mb-4 text-primary/60" />
            <h2 className="font-display text-xl font-bold mb-2">
              Módulo en construcción
            </h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              Este módulo está siendo desarrollado y estará disponible
              próximamente. Los datos registrados en otros módulos (Obras,
              Objetos de Obra, Configuración) ya se están almacenando y
              estarán listos para usarse aquí cuando se habilite.
            </p>
          </CardContent>
        </Card>
      </motion.div>

      {submodulos && submodulos.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {submodulos.map((sub, idx) => (
            <Card key={idx} className="bg-card/50">
              <CardContent className="p-4">
                <h3 className="font-display font-semibold text-sm mb-1">
                  {sub.titulo}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {sub.descripcion}
                </p>
              </CardContent>
            </Card>
          ))}
        </motion.div>
      )}
    </div>
  )
}
