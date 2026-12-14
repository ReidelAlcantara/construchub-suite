// ===================================================================
// COMPONENTE: Sección de Módulos (rediseño futurista)
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import {
  Building2, Wallet, Users, CalendarRange, BarChart3, FileText,
  Package, Calculator, Receipt, Settings, Camera, FolderOpen,
  type LucideIcon,
} from 'lucide-react'

interface Modulo {
  id: string
  titulo: string
  descripcion: string
  icon: LucideIcon
  estado: 'disponible' | 'proximo'
}

const MODULOS: Modulo[] = [
  { id: 'obras', titulo: 'Obras y Objetos', descripcion: 'Gestión completa de obras y sus objetos con valores financieros, constructores y entidad inversionista con NIT.', icon: Building2, estado: 'disponible' },
  { id: 'almacen', titulo: 'Almacén', descripcion: 'Vales de salida, ofertas y facturas comerciales en cascada. Adjuntos de escaneos PDF en Cloudinary.', icon: Package, estado: 'disponible' },
  { id: 'presupuestos', titulo: 'Presupuestos', descripcion: 'Control de presupuestos y certificaciones organizadas por mes, con factor global configurable.', icon: Calculator, estado: 'disponible' },
  { id: 'facturas', titulo: 'Facturas de Servicio', descripcion: '7 categorías (Alimentación, Alojamiento, TaxiCuba, Transcargo, EPROB, Materiales, Escambray) con adjuntos.', icon: Receipt, estado: 'disponible' },
  { id: 'expedientes', titulo: 'Expedientes', descripcion: 'Documentación completa de cada obra con tipos personalizados y descripciones.', icon: FolderOpen, estado: 'disponible' },
  { id: 'configuracion', titulo: 'Configuración', descripcion: 'Listas desplegables (constructores, clientes, personas, servicios) con NIT para empresas.', icon: Settings, estado: 'disponible' },
  { id: 'usuarios', titulo: 'Usuarios', descripcion: 'Gestión de usuarios con roles (Dueño, Administrador, Usuario) y PINs hasheados con bcrypt.', icon: Users, estado: 'disponible' },
  { id: 'ejercicios', titulo: 'Ejercicios Contables', descripcion: 'Aislamiento de datos por año. Activar, cerrar y reabrir ejercicios.', icon: CalendarRange, estado: 'disponible' },
  { id: 'informes', titulo: 'Informes', descripcion: 'Reportes e indicadores avanzados de obras y certificaciones.', icon: BarChart3, estado: 'proximo' },
  { id: 'fotos', titulo: 'Fotos de Obras', descripcion: 'Galería fotográfica del avance de las obras en el tiempo.', icon: Camera, estado: 'proximo' },
]

export function ModulosSection() {
  return (
    <section className="relative py-24" id="modulos">
      {/* Fondo decorativo */}
      <div className="absolute inset-0 bg-dots opacity-30" aria-hidden />

      <div className="relative mx-auto max-w-7xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto mb-16"
        >
          <div className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs font-medium text-primary mb-6">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
            Arquitectura modular
          </div>
          <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            Módulos <span className="text-gradient-neon">integrados</span>
          </h2>
          <p className="text-lg text-muted-foreground/80 font-light">
            8 módulos activos listos para producción. Cada uno trabaja de forma
            autónoma y se conecta con los demás. Aislamiento de datos por
            ejercicio contable transversal.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {MODULOS.map((modulo, idx) => {
            const Icon = modulo.icon
            return (
              <motion.div
                key={modulo.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.06 }}
                className="group relative rounded-2xl glass border-glow p-6 hover:bg-card/60 transition-all duration-300"
              >
                {/* Glow decorativo en hover */}
                <div className="absolute -inset-px rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                  style={{
                    background: 'radial-gradient(400px circle at 50% 0%, oklch(0.78 0.18 195 / 0.06), transparent 70%)',
                  }}
                />

                <div className="relative flex items-start justify-between mb-4">
                  <div className="h-12 w-12 rounded-xl glass-strong flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  {modulo.estado === 'proximo' ? (
                    <span className="text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full glass text-muted-foreground/60">
                      Próximamente
                    </span>
                  ) : (
                    <span className="text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-accent/10 text-accent border border-accent/20">
                      Activo
                    </span>
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold mb-2">
                  {modulo.titulo}
                </h3>
                <p className="text-sm text-muted-foreground/70 leading-relaxed">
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
