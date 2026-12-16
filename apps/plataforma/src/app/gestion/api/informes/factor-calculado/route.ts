// ===================================================================
// API ROUTE: /api/informes/factor-calculado
// ===================================================================
// Informe exclusivo para Dueño con los valores calculados del factor
// por certificación y por constructor.
//
// Devuelve:
//   - Lista de certificaciones PENDIENTES de pago con factor aplicado
//   - Lista de certificaciones PAGADAS con factor aplicado
//   - Agrupado por constructor con subtotales (pendientes + pagadas)
//   - Total general pendiente + total general pagado
//   - Resumen de factores globales y personalizados
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

interface CertProcesada {
  id: string
  fecha: string
  mes: string
  obraNombre: string
  objetoNombre: string
  constructorNombre: string
  numeroFactura: string | null
  valorCertificado: number
  descuentoMateriales: number
  totalFactura: number
  factor: number
  factorOrigen: 'global' | 'constructor'
  valorCalculado: number
}

interface GrupoConstructor {
  constructorNombre: string
  cantidadCertificaciones: number
  totalFacturado: number
  totalCalculado: number
  factor: number | null
  factorOrigen: 'global' | 'constructor' | 'mixto'
  certificaciones: CertProcesada[]
}

type CertificacionConRelaciones = Awaited<
  ReturnType<typeof db.certificacionObra.findMany<{
    include: {
      obra: { select: { id: true; nombre: true } }
      objetoObra: {
        select: {
          id: true
          nombre: true
          constructorContratado: true
        }
      }
      constructorItem: { select: { id: true; nombre: true } }
    }
  }>>
>[number]

async function procesarCertificaciones(
  certificaciones: CertificacionConRelaciones[],
  mapConstructoresFactor: Map<string, { nombre: string; factor: number }>,
): Promise<CertProcesada[]> {
  return certificaciones.map((c) => {
    const valorCert = Number(c.valorCertificado)
    const descuento = Number(c.descuentoMateriales)
    const totalFactura = valorCert - descuento
    const factor = Number(c.factor)
    const valorCalculado = totalFactura * (factor / 100)

    const constructorNombre =
      c.constructorItem?.nombre ??
      c.objetoObra?.constructorContratado ??
      'Sin constructor'
    const constructorFactor = mapConstructoresFactor.get(constructorNombre)
    const factorOrigen: 'global' | 'constructor' =
      constructorFactor && constructorFactor.factor === factor
        ? 'constructor'
        : 'global'

    return {
      id: c.id,
      fecha: c.fecha.toISOString(),
      mes: c.mes,
      obraNombre: c.obra?.nombre ?? '—',
      objetoNombre: c.objetoObra?.nombre ?? '—',
      constructorNombre,
      numeroFactura: c.numeroFactura,
      valorCertificado: valorCert,
      descuentoMateriales: descuento,
      totalFactura,
      factor,
      factorOrigen,
      valorCalculado,
    }
  })
}

function agruparPorConstructor(
  certs: CertProcesada[],
): GrupoConstructor[] {
  const map = new Map<string, GrupoConstructor>()
  for (const cert of certs) {
    const key = cert.constructorNombre
    if (!map.has(key)) {
      map.set(key, {
        constructorNombre: key,
        cantidadCertificaciones: 0,
        totalFacturado: 0,
        totalCalculado: 0,
        factor: null,
        factorOrigen: cert.factorOrigen,
        certificaciones: [],
      })
    }
    const grupo = map.get(key)!
    grupo.cantidadCertificaciones++
    grupo.totalFacturado += cert.totalFactura
    grupo.totalCalculado += cert.valorCalculado
    grupo.certificaciones.push(cert)
    if (grupo.factor !== null && grupo.factor !== cert.factor) {
      grupo.factorOrigen = 'mixto'
    }
    if (grupo.factor === null) {
      grupo.factor = cert.factor
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.totalCalculado - a.totalCalculado,
  )
}

export async function GET(_request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin sesión o ejercicio activo' },
        { status: 400 },
      )
    }

    // Solo Dueño puede ver este informe
    if (sesion.rol !== 'DUEÑO') {
      return NextResponse.json(
        { error: 'Acceso restringido. Solo el Dueño puede ver este informe.' },
        { status: 403 },
      )
    }

    const ejercicioId = sesion.ejercicioId

    // === Consultas paralelas: pendientes + pagadas + factores ===
    const [pendientes, pagadas, factorGlobalItem, constructoresConFactor] =
      await Promise.all([
        db.certificacionObra.findMany({
          where: {
            ejercicioId,
            estado: { not: 'ANULADO' },
            factor: { not: null },
            pagada: false,
          },
          orderBy: { fecha: 'asc' },
          include: {
            obra: { select: { id: true, nombre: true } },
            objetoObra: {
              select: {
                id: true,
                nombre: true,
                constructorContratado: true,
              },
            },
            constructorItem: { select: { id: true, nombre: true } },
          },
        }),
        db.certificacionObra.findMany({
          where: {
            ejercicioId,
            estado: { not: 'ANULADO' },
            factor: { not: null },
            pagada: true,
          },
          orderBy: { fecha: 'asc' },
          include: {
            obra: { select: { id: true, nombre: true } },
            objetoObra: {
              select: {
                id: true,
                nombre: true,
                constructorContratado: true,
              },
            },
            constructorItem: { select: { id: true, nombre: true } },
          },
        }),
        db.configuracionItem.findFirst({
          where: { tipo: 'FACTOR_CERTIFICACION', activo: true, OR: [{ ejercicioId }, { ejercicioId: null }] },
        }),
        db.configuracionItem.findMany({
          where: {
            tipo: 'CONSTRUCTOR',
            ejercicioId,
            activo: true,
            factor: { not: null },
          },
          select: { id: true, nombre: true, factor: true },
        }),
      ])

    const factorGlobal = factorGlobalItem
      ? parseFloat(factorGlobalItem.nombre)
      : null

    const mapConstructoresFactor = new Map<
      string,
      { nombre: string; factor: number }
    >()
    for (const c of constructoresConFactor) {
      mapConstructoresFactor.set(c.nombre, {
        nombre: c.nombre,
        factor: Number(c.factor),
      })
    }

    // === Procesar pendientes y pagadas ===
    const pendientesProcesadas = await procesarCertificaciones(
      pendientes,
      mapConstructoresFactor,
    )
    const pagadasProcesadas = await procesarCertificaciones(
      pagadas,
      mapConstructoresFactor,
    )

    // === Agrupar por constructor (separado por estado) ===
    const porConstructorPendientes = agruparPorConstructor(pendientesProcesadas)
    const porConstructorPagadas = agruparPorConstructor(pagadasProcesadas)

    // === Totales pendientes ===
    const totalPendienteCalculado = pendientesProcesadas.reduce(
      (s, c) => s + c.valorCalculado,
      0,
    )
    const totalPendienteFacturado = pendientesProcesadas.reduce(
      (s, c) => s + c.totalFactura,
      0,
    )
    const cantidadPendientes = pendientesProcesadas.length

    // === Totales pagadas ===
    const totalPagadoCalculado = pagadasProcesadas.reduce(
      (s, c) => s + c.valorCalculado,
      0,
    )
    const totalPagadoFacturado = pagadasProcesadas.reduce(
      (s, c) => s + c.totalFactura,
      0,
    )
    const cantidadPagadas = pagadasProcesadas.length

    // === Totales combinados ===
    const todas = [...pendientesProcesadas, ...pagadasProcesadas]
    const totalGeneralCalculado = todas.reduce(
      (s, c) => s + c.valorCalculado,
      0,
    )
    const totalGeneralFacturado = todas.reduce(
      (s, c) => s + c.totalFactura,
      0,
    )
    const cantidadCertificaciones = todas.length
    const cantidadConstructores = new Set(
      todas.map((c) => c.constructorNombre),
    ).size

    return NextResponse.json({
      ejercicio: {
        id: ejercicioId,
        anio: sesion.ejercicioAnio,
      },
      factorGlobal,
      // === Pendientes de pago ===
      pendientes: {
        certificaciones: pendientesProcesadas,
        porConstructor: porConstructorPendientes,
        totales: {
          cantidad: cantidadPendientes,
          totalFacturado: totalPendienteFacturado,
          totalCalculado: totalPendienteCalculado,
          cantidadConstructores: porConstructorPendientes.length,
        },
      },
      // === Pagadas ===
      pagadas: {
        certificaciones: pagadasProcesadas,
        porConstructor: porConstructorPagadas,
        totales: {
          cantidad: cantidadPagadas,
          totalFacturado: totalPagadoFacturado,
          totalCalculado: totalPagadoCalculado,
          cantidadConstructores: porConstructorPagadas.length,
        },
      },
      // === Totales generales (pendientes + pagadas) ===
      totales: {
        cantidadCertificaciones,
        cantidadConstructores,
        totalGeneralFacturado,
        totalGeneralCalculado,
        totalPendienteCalculado,
        totalPagadoCalculado,
      },
      resumenFactores: {
        global: factorGlobal,
        constructoresPersonalizados: constructoresConFactor.map((c) => ({
          nombre: c.nombre,
          factor: Number(c.factor),
        })),
      },
    })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al generar informe'
    console.error('[API] Error en informe factor calculado:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
