// ===================================================================
// SEED de E2E del shell (F-D.3): un usuario de plataforma con
// correo+contraseña (el alta real es administrativa desde
// ConstrucHub — PATCH /api/usuarios/[id] con credencialesPlataforma).
// Corre con bun: DATABASE_URL=… bun run e2e/seed.ts
// ===================================================================
import { hashPassword } from 'better-auth/crypto'
import { obtenerPrisma } from '../src/lib/db'

export const CORREO_E2E = 'panel@construchub.cu'
export const CONTRASENA_E2E = 'ClaveE2E-2026-panel'

async function main() {
  const db = obtenerPrisma()
  const id = 'plataforma-e2e-usuario'

  // Re-siembra idempotente: fuera lo previo y crear de nuevo.
  await db.session.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.account.deleteMany({ where: { userId: id } }).catch(() => {})
  await db.user.deleteMany({ where: { id } }).catch(() => {})
  await db.user.deleteMany({ where: { email: CORREO_E2E } }).catch(() => {})

  const hash = await hashPassword(CONTRASENA_E2E)
  await db.user.create({
    data: {
      id,
      name: 'Jefa de Plataforma',
      email: CORREO_E2E,
      emailVerified: true,
      rol: 'ADMIN',
      activo: true,
    },
  })
  await db.account.create({
    data: {
      id: 'plataforma-e2e-cuenta',
      userId: id,
      accountId: id,
      providerId: 'credential',
      password: hash,
    },
  })
  console.log(`[e2e-seed] usuario de plataforma: ${CORREO_E2E}`)
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('[e2e-seed] FALLÓ:', e)
    process.exit(1)
  })
