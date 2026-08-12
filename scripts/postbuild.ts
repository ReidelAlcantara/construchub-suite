// ===================================================================
// POSTBUILD: registra la versión de la app en la BD
// ===================================================================
// Se ejecuta después de `next build` para registrar la nueva versión
// en la tabla AppVersion. Esto permite que la app detecte cuando
// hay una nueva versión disponible y muestre el diálogo de actualización.
// ===================================================================

import { config } from 'dotenv'
config({ path: '.env.local', override: true })
config({ path: '.env', override: true })

import { db } from '../src/lib/db'

async function main() {
  // Generar versión basada en timestamp
  const fecha = new Date()
  const version = `${fecha.getFullYear()}.${fecha.getMonth() + 1}.${fecha.getDate()}.${fecha.getHours()}${fecha.getMinutes()}`

  console.log(`📦 Registrando versión ${version}...`)

  try {
    await db.appVersion.create({
      data: {
        version,
        commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      },
    })
    console.log(`✅ Versión ${version} registrada`)
  } catch (error) {
    // Si la versión ya existe (mismo minuto), no es error crítico
    console.log(`ℹ️  Versión ${version} ya registrada o error:`, error)
  }

  await db.$disconnect()
}

main()
