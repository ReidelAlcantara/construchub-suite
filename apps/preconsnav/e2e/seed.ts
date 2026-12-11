// ===================================================================
// SEED de E2E — delta PRECONS III sobre la base empaquetada (F-B.8)
// ===================================================================
// El cliente trae la base COMPLETA v39 empaquetada (public/data/
// precons.json) y solo pide los DELTAS desde esa versión: el seed va en
// versionBase 40 para que /api/sync la entregue como novedad real (con
// versionBase ≤ 39 el cliente la ignoraría — "al-día").
//
// Idempotente: borra la marca E2E anterior antes de sembrar (la BD de
// CI nace vacía; esto es para re-ejecutarlo en local sin ensuciar).
//
//   DATABASE_URL=… pnpm run e2e:setup
// ===================================================================

import { obtenerPrisma } from '../src/lib/servidor/db'

const V = 40 // delta sobre la v39 empaquetada

async function main() {
  const prisma = obtenerPrisma()

  // Limpiar marcas de seeds E2E anteriores.
  await prisma.versionBase.deleteMany({ where: { sha256: { startsWith: 'e2e-' } } })
  await prisma.renglon.deleteMany({ where: { codigo: '426083' } })
  await prisma.subGrupo.deleteMany({ where: { codigo: '4260' } })
  await prisma.grupo.deleteMany({ where: { codigo: '426' } })
  await prisma.sobreGrupo.deleteMany({ where: { codigo: '42' } })

  await prisma.sobreGrupo.create({
    data: {
      codigo: '42',
    descripcion: 'PLANTA EXTERIOR E2E',
    orden: 42,
      versionBase: V,
      activo: true,
    },
  })
  await prisma.grupo.create({
    data: {
      codigo: '426',
    descripcion: 'EMPATES DE CABLES AEREOS E2E',
    sobreGrupoId: '42',
      versionBase: V,
      activo: true,
    },
  })
  await prisma.subGrupo.create({
    data: {
      codigo: '4260',
    descripcion: 'DERECHO DE POLIETILENO E2E',
    grupoId: '426',
      versionBase: V,
      activo: true,
    },
  })
  await prisma.renglon.create({
    data: {
      codigo: '426083',
    descripcion: 'DE 600 PARES CON CABLE DE 400 PARES (E2E)',
    unidad: 'km',
    total: 12345.6789,
    sinMat: 2345.6789,
    mat: 9000,
    mo: 1500,
    eq: 845.6789,
    peso: 123.45,
      subGrupoId: '4260',
      versionBase: V,
      activo: true,
    },
  })
  await prisma.versionBase.create({
    data: {
      version: V,
    fecha: new Date(),
    descripcion: 'Delta de E2E (v40 sobre la v39 empaquetada)',
      sha256: `e2e-sha256-${V}`,
    },
  })

  console.log(`[e2e-seed] delta v${V} sembrado: 42/426/4260/426083`)
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('[e2e-seed] FALLÓ:', e)
    process.exit(1)
  })
