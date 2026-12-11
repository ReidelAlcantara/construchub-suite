/**
 * Cliente Prisma para las funciones /api/sync de Control de Obra (F-B.6).
 *
 * Usa el driver HTTP de Neon (@prisma/adapter-neon → PrismaNeonHttp): todas
 * las consultas van por HTTPS (fetch), sin sockets ni binarios nativos — el
 * mismo patrón serverless de PreconsNav y ConstrucHub. La conexión sale de
 * DATABASE_URL (pooled), configurada en los secretos de Vercel.
 *
 * Se instancia UNA sola vez por proceso (la función se reutiliza entre
 * invocaciones en caliente) y se guarda en globalThis para sobrevivir al
 * hot-reload en desarrollo. Creación perezosa: importar este módulo no
 * conecta ni exige DATABASE_URL (las pruebas de superficie HTTP del
 * endpoint pueden cargar el handler sin base de datos).
 */
import { PrismaNeonHttp } from '@prisma/adapter-neon'
// «.js» explícito: ESM en runtime (el bundle de Vercel emite los archivos
// relativos sin reescribir el especificador).
import { PrismaClient } from '../../generated/prisma/client.js'

const globalConPrisma = globalThis as unknown as { prismaControlObra?: PrismaClient }

/** Devuelve el cliente Prisma compartido (singleton por proceso). */
export function obtenerPrisma(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL: configurar en Vercel (o en .env para desarrollo).')
  }
  if (!globalConPrisma.prismaControlObra) {
    globalConPrisma.prismaControlObra = new PrismaClient({
      adapter: new PrismaNeonHttp(process.env.DATABASE_URL, {
        arrayMode: false,
        fullResults: false,
      }),
    })
  }
  return globalConPrisma.prismaControlObra
}
