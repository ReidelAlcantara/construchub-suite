// ===================================================================
// TEST: verificación a nivel de TIPOS del fix expedienteObra (SEC-02)
// ===================================================================
// Prueba que el select del fix es válido para el client de Prisma
// generado, y que el select ROTO original efectivamente es un error
// de tipos (por eso el código viejo necesitaba @ts-expect-error).
// Corre con `npx tsc --noEmit scripts/test-tipos-expediente.ts` —
// compila SIN conexión a base de datos.
// ===================================================================

import { PrismaNeonHttp } from '@prisma/adapter-neon'
import { PrismaClient } from '@/generated/prisma/client'

const db = new PrismaClient({ adapter: new PrismaNeonHttp(process.env.DATABASE_URL ?? '', { arrayMode: false, fullResults: false }) })

async function main() {
  // 1) SELECT ROTO (el original): `ejercicioId` NO existe en el
  //    modelo ExpedienteObra → TS2353 'ejercicioId' does not exist
  //    in type 'ExpedienteObraSelect'. El error VISIBLE al compilar
  //    este archivo ES la demostración del bug original.
  const roto = await db.expedienteObra.findUnique({
    where: { id: 'x' },
    // @ts-expect-error — campo inexistente en ExpedienteObra (TS2353):
    // select roto deliberado para demostrar el bug original.
    select: { ejercicioId: true },
  })
  console.log('consulta rota (nunca llega):', roto)

  // 2) SELECT DEL FIX: resuelve el ejercicio vía la relación 1:1 con
  //    ObjetoObra. Compila sin errores → válido para el engine.
  const ok = await db.expedienteObra.findUnique({
    where: { id: 'x' },
    select: { id: true, objetoObra: { select: { ejercicioId: true } } },
  })
  console.log('consulta del fix OK:', JSON.stringify(ok))
}

main()
  .catch(() => process.exit(0))
  .finally(() => db.$disconnect())
