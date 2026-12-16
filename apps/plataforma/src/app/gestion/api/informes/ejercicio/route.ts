// ===================================================================
// API ROUTE: /api/informes/ejercicio
// ===================================================================
// Genera el informe comparativo de todos los objetos de obra del
// ejercicio activo:
//   - Lista de objetos con stats (contratado, certificado, pendiente, pagado)
//   - Ranking por valor certificado
//   - Distribución por estado (sobregirado, normal, sin certificar)
//   - Top constructores por monto
//   - Totales generales del ejercicio
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  calcularValoresFinancieros,
  sumarSuplementos,
} from '@suite/modulo-construchub/domain/finanzas'

export async function GET(_request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin sesión o ejercicio activo' },
        { status: 400 },
      )
    }

    const ejercicioId = sesion.ejercicioId

    // === Consulta 1: Objetos del ejercicio con sus certificaciones ===
    const objetos = await db.objetoObra.findMany({
      where: { ejercicioId },
      orderBy: { createdAt: 'desc' },
      include: {
        obra: { select: { id: true, nombre: true, instalacionHotelera: true, cadenaHotelera: true } },
        usuario: { select: { id: true, nombre: true } },
        certificacionesObra: {
          where: { estado: { not: 'ANULADO' } },
          select: {
            valorCertificado: true,
            descuentoMateriales: true,
            pagada: true,
          },
        },
      },
    })

    // === Mapear objetos con sus stats ===
    // Fórmula núcleo única en src/domain/finanzas.ts (CAL-03). El campo
    // se normaliza con ?? 0 para mantener el comportamiento histórico
    // de esta ruta con objetos sin contrato inicial.
    const objetosMapeados = objetos.map((obj) => {
      const valorContratoInicial = Number(obj.valorContratoInicial ?? 0)
      const contrato = {
        valorContratoInicial,
        suplemento1: Number(obj.suplemento1 ?? 0),
        suplemento2: Number(obj.suplemento2 ?? 0),
        suplemento3: Number(obj.suplemento3 ?? 0),
        suplemento4: Number(obj.suplemento4 ?? 0),
      }
      const suplementos = sumarSuplementos(contrato)

      const certificaciones = obj.certificacionesObra.map((c) => {
        const valorCert = Number(c.valorCertificado)
        const descuento = Number(c.descuentoMateriales)
        return {
          valorCertificado: valorCert,
          descuentoMateriales: descuento,
          totalFactura: valorCert - descuento,
          pagada: c.pagada,
        }
      })

      const totalCertificado = certificaciones.reduce((s, c) => s + c.totalFactura, 0)
      const totalPagado = certificaciones
        .filter((c) => c.pagada)
        .reduce((s, c) => s + c.totalFactura, 0)
      const totalPendientePago = totalCertificado - totalPagado
      // Fórmula financiera núcleo única: src/domain/finanzas.ts (CAL-03)
      const { valorTotalContratado, pendientePorFacturar } =
        calcularValoresFinancieros(contrato, totalCertificado)
      const sobregirado = pendientePorFacturar < 0

      const porcentajeEjecucion =
        valorTotalContratado > 0
          ? (totalCertificado / valorTotalContratado) * 100
          : 0
      const porcentajePagado =
        totalCertificado > 0 ? (totalPagado / totalCertificado) * 100 : 0

      // Estado del objeto
      let estado: 'sobregirado' | 'en_presupuesto' | 'sin_certificar' | 'totalmente_certificado'
      if (certificaciones.length === 0) {
        estado = 'sin_certificar'
      } else if (sobregirado) {
        estado = 'sobregirado'
      } else if (porcentajeEjecucion >= 99.5) {
        estado = 'totalmente_certificado'
      } else {
        estado = 'en_presupuesto'
      }

      return {
        id: obj.id,
        nombre: obj.nombre,
        constructorContratado: obj.constructorContratado,
        constructorNit: obj.constructorNit,
        entidadInversionistaNombre: obj.entidadInversionistaNombre,
        entidadInversionistaNit: obj.entidadInversionistaNit,
        numeroContrato: obj.numeroContrato,
        obra: obj.obra,
        usuario: obj.usuario,
        valorContratoInicial,
        suplementos,
        valorTotalContratado,
        totalCertificado,
        totalPagado,
        totalPendientePago,
        pendientePorFacturar,
        sobregirado,
        porcentajeEjecucion,
        porcentajePagado,
        cantidadCertificaciones: certificaciones.length,
        estado,
      }
    })

    // === Ranking: ordenar por totalCertificado descendente ===
    const ranking = [...objetosMapeados].sort((a, b) => b.totalCertificado - a.totalCertificado)

    // === Distribución por estado ===
    const distribucion = {
      sobregirado: objetosMapeados.filter((o) => o.estado === 'sobregirado').length,
      en_presupuesto: objetosMapeados.filter((o) => o.estado === 'en_presupuesto').length,
      sin_certificar: objetosMapeados.filter((o) => o.estado === 'sin_certificar').length,
      totalmente_certificado: objetosMapeados.filter((o) => o.estado === 'totalmente_certificado').length,
    }

    // === Top constructores por monto certificado ===
    const constructoresMap = new Map<string, { nombre: string; totalContratado: number; totalCertificado: number; cantidadObjetos: number }>()
    for (const obj of objetosMapeados) {
      const key = obj.constructorContratado
      const existing = constructoresMap.get(key) ?? { nombre: key, totalContratado: 0, totalCertificado: 0, cantidadObjetos: 0 }
      existing.totalContratado += obj.valorTotalContratado
      existing.totalCertificado += obj.totalCertificado
      existing.cantidadObjetos += 1
      constructoresMap.set(key, existing)
    }
    const topConstructores = Array.from(constructoresMap.values())
      .sort((a, b) => b.totalCertificado - a.totalCertificado)
      .slice(0, 10)

    // === Totales generales ===
    const totales = {
      cantidadObjetos: objetosMapeados.length,
      valorTotalContratado: objetosMapeados.reduce((s, o) => s + o.valorTotalContratado, 0),
      totalCertificado: objetosMapeados.reduce((s, o) => s + o.totalCertificado, 0),
      totalPagado: objetosMapeados.reduce((s, o) => s + o.totalPagado, 0),
      totalPendientePago: objetosMapeados.reduce((s, o) => s + o.totalPendientePago, 0),
      pendientePorFacturar: objetosMapeados.reduce((s, o) => s + o.pendientePorFacturar, 0),
    }

    const porcentajeEjecucionGlobal =
      totales.valorTotalContratado > 0
        ? (totales.totalCertificado / totales.valorTotalContratado) * 100
        : 0
    const porcentajePagadoGlobal =
      totales.totalCertificado > 0
        ? (totales.totalPagado / totales.totalCertificado) * 100
        : 0

    return NextResponse.json({
      ejercicio: {
        id: ejercicioId,
        anio: sesion.ejercicioAnio,
      },
      objetos: objetosMapeados,
      ranking: ranking.slice(0, 10), // Top 10 para el BarChart
      distribucion,
      topConstructores,
      totales: {
        ...totales,
        porcentajeEjecucion: porcentajeEjecucionGlobal,
        porcentajePagado: porcentajePagadoGlobal,
      },
    })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al generar informe'
    console.error('[API] Error en informe de ejercicio:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
