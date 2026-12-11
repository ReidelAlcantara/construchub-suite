// ===================================================================
// TEST: reproduce PrismaClientValidationError for expedienteObra
// ===================================================================
// valida la consulta exacta que hace validarPertenenciaEjercicio
// con modelo 'expedienteObra': select { ejercicioId } sobre un
// modelo que NO tiene esa columna.
// ===================================================================

import { PrismaNeonHttp } from '@prisma/adapter-neon'
import { PrismaClient } from '@/generated/prisma/client'

const db = new PrismaClient({ adapter: new PrismaNeonHttp(process.env.DATABASE_URL ?? '', { arrayMode: false, fullResults: false }) })

async function main() {
  // 1) Consulta ROTA (la que hacía validarPertenenciaEjercicio antes
  //    del fix: select de un campo que NO existe en el modelo)
  try {
    await db.expedienteObra.findUnique({
      where: { id: 'no-existe' },
      // @ts-expect-error — select inválido a propósito: el campo no
      // existe y Prisma lo rechaza en runtime (lo que valida este test).
      select: { ejercicioId: true },
    })
    console.log('❌ INESPERADO: la consulta rota NO lanzó error')
  } catch (error) {
    const nombre = error instanceof Error ? error.constructor.name : 'Error'
    console.log(`✅ REPRODUCIDO [${nombre}]:`, error instanceof Error ? error.message.slice(0, 200) : String(error))
  }

  // 2) Consulta CORREGIDA (resuelve ejercicio vía objetoObra)
  try {
    await db.expedienteObra.findUnique({
      where: { id: 'no-existe' },
      select: { id: true, objetoObra: { select: { ejercicioId: true } } },
    })
    console.log('✅ OK — la consulta corregida pasó la validación del cliente (falló solo por conexión inexistente)')
  } catch (error) {
    const nombre = error instanceof Error ? error.constructor.name : 'Error'
    console.log(`[${nombre}]`, error instanceof Error ? error.message.slice(0, 200) : String(error))
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())