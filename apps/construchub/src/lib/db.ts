// ===================================================================
// CLIENTE PRISMA - Singleton
// ===================================================================
// Prisma 7 (F-B.4): el cliente se genera con el generador `prisma-client`
// en src/generated/prisma (ver prisma/schema.prisma) y se instancia con
// el driver HTTP de Neon (@prisma/adapter-neon → PrismaNeonHttp): todas
// las consultas van por HTTPS (fetch), sin sockets ni binarios nativos —
// el patrón recomendado para funciones serverless en Vercel (misma pauta
// que PreconsNav). La conexión la toma de DATABASE_URL (pooled),
// configurada en los secretos del entorno en producción.
//
// Se instancia UNA sola vez por proceso (la función se reutiliza entre
// invocaciones en caliente) y se guarda en globalThis para sobrevivir al
// hot-reload en desarrollo.
// ===================================================================

import { PrismaNeonHttp } from '@prisma/adapter-neon'
import { PrismaClient } from '@/generated/prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaNeonHttp(process.env.DATABASE_URL ?? '', {
      arrayMode: false,
      fullResults: false,
    }),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
