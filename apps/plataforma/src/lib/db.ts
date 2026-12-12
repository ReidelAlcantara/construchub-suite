// ===================================================================
// CLIENTE PRISMA DEL SHELL — singleton
// ===================================================================
// Identidad de plataforma (F-D.1) sobre la base de ConstrucHub durante
// la transición (hasta la consolidación de F-D.6): HTTPS Neon en
// producción, TCP en dev/E2E — el patrón de las tres apps.
// ===================================================================

import { PrismaNeonHttp } from '@prisma/adapter-neon'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

const globalConPrisma = globalThis as unknown as { prismaPlataforma?: PrismaClient }

/** Devuelve el cliente Prisma compartido (singleton por proceso). */
export function obtenerPrisma(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL: configurar en Vercel (o .env en desarrollo).')
  }
  if (!globalConPrisma.prismaPlataforma) {
    const url = process.env.DATABASE_URL
    const adapter = url.includes('neon.tech')
      ? new PrismaNeonHttp(url, { arrayMode: false, fullResults: false })
      : new PrismaPg({ connectionString: url })
    globalConPrisma.prismaPlataforma = new PrismaClient({ adapter })
  }
  return globalConPrisma.prismaPlataforma
}
