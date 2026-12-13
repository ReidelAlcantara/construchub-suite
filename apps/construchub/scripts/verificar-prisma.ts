// ===================================================================
// VERIFICACIÓN DE HUMO DEL CLIENTE PRISMA — F-D.5(a)
// ===================================================================
// Corre el cliente REAL de la app (src/lib/db → adapter por URL) contra
// cualquier DATABASE_URL y ejercita lo que F-D.5(a) cambia: las TABLAS
// FÍSICAS de los esquemas consolidados (negocio en "construchub",
// identidad plataforma_user… en "auth"), con lectura de enums y
// escritura/borrado de vuelta completa. Sale 0 si todo cuadra.
//
//   DATABASE_URL=postgresql://… bun run scripts/verificar-prisma.ts
//
// Lo usa el ensayo local de F-D.5(a) (clúster PG propio, patrón F-D.6)
// contra la base con forma consolidada y contra la base nueva del E2E.
// ===================================================================
import { db } from '../src/lib/db'

function abortar(msj: string): never {
  console.error(`FALLO: ${msj}`)
  process.exit(1)
}

async function main() {
  // ── Lecturas: negocio (construchub) + identidad (auth) ──────────
  const usuarios = await db.usuario.findMany({ select: { nombre: true, rol: true } })
  const obras = await db.obra.count()
  const versiones = await db.appVersion.count()
  const plataforma = await db.user.count()
  console.log(`usuarios=${usuarios.length} obras=${obras} appVersion=${versiones} plataforma_user=${plataforma}`)
  if (usuarios.length === 0) abortar('sin usuarios: el cliente no lee construchub.Usuario')
  // El enum RolUsuario viaja calificado al esquema construchub.
  const roles = usuarios.map((u) => u.rol).join(',')
  console.log(`roles_leidos=${roles}`)

  // ── Escritura en negocio: crear→leer→borrar un Usuario (enum incluido) ──
  const sel = { nombre: 'Ensayo F-D.5(a)', pinHash: 'hash-de-ensayo' } as const
  const creado = await db.usuario.create({ data: { ...sel, rol: 'ADMINISTRADOR' } })
  const releido = await db.usuario.findUnique({ where: { id: creado.id } })
  if (!releido || releido.rol !== 'ADMINISTRADOR' || releido.nombre !== sel.nombre)
    abortar('escritura/lectura de construchub.Usuario no cuadra')
  await db.usuario.delete({ where: { id: creado.id } })
  console.log('escritura_negocio=ok (create+read+delete con enum RolUsuario)')

  // ── Escritura en identidad: plataforma_user vive en el esquema auth ──
  const cred = {
    id: 'ensayo-fd5a',
    name: 'Ensayo F-D.5(a)',
    email: 'ensayo-fd5a@construchub.cu',
    emailVerified: false,
  }
  await db.user.create({ data: cred })
  const espejo = await db.user.findUnique({ where: { id: cred.id } })
  if (!espejo || espejo.email !== cred.email) abortar('escritura/lectura de auth.plataforma_user no cuadra')
  await db.user.delete({ where: { id: cred.id } })
  console.log('escritura_identidad=ok (plataforma_user en esquema auth)')

  console.log('HUMO OK')
  await db.$disconnect?.()
}

main().catch((e) => {
  console.error('FALLO:', e instanceof Error ? e.message : e)
  process.exit(1)
})
