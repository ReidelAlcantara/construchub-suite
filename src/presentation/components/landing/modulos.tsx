// ===================================================================
// COMPONENTE: Sección de Módulos
// ===================================================================
// Muestra las tarjetas de los módulos de ConstrucHub. Esta sección
// se irá ampliando a medida que se desarrollen nuevos módulos.
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import {
  Building2,
  Wallet,
  Users,
  CalendarRange,
  BarChart3,
  FileText,
  type LucideIcon,
} from 'lucide-react'

interface Modulo {
  id: string
  titulo: string
  descripcion: string
  icon: LucideIcon
  estado: 'disponible' | 'proximo'
}

// Catálogo de módulos. Los marcados como "proximo" se mostrarán
// atenuados para indicar que están en desarrollo.
const MODULOS: Modulo[] = [
  {
    id: 'obras',
    titulo: 'Gestión de Obras',
    descripcion:
      'Administra obras del sector turístico con su ubicación, responsables y estado. Aísla datos por ejercicio contable.',
    icon: Building2,
    estado: 'disponible',
  },
  {
    id: 'movimientos',
    titulo: 'Movimientos Financieros',
    descripcion:
      'Registra ingresos, gastos, asignaciones y ajustes. Cada movimiento se asocia a un ejercicio y una obra.',
    icon: Wallet,
    estado: 'disponible',
  },
  {
    id: 'usuarios',
    titulo: 'Gestión de Usuarios',
    descripcion:
      'Panel administrativo para crear usuarios, asignar roles y PINs. Tres roles: Dueño, Administrador y Usuario.',
    icon: Users,
    estado: 'disponible',
  },
  {
    id: 'ejercicios',
    titulo: 'Ejercicios Contables',
    descripcion:
      'Aislamiento estricto de datos por años. Crea, activa y cierra ejercicios sin mezclar información.',
    icon: CalendarRange,
    estado: 'disponible',
  },
  {
    id: 'reportes',
    titulo: 'Reportes e Indicadores',
    descripcion:
      'Dashboards con KPIs del sector construcción turístico: avance de obras, presupuesto ejecutado, eficiencia.',
    icon: BarChart3,
    estado: 'proximo',
  },
  {
    id: 'documentos',
    titulo: 'Documentos y Adjuntos',
    descripcion:
      'Almacena planos, contratos y facturas en Vercel Blob. Asociación directa con obras y movimientos.',
    icon: FileText,
    estado: 'proximo',
  },
]

export function ModulosSection() {
  return (
    <section className="relative py-24" id="modulos">
      <div className="mx-auto max-w-7xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto mb-16"
        >
          <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            Módulos integrados para tu operación
          </h2>
          <p className="text-lg text-muted-foreground">
            Cada módulo está diseñado para trabajar de forma autónoma y
            conectarse con los demás. El aislamiento de datos por ejercicio
            contable es transversal a toda la plataforma.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {MODULOS.map((modulo, idx) => {
            const Icon = modulo.icon
            return (
              <motion.div
                key={modulo.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.08 }}
                className="group relative rounded-2xl border border-border bg-card/50 backdrop-blur-sm p-6 hover:border-primary/50 hover:bg-card transition-all duration-300"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  {modulo.estado === 'proximo' && (
                    <span className="text-[10px] uppercase tracking-wider px-2 py-1 rounded-full bg-muted text-muted-foreground border border-border">
                      Próximamente
                    </span>
                  )}
                </div>
                <h3 className="font-display text-xl font-semibold mb-2">
                  {modulo.titulo}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {modulo.descripcion}
                </p>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
