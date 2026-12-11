// ===================================================================
// SEED de E2E — usuario fijo para el flujo de sesión (F-B.8)
// ===================================================================
// Migra la BD de E2E (prisma migrate deploy) y asegura un usuario con
// id/nombre/PIN fijos que el spec de sesión usa tanto por UI como por
// API. Corre con bun (mismo patrón que scripts/seed.ts):
//
//   DATABASE_URL=… JWT_SECRET=… pnpm run e2e:setup
// ===================================================================

import { db } from '../src/lib/db'
import { hashearPin } from '../src/infrastructure/auth'

/** Id/nombre/PIN fijos — el spec los usa para no depender del seed real. */
export const USUARIO_E2E_ID = 'e2e-usuario-fijo'
export const USUARIO_E2E_NOMBRE = 'E2E Tester'
export const PIN_E2E = '4321'

async function main() {
  const pinHash = await hashearPin(PIN_E2E)
  // Upsert idempotente: re-seedeable sin ensuciar la BD.
  await db.usuario.upsert({
    where: { id: USUARIO_E2E_ID },
    update: { pinHash, activo: true, rol: 'USUARIO' },
    create: {
      id: USUARIO_E2E_ID,
      nombre: USUARIO_E2E_NOMBRE,
      pinHash,
      rol: 'USUARIO',
      activo: true,
    },
  })
  console.log(`[e2e-seed] usuario sembrado: ${USUARIO_E2E_NOMBRE} (${USUARIO_E2E_ID})`)
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('[e2e-seed] FALLÓ:', e)
    process.exit(1)
  })
