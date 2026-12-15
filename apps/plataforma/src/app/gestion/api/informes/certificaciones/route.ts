// ===================================================================
// API ROUTE: /api/informes/certificaciones
// ===================================================================
// Genera la tabla pivote de certificaciones del ejercicio activo:
//   - Filas: objetos de obra
//   - Columnas: Ene-Dic + Total
//   - Valores: totalFactura por mes
//   - Datos para heatmap (intensidad por mes)
//
// Parámetros opcionales:
//   ?obraId=xxx  → filtra por obra
//   ?pagada=true → solo pagadas
//   ?pagada=false → solo pendientes
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

const MESES_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin sesión o ejercicio activo' },
        { status: 400 },
      )
    }

    const { searchParams } = new URL(request.url)
    const obraIdFiltro = searchParams.get('obraId')
    const pagadaFiltro = searchParams.get('pagada') // 'true' | 'false' | null

    // === Consulta: certificaciones del ejercicio ===
    const where: Record<string, unknown> = {
      ejercicioId: sesion.ejercicioId,
      estado: { not: 'ANULADO' },
    }
    if (obraIdFiltro) where.obraId = obraIdFiltro
    if (pagadaFiltro === 'true') where.pagada = true
    if (pagadaFiltro === 'false') where.pagada = false

    const certificaciones = await db.certificacionObra.findMany({
      where,
      orderBy: { fecha: 'asc' },
      include: {
        objetoObra: { select: { id: true, nombre: true } },
        obra: { select: { id: true, nombre: true } },
        constructorItem: { select: { id: true, nombre: true } },
      },
    })

    // === Agrupar por objeto × mes ===
    const objetosMap = new Map<string, {
      objetoId: string
      objetoNombre: string
      obraNombre: string
      constructorNombre: string | null
      meses: number[] // 12 valores (Ene-Dic)
      total: number
      totalPagado: number
      totalPendiente: number
      cantidadCertificaciones: number
    }>()

    for (const cert of certificaciones) {
      const objId = cert.objetoObraId
      if (!objId) continue

      const valorCert = Number(cert.valorCertificado)
      const descuento = Number(cert.descuentoMateriales)
      const totalFactura = valorCert - descuento

      if (!objetosMap.has(objId)) {
        const objeto = cert.objetoObra
        objetosMap.set(objId, {
          objetoId: objId,
          objetoNombre: objeto?.nombre ?? '—',
          obraNombre: cert.obra?.nombre ?? '—',
          constructorNombre: cert.constructorItem?.nombre ?? null,
          meses: Array(12).fill(0),
          total: 0,
          totalPagado: 0,
          totalPendiente: 0,
          cantidadCertificaciones: 0,
        })
      }

      const obj = objetosMap.get(objId)!
      const mesIdx = new Date(cert.fecha).getUTCMonth()
      obj.meses[mesIdx] += totalFactura
      obj.total += totalFactura
      obj.cantidadCertificaciones += 1
      if (cert.pagada) {
        obj.totalPagado += totalFactura
      } else {
        obj.totalPendiente += totalFactura
      }
    }

    // === Convertir a array y ordenar por total descendente ===
    const objetos = Array.from(objetosMap.values()).sort((a, b) => b.total - a.total)

    // === Calcular totales por mes (para heatmap) ===
    const totalesPorMes = Array(12).fill(0)
    for (const obj of objetos) {
      for (let i = 0; i < 12; i++) {
        totalesPorMes[i] += obj.meses[i]
      }
    }

    // === Encontrar valor máximo para intensidad del heatmap ===
    const maxValorMes = Math.max(...totalesPorMes, 1) // mínimo 1 para evitar división por 0

    // === Calcular intensidad de heatmap (0-1) por mes ===
    const intensidadMeses = totalesPorMes.map((v) => v / maxValorMes)

    // === Totales generales ===
    const totales = {
      cantidadObjetos: objetos.length,
      cantidadCertificaciones: certificaciones.length,
      totalCertificado: objetos.reduce((s, o) => s + o.total, 0),
      totalPagado: objetos.reduce((s, o) => s + o.totalPagado, 0),
      totalPendiente: objetos.reduce((s, o) => s + o.totalPendiente, 0),
    }

    // === Distribución por estado de pago ===
    const distribucionPago = {
      pagadas: certificaciones.filter((c) => c.pagada).length,
      pendientes: certificaciones.filter((c) => !c.pagada).length,
    }

    return NextResponse.json({
      ejercicio: {
        id: sesion.ejercicioId,
        anio: sesion.ejercicioAnio,
      },
      meses: MESES_LABELS,
      objetos,
      totalesPorMes,
      intensidadMeses,
      totales,
      distribucionPago,
    })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al generar informe'
    console.error('[API] Error en informe de certificaciones:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
