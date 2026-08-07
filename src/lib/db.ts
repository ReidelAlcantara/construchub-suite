// ===================================================================
// CLIENTE PRISMA - Singleton
// ===================================================================
// Carga explícitamente las variables de entorno desde .env / .env.local
// con override=true para que las URLs del proyecto tengan prioridad
// sobre las variables del sistema (útil en entornos sandbox).
// En producción (Vercel), las variables se configuran en el dashboard.
// ===================================================================

import { config } from 'dotenv'
import { PrismaClient } from '@prisma/client'

// Cargar .env.local si existe, sino .env. Override=true para que
// las variables del archivo tengan prioridad sobre las del sistema.
config({ path: '.env.local', override: true })
config({ path: '.env', override: true })

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
