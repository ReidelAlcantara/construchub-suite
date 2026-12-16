// ===================================================================
// RUTA: /gestion/api/obras/[id]/control-obra — FD-2 (F-E.3)
// ===================================================================
// «La pestaña "Presupuesto y Certificaciones" del detalle de obra
// muestra contratado vs certificado, % de ejecución, saldos por
// código RC, alertas al 90 % y tope del concepto 17» (FD-2) — el
// control presupuestario del módulo del inversionista, visible
// DENTRO de la obra de gestión. Lectura directa entre módulos sobre
// la base consolidada: el shell lee las tablas de controlobra
// (obras/partidas/certificaciones/lineas/conceptos) matcheadas por
// número de contrato con cada objeto de la obra de gestión, y agrega
// con el MISMO motor de dominio del paquete del inversionista
// (@suite/modulo-controlobra/dominio — una sola regla de negocio).
// Tras la bandera FD-2; requiere sesión de gestión.
// ===================================================================
import { NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { obtenerPrisma } from '@/lib/db'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import {
  calcularSaldos,
  resumirAlertas,
  UMBRAL_AL_LIMITE_PCT,
} from '@suite/modulo-controlobra/dominio'
import type { Partida, LineaCertificacion } from '@suite/modulo-controlobra/dominio'

export const dynamic = 'force-dynamic'

/** Mapea una partida del almacén shell al tipo del dominio del módulo. */
function aPartida(p: {
  id: string
  obraId: string
  codigo: string
  codigoSuministro: string | null
  descripcion: string
  um: string
  cantidad: { toNumber(): number } | number
  precioUnitario: { toNumber(): number } | number
  importe: { toNumber(): number } | number
  etapa: string | null
  brigada: string | null
  listado: string | null
  createdAt: Date
  updatedAt: Date
  rev: bigint | number
  deleted: number
}): Partida {
  const num = (v: { toNumber(): number } | number) => (typeof v === 'number' ? v : v.toNumber())
  return {
    id: p.id,
    obraId: p.obraId,
    codigo: p.codigo,
    codigoSuministro: p.codigoSuministro ?? undefined,
    descripcion: p.descripcion,
    um: p.um,
    cantidad: num(p.cantidad),
    precioUnitario: num(p.precioUnitario),
    importe: num(p.importe),
    etapa: p.etapa ?? undefined,
    brigada: p.brigada ?? undefined,
    listado: p.listado ?? undefined,
    origen: { tipo: 'contrato' },
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    rev: 1,
    deleted: p.deleted === 0 ? 0 : 1,
  }
}

/** Mapea una línea certificada al tipo del dominio del módulo. */
function aLinea(l: {
  id: string
  certificacionId: string
  obraId: string
  partidaId: string | null
  codigo: string
  codigoSuministro: string | null
  descripcion: string
  um: string | null
  cantidad: { toNumber(): number } | number
  precioUnitario: { toNumber(): number } | number
  importe: { toNumber(): number } | number
  etapa: string | null
  createdAt: Date
}): LineaCertificacion {
  const num = (v: { toNumber(): number } | number) => (typeof v === 'number' ? v : v.toNumber())
  return {
    id: l.id,
    certificacionId: l.certificacionId,
    obraId: l.obraId,
    partidaId: l.partidaId,
    codigo: l.codigo,
    codigoSuministro: l.codigoSuministro ?? undefined,
    descripcion: l.descripcion,
    um: l.um ?? '',
    cantidad: num(l.cantidad),
    precioUnitario: num(l.precioUnitario),
    importe: num(l.importe),
    etapa: l.etapa ?? undefined,
    createdAt: l.createdAt.toISOString(),
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  // Bandera por flujo: FD-2 revertido → 404 (patrón F-E.2).
  if (!fdHabilitado('FD-2')) return flujoRevertido()
  const sesion = await obtenerSesionActual()
  if (!sesion) {
    return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
  }

  try {
    const { id: obraId } = await params

    // 1. La obra de gestión y sus objetos VIVOS del ejercicio activo
    //    (la pestaña pertenece al detalle de obra de gestión).
    const obra = await db.obra.findUnique({
      where: { id: obraId },
      select: {
        id: true,
        nombre: true,
        objetosObra: {
          where: sesion.ejercicioId
            ? { deletedAt: null, ejercicioId: sesion.ejercicioId }
            : { deletedAt: null },
          select: {
            id: true,
            nombre: true,
            numeroContrato: true,
            constructorContratado: true,
          },
        },
      },
    })
    if (!obra) {
      return NextResponse.json({ error: 'Obra no encontrada' }, { status: 404 })
    }

    // 2. Las obras del INVERSIONISTA (tablas controlobra del shell)
    //    vivas, con TODO lo que el motor de saldos necesita.
    const shell = obtenerPrisma()
    const obrasInversor = await shell.obra.findMany({
      where: { deleted: 0 },
      select: {
        id: true,
        nombre: true,
        numeroContrato: true,
        montoContratoCup: true,
        montoSuplementosCup: true,
        partidas: { where: { deleted: 0 } },
        certificaciones: { where: { deleted: 0 }, select: { id: true } },
        conceptosNormativa: { where: { deleted: 0, numero: '17' }, select: { importeCup: true } },
      },
    })

    // 3. Match por número de contrato objeto ↔ obra del inversionista.
    const porContrato = new Map(
      obrasInversor.map((o) => [o.numeroContrato.trim().toLowerCase(), o]),
    )

    const lineasPorObra = new Map<string, LineaCertificacion[]>()
    for (const o of obrasInversor) {
      const lineas = await shell.lineaCertificacion.findMany({
        where: { obraId: o.id },
      })
      lineasPorObra.set(o.id, lineas.map(aLinea))
    }

    // 4. Agregar por objeto con el MISMO motor del inversionista.
    const objetos = []
    for (const obj of obra.objetosObra) {
      const vinculada = porContrato.get(obj.numeroContrato.trim().toLowerCase())
      if (!vinculada) {
        objetos.push({
          objetoId: obj.id,
          nombre: obj.nombre,
          numeroContrato: obj.numeroContrato,
          constructor: obj.constructorContratado,
          vinculada: false as const,
        })
        continue
      }
      const partidas = vinculada.partidas.map(aPartida)
      const lineas = lineasPorObra.get(vinculada.id) ?? []
      const saldos = calcularSaldos(partidas, lineas)
      const alertas = resumirAlertas(saldos)

      // Tope del concepto 17 «Precio del Servicio»: importe presupuestado
      // contra lo efectivamente certificado (sin excederlo).
      const c17 = vinculada.conceptosNormativa.reduce((s, c) => s + c.importeCup.toNumber(), 0)
      const certificadoCup = vinculada.certificaciones.length
        ? (
            await shell.certificacion.aggregate({
              where: { obraId: vinculada.id, deleted: 0 },
              _sum: { montoCup: true },
            })
          )._sum.montoCup?.toNumber() ?? 0
        : 0

      objetos.push({
        objetoId: obj.id,
        nombre: obj.nombre,
        numeroContrato: obj.numeroContrato,
        constructor: obj.constructorContratado,
        vinculada: true as const,
        obraInversorId: vinculada.id,
        contratadoCup:
          vinculada.montoContratoCup.toNumber() + vinculada.montoSuplementosCup.toNumber(),
        certificadoCup,
        saldos: saldos.map((s) => ({
          codigo: s.codigo,
          descripcion: s.descripcion,
          um: s.um,
          etapa: s.etapa ?? null,
          contratado: s.contratado,
          certificadoAcumulado: s.certificadoAcumulado,
          saldoCantidad: s.saldoCantidad,
          importeContratado: s.importeContratado,
          importeCertificado: s.importeCertificado,
          importeSaldo: s.importeSaldo,
          pctEjecutado: Number.isFinite(s.pctEjecutado) ? s.pctEjecutado : 9999,
          estado: s.excedida ? 'excedida' : s.pctEjecutado >= UMBRAL_AL_LIMITE_PCT ? 'al-limite' : 'saldo',
        })),
        alertas: {
          excedidas: alertas.excedidas.length,
          alLimite: alertas.alLimite.length,
          pendienteAlLimiteCUP: alertas.pendienteAlLimiteCUP,
        },
        concepto17: {
          presupuestoCup: c17,
          certificadoCup,
          sobregiroCup: Math.max(0, certificadoCup - c17),
        },
      })
    }

    // 5. Agregados de la obra: lo ya certificado no debe superar lo
    //    contratado (resumen de la pestaña).
    const vinculados = objetos.filter((o) => o.vinculada)
    return NextResponse.json({
      obraId: obra.id,
      nombre: obra.nombre,
      fd: 'FD-2',
      umbralAlLimitePct: UMBRAL_AL_LIMITE_PCT,
      objetos,
      resumen: {
        objetosVinculados: vinculados.length,
        contratadoCup: vinculados.reduce((s, o) => s + o.contratadoCup, 0),
        certificadoCup: vinculados.reduce((s, o) => s + o.certificadoCup, 0),
        excedidas: vinculados.reduce((s, o) => s + o.alertas.excedidas, 0),
        alLimite: vinculados.reduce((s, o) => s + o.alertas.alLimite, 0),
      },
    })
  } catch (error) {
    console.error('[FD-2] Error al consolidar el control de obra:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
