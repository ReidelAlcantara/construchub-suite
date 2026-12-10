// ===================================================================
// SEED DE BASE DE DATOS
// ===================================================================
// Crea:
// 1. Ejercicios contables 2024, 2025, 2026
// 2. Usuario Dueño (Reidel Alcantara, PIN 8504)
// 3. Función para auto-crear ejercicios futuros
//
// Uso: bun run db:seed
// ===================================================================

import { config } from 'dotenv'
config({ path: '.env.local', override: true })
config({ path: '.env', override: true })

import { db } from '../src/lib/db'
import { hashearPin } from '../src/infrastructure/auth'

// ===================================================================
// FUNCIÓN: Asegurar que existen ejercicios contables desde un año
// inicial hasta el año actual + 1.
// ===================================================================
// Esta función se llama en el seed Y en el login para garantizar
// que siempre existan ejercicios disponibles.
// ===================================================================
export async function asegurarEjercicios(anioInicial: number = 2024) {
  const anioActual = new Date().getFullYear()
  const anioFuturo = anioActual + 1
  const ejercicios: Array<{ id: string; anio: number; activo: boolean }> = []

  for (let anio = anioInicial; anio <= anioFuturo; anio++) {
    let ejercicio = await db.ejercicioContable.findUnique({ where: { anio } })
    if (!ejercicio) {
      const activo = anio === anioActual
      ejercicio = await db.ejercicioContable.create({
        data: {
          anio,
          nombre: `Ejercicio ${anio}`,
          activo,
        },
      })
      console.log(`✅ Ejercicio creado: ${ejercicio.nombre} ${activo ? '(activo)' : ''}`)
    } else {
      console.log(`ℹ️  Ejercicio ${anio} ya existe`)
    }
    ejercicios.push(ejercicio)
  }

  // Asegurar que el año actual esté activo (si no hay ninguno activo).
  const hayActivo = ejercicios.some((e) => e.activo)
  if (!hayActivo) {
    const actual = ejercicios.find((e) => e.anio === anioActual)
    if (actual) {
      await db.ejercicioContable.update({
        where: { id: actual.id },
        data: { activo: true },
      })
      console.log(`✅ Ejercicio ${anioActual} activado automáticamente`)
    }
  }

  return ejercicios
}

async function main() {
  console.log('🌱 Iniciando seed de ConstrucHub...\n')

  // 1. Crear ejercicios contables 2024, 2025, 2026, 2027 (futuro).
  console.log('--- Ejercicios contables ---')
  await asegurarEjercicios(2024)

  // 2. Crear al dueño si no existe.
  // SEC-13: el PIN inicial NUNCA está hardcodeado en el repo.
  // Se toma de la variable de entorno PIN_DUENO; si no está definida
  // se genera uno aleatorio de 6 dígitos que se imprime UNA sola vez.
  console.log('\n--- Usuario Dueño ---')
  const nombreDueño = 'Reidel Alcantara'
  let dueño = await db.usuario.findUnique({ where: { nombre: nombreDueño } })
  if (!dueño) {
    const pinDueño =
      process.env.PIN_DUENO ??
      String(Math.floor(100000 + Math.random() * 900000))
    const pinHash = await hashearPin(pinDueño)
    dueño = await db.usuario.create({
      data: {
        nombre: nombreDueño,
        pinHash,
        rol: 'DUEÑO',
        activo: true,
      },
    })
    if (process.env.PIN_DUENO) {
      console.log(`✅ Dueño creado: ${dueño.nombre} (rol: DUEÑO, PIN: desde PIN_DUENO)`)
    } else {
      console.log(
        `✅ Dueño creado: ${dueño.nombre} (rol: DUEÑO). ` +
        `PIN inicial generado: ${pinDueño} — anótelo y cámbielo en el primer login.`,
      )
    }
  } else {
    console.log(`ℹ️  Dueño ${nombreDueño} ya existe`)
  }

  console.log('\n🎉 Seed completado correctamente')
}

main()
  .catch((error) => {
    console.error('❌ Error en seed:', error)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
