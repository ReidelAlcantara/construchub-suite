/**
 * Cliente Prisma para las API routes (runtime serverless de Vercel).
 *
 * Usa el driver HTTP de Neon (@prisma/adapter-neon → PrismaNeonHttp): todas las
 * consultas van por HTTPS (fetch), sin sockets ni binarios nativos — el patrón
 * recomendado para funciones serverless. La conexión la toma de la variable de
 * entorno DATABASE_URL (pooled) configurada en Vercel.
 *
 * F-B.8: adapter CONDICIONAL por URL — Neon en producción (HTTPS) y
 * postgres normal por TCP (@prisma/adapter-pg) cuando la URL no es de
 * Neon: así la app corre contra la BD de E2E de la CI (y en dev local)
 * sin tocar producción. Producción no cambia de comportamiento.
 */
import { PrismaNeonHttp } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalConPrisma = globalThis as unknown as { prismaPreconsNav?: PrismaClient };

/** Devuelve el cliente Prisma compartido (singleton por proceso). */
export function obtenerPrisma(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw new Error("Falta DATABASE_URL: configurar en Vercel (o en .env para desarrollo).");
  }
  if (!globalConPrisma.prismaPreconsNav) {
    // Los hostings de Neon usan *.neon.tech; lo demás (localhost,
    // contenedor de servicio de la CI) va por TCP estándar.
    const url = process.env.DATABASE_URL;
    const adapter = url.includes("neon.tech")
      ? new PrismaNeonHttp(url, { arrayMode: false, fullResults: false })
      : new PrismaPg({ connectionString: url });
    globalConPrisma.prismaPreconsNav = new PrismaClient({ adapter });
  }
  return globalConPrisma.prismaPreconsNav;
}
