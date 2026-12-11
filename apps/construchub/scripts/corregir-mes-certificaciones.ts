// ===================================================================
// SCRIPT: Corregir el campo 'mes' de certificaciones existentes
// ===================================================================
// Recorre todas las certificaciones y recalcula el campo 'mes' a
// partir de la fecha, usando UTC para evitar errores de zona horaria.
//
// Uso: bun run scripts/corregir-mes-certificaciones.ts
// ===================================================================

import { PrismaNeonHttp } from '@prisma/adapter-neon'
import { PrismaClient } from '@/generated/prisma/client'

const db = new PrismaClient({ adapter: new PrismaNeonHttp(process.env.DATABASE_URL ?? '', { arrayMode: false, fullResults: false }) })

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

function calcularMes(fecha: Date): string {
  return `${MESES[fecha.getUTCMonth()]} ${fecha.getUTCFullYear()}`
}

async function main() {
  console.log('🔍 Buscando certificaciones con mes mal formateado...')

  const certificaciones = await db.certificacionObra.findMany({
    select: { id: true, fecha: true, mes: true },
  })

  console.log(`📊 Total de certificaciones: ${certificaciones.length}`)

  let corregidas = 0
  let yaCorrectas = 0

  for (const cert of certificaciones) {
    const mesCorrecto = calcularMes(cert.fecha)
    if (cert.mes !== mesCorrecto) {
      console.log(`  ❌ ${cert.id}: "${cert.mes}" → "${mesCorrecto}"`)
      await db.certificacionObra.update({
        where: { id: cert.id },
        data: { mes: mesCorrecto },
      })
      corregidas++
    } else {
      yaCorrectas++
    }
  }

  console.log(`\n✅ Proceso completado:`)
  console.log(`  - Corregidas: ${corregidas}`)
  console.log(`  - Ya correctas: ${yaCorrectas}`)
  console.log(`  - Total: ${certificaciones.length}`)
}

main()
  .catch((error) => {
    console.error('❌ Error:', error)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
