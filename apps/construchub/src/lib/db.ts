// ===================================================================
// CLIENTE PRISMA - Singleton
// ===================================================================
// Next.js carga automáticamente las variables de entorno desde
// .env, .env.local y .env.production según el entorno. NO es
// necesario cargar dotenv manualmente (de hecho, hacerlo puede
// causar orden de inicialización impredecible en serverless).
//
// En producción (Vercel), las variables se configuran en el dashboard.
// ===================================================================

import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
