// ===================================================================
// RUTA: /gestion/api/obras/[id]/escenario-precios — FD-11 (F-E.5)
// ===================================================================
// «Recálculo de presupuestos a precios de otra VersionBase para
// simular suplementos y reajustes (what-if)» (FD-11): el escenario
// recalcula las partidas del inversionista (match por número de
// contrato, lectura directa entre módulos) contra los precios
// OFICIALES VIGENTES de la base PRECONS — el reajuste a la base
// actual — y muestra qué partidas cambian, en cuánto y el efecto
// total sobre el presupuesto del contrato. Es un cálculo EFÍMERO:
// nada se persiste ni se encola; el inversionista decide si el
// delta justifica un suplemento formal.
// Tras la bandera FD-11; sesión de gestión obligatoria.
// ===================================================================
import { NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerPrisma } from '@/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import { preciosOficiales, versionBaseVigente, versionesBase } from '@/infraestructura/precons'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!fdHabilitado('FD-11')) return flujoRevertido()
  const sesion = await obtenerSesionActual()
  if (!sesion || !sesion.ejercicioId) {
    return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
  }

  try {
    const { id: obraId } = await params

    const obra = await db.obra.findUnique({
      where: { id: obraId },
      select: {
        id: true,
        nombre: true,
        deletedAt: true,
        objetosObra: {
          where: { deletedAt: null, ejercicioId: sesion.ejercicioId },
          select: { id: true, nombre: true, numeroContrato: true },
        },
      },
    })
    if (!obra || obra.deletedAt) {
      return NextResponse.json({ error: 'Obra no encontrada' }, { status: 404 })
    }

    // Obras del inversionista vivas, matcheadas por número de contrato.
    const shell = obtenerPrisma()
    const inversor = await shell.obra.findMany({
      where: { deleted: 0 },
      select: { id: true, numeroContrato: true, partidas: { where: { deleted: 0 } } },
    })
    const porContrato = new Map(inversor.map((o) => [o.numeroContrato.trim().toLowerCase(), o]))

    // Los precios oficiales VIGENTES de todos los códigos involucrados.
    const codigos = [
      ...new Set(
        inversor.flatMap((o) => o.partidas.map((p) => p.codigo)).filter(Boolean),
      ),
    ]
    const precios = new Map((await preciosOficiales(codigos)).map((p) => [p.codigo, p]))
    const vigente = await versionBaseVigente()
    const versiones = await versionesBase()

    const objetos = []
    let totalOriginal = 0
    let totalNuevo = 0
    let nAfectadas = 0
    let nSinOficial = 0

    for (const obj of obra.objetosObra) {
      const vinculada = porContrato.get(obj.numeroContrato.trim().toLowerCase())
      if (!vinculada) continue
      const filas = []
      let objOriginal = 0
      let objNuevo = 0
      for (const p of vinculada.partidas) {
        const oficial = precios.get(p.codigo)
        const cantidad = Number(p.cantidad)
        const precioOriginal = Number(p.precioUnitario)
        const importeOriginal = Number(p.importe)
        if (!oficial) {
          nSinOficial++
          continue // suministros o códigos fuera de la base: no se recalculan
        }
        const importeNuevo = cantidad * oficial.precio
        const delta = oficial.precio - precioOriginal
        objOriginal += importeOriginal
        objNuevo += importeNuevo
        if (Math.abs(delta) > 1e-9) nAfectadas++
        filas.push({
          codigo: p.codigo,
          descripcion: p.descripcion,
          um: p.um,
          cantidad,
          precioOriginal,
          precioOficial: oficial.precio,
          delta,
          importeOriginal,
          importeNuevo,
          deltaImporte: importeNuevo - importeOriginal,
          versionBasePrecio: oficial.versionBase,
        })
      }
      totalOriginal += objOriginal
      totalNuevo += objNuevo
      objetos.push({
        objetoId: obj.id,
        nombre: obj.nombre,
        numeroContrato: obj.numeroContrato,
        contratadoCup: objOriginal,
        recalculadoCup: objNuevo,
        filas: filas.sort((a, b) => Math.abs(b.deltaImporte) - Math.abs(a.deltaImporte)),
      })
    }

    const deltaTotal = totalNuevo - totalOriginal
    return NextResponse.json({
      obraId: obra.id,
      nombre: obra.nombre,
      fd: 'FD-11',
      versionVigente: vigente,
      versiones,
      objetos,
      resumen: {
        totalOriginalCup: totalOriginal,
        totalNuevoCup: totalNuevo,
        deltaCup: deltaTotal,
        deltaPct: totalOriginal > 0 ? (deltaTotal / totalOriginal) * 100 : 0,
        partidasAfectadas: nAfectadas,
        partidasSinOficial: nSinOficial,
      },
    })
  } catch (error) {
    console.error('[FD-11] Error al calcular el escenario de precios:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
