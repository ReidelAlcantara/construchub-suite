// ===================================================================
// COMPONENTE: Sección "Por qué ConstrucHub"
// ===================================================================
// Destaca los diferenciales de la plataforma: aislamiento de datos,
// roles, PWA, despliegue en Vercel + Neon.
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import {
  ShieldCheck,
  CalendarRange,
  Smartphone,
  Cloud,
  Lock,
  Layers,
} from 'lucide-react'

const DIFERENCIALES = [
  {
    icon: CalendarRange,
    titulo: 'Aislamiento por ejercicio contable',
    descripcion:
      'Los datos de cada año fiscal se mantienen separados. Nunca se mezclarán registros de ejercicios anteriores con el actual.',
  },
  {
    icon: ShieldCheck,
    titulo: 'Roles y permisos',
    descripcion:
      'Tres roles claros: Dueño (acceso total), Administrador (gestión operativa) y Usuario (solo sus datos).',
  },
  {
    icon: Lock,
    titulo: 'PIN hasheado con bcrypt',
    descripcion:
      'Los PINs nunca se almacenan en claro. Usamos bcrypt con salt de 10 rondas y cookies HTTP-only.',
  },
  {
    icon: Smartphone,
    titulo: 'PWA + APK nativa',
    descripcion:
      'Funciona como app web progresiva y puede empaquetarse como APK nativo con Capacitor para Android.',
  },
  {
    icon: Cloud,
    titulo: 'Despliegue escalable',
    descripcion:
      'Montada sobre Vercel + Neon (PostgreSQL serverless) + Vercel Blob. Escala sin configuración adicional.',
  },
  {
    icon: Layers,
    titulo: 'Clean Architecture + MVVM',
    descripcion:
      'Separación estricta de capas: dominio, datos, presentación e infraestructura. Código mantenible y testeable.',
  },
]

export function DiferencialesSection() {
  return (
    <section className="relative py-24 bg-card/30" id="diferenciales">
      <div className="mx-auto max-w-7xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl mb-16"
        >
          <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            Diseñada para el sector
            <br />
            <span className="text-gradient">construcción turística</span>
          </h2>
          <p className="text-lg text-muted-foreground">
            Cada decisión técnica responde a las necesidades reales de gestión
            de obras en el contexto turístico cubano.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-12 gap-y-10">
          {DIFERENCIALES.map((item, idx) => {
            const Icon = item.icon
            return (
              <motion.div
                key={item.titulo}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.05 }}
                className="flex gap-4"
              >
                <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold mb-1">
                    {item.titulo}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.descripcion}
                  </p>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
