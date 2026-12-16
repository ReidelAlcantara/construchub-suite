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
// F-B.8: adapter CONDICIONAL por URL — Neon en producción (HTTPS), y
// postgres normal por TCP (@prisma/adapter-pg) cuando la URL no es de
// Neon: así la app corre por fin contra una BD local (dev) y contra la
// BD de E2E de la CI sin tocar producción. Producción no cambia de
// comportamiento.
//
// Se instancia UNA sola vez por proceso (la función se reutiliza entre
// invocaciones en caliente) y se guarda en globalThis para sobrevivir al
// hot-reload en desarrollo.
// ===================================================================

import { PrismaNeonHttp } from '@prisma/adapter-neon'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma-gestion/client'

const url = process.env.DATABASE_URL ?? ''

// Los hostings de Neon usan *.neon.tech; lo demás (localhost/127.0.0.1,
// contenedor de servicio de la CI) va por TCP estándar.
const adapter = url.includes('neon.tech')
  ? new PrismaNeonHttp(url, { arrayMode: false, fullResults: false })
  : new PrismaPg({ connectionString: url })

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
