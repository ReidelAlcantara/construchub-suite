// ===================================================================
// SEED DE BASE DE DATOS
// ===================================================================
// Crea el usuario Dueño inicial (Reidel Alcantara, PIN 8504) y el
// ejercicio contable por defecto (2026).
//
// Uso: bun run db:seed
// ===================================================================

import { config } from 'dotenv'
config({ path: '.env.local', override: true })
config({ path: '.env', override: true })

import { db } from '../src/lib/db'
import { hashearPin } from '../src/infrastructure/auth'

async function main() {
  console.log('🌱 Iniciando seed de ConstrucHub...')

  // 1. Crear el ejercicio contable 2026 si no existe.
  const anio = 2026
  let ejercicio = await db.ejercicioContable.findUnique({ where: { anio } })
  if (!ejercicio) {
    ejercicio = await db.ejercicioContable.create({
      data: {
        anio,
        nombre: `Ejercicio ${anio}`,
        activo: true, // El primer ejercicio se activa automáticamente.
      },
    })
    console.log(`✅ Ejercicio contable creado: ${ejercicio.nombre} (activo)`)
  } else {
    console.log(`ℹ️  Ejercicio contable ${anio} ya existe`)
  }

  // 2. Crear al dueño Reidel Alcantara con PIN 8504 si no existe.
  const nombreDueño = 'Reidel Alcantara'
  let dueño = await db.usuario.findUnique({ where: { nombre: nombreDueño } })
  if (!dueño) {
    const pinHash = await hashearPin('8504')
    dueño = await db.usuario.create({
      data: {
        nombre: nombreDueño,
        pinHash,
        rol: 'DUEÑO',
        activo: true,
      },
    })
    console.log(`✅ Dueño creado: ${dueño.nombre} (rol: DUEÑO, PIN: 8504)`)
  } else {
    console.log(`ℹ️  Dueño ${nombreDueño} ya existe`)
  }

  console.log('\n🎉 Seed completado correctamente')
  console.log('   Ejercicio activo:', ejercicio.anio)
  console.log('   Dueño:', dueño.nombre)
}

main()
  .catch((error) => {
    console.error('❌ Error en seed:', error)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
