/**
 * Cliente Prisma para las API routes (runtime serverless de Vercel).
 *
 * Usa el driver HTTP de Neon (@prisma/adapter-neon → PrismaNeonHttp): todas las
 * consultas van por HTTPS (fetch), sin sockets ni binarios nativos — el patrón
 * recomendado para funciones serverless. La conexión la toma de la variable de
 * entorno DATABASE_URL (pooled) configurada en Vercel.
 *
 * Se instancia UNA sola vez por proceso (la función se reutiliza entre
 * invocaciones en caliente) y se guarda en globalThis para sobrevivir al
 * hot-reload en desarrollo.
 */
import { PrismaNeonHttp } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";

const globalConPrisma = globalThis as unknown as { prismaPreconsNav?: PrismaClient };

/** Devuelve el cliente Prisma compartido (singleton por proceso). */
export function obtenerPrisma(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw new Error("Falta DATABASE_URL: configurar en Vercel (o en .env para desarrollo).");
  }
  if (!globalConPrisma.prismaPreconsNav) {
    globalConPrisma.prismaPreconsNav = new PrismaClient({
      adapter: new PrismaNeonHttp(process.env.DATABASE_URL, {
        arrayMode: false,
        fullResults: false,
      }),
    });
  }
  return globalConPrisma.prismaPreconsNav;
}
