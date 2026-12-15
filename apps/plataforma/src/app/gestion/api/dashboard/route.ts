// ===================================================================
// API ROUTE: /api/dashboard
// ===================================================================

import { NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const ejId = sesion.ejercicioId

    const [
      totalObras,
      totalObjetos,
      totalVales,
      totalOfertas,
      totalFacturasComerciales,
      totalPresupuestos,
      totalCertificaciones,
      totalFacturasServicio,
      totalUsuarios,
      objetosData,
      facturasServicioData,
      certificacionesData,
      certificacionesPagadas,
    ] = await Promise.all([
      // v1.42.0: las obras son GLOBALES — el total del dashboard cuenta
      // todas las registradas (el resto de las entidades sigue por año).
      db.obra.count({ where: { deletedAt: null } }),
      db.objetoObra.count({ where: { ejercicioId: ejId } }),
      db.valeSalida.count({ where: { ejercicioId: ejId } }),
      db.ofertaComercial.count({ where: { ejercicioId: ejId } }),
      db.facturaComercial.count({ where: { ejercicioId: ejId } }),
      db.presupuestoObra.count({ where: { ejercicioId: ejId } }),
      db.certificacionObra.count({ where: { ejercicioId: ejId } }),
      db.facturaServicio.count({ where: { ejercicioId: ejId } }),
      db.usuario.count({ where: { activo: true } }),
      db.objetoObra.findMany({
        where: { ejercicioId: ejId, deletedAt: null },
        select: {
          valorContratoInicial: true,
          suplemento1: true,
          suplemento2: true,
          suplemento3: true,
          suplemento4: true,
          certificacionesObra: {
            where: { estado: { not: 'ANULADO' } },
            select: { valorCertificado: true, descuentoMateriales: true, pagada: true },
          },
        },
      }),
      db.facturaServicio.groupBy({
        by: ['categoria'],
        where: { ejercicioId: ejId },
        _count: true,
        _sum: { monto: true },
      }),
      db.certificacionObra.findMany({
        where: { ejercicioId: ejId, estado: { not: 'ANULADO' } },
        select: { fecha: true, valorCertificado: true, descuentoMateriales: true, pagada: true },
        orderBy: { fecha: 'asc' },
      }),
      db.certificacionObra.count({ where: { ejercicioId: ejId, pagada: true } }),
    ])

    let totalContratado = 0
    let totalCertificado = 0
    let totalPendiente = 0
    let totalPagado = 0
    let totalPendientePago = 0

    for (const obj of objetosData) {
      const contratoInicial = Number(obj.valorContratoInicial ?? 0)
      const suplementos =
        Number(obj.suplemento1 ?? 0) + Number(obj.suplemento2 ?? 0) +
        Number(obj.suplemento3 ?? 0) + Number(obj.suplemento4 ?? 0)
      const contratado = contratoInicial + suplementos

      const certificado = obj.certificacionesObra.reduce((sum, c) => {
        return sum + (Number(c.valorCertificado) - Number(c.descuentoMateriales))
      }, 0)

      const pagado = obj.certificacionesObra
        .filter((c) => c.pagada)
        .reduce((sum, c) => sum + (Number(c.valorCertificado) - Number(c.descuentoMateriales)), 0)

      totalContratado += contratado
      totalCertificado += certificado
      totalPendiente += contratado - certificado
      totalPagado += pagado
      totalPendientePago += certificado - pagado
    }

    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
    const tendenciaMensual = Array(12).fill(0).map((_, i) => ({ mes: meses[i], valor: 0, pagado: 0 }))

    for (const cert of certificacionesData) {
      const mes = new Date(cert.fecha).getUTCMonth()
      const total = Number(cert.valorCertificado) - Number(cert.descuentoMateriales)
      tendenciaMensual[mes].valor += total
      if (cert.pagada) tendenciaMensual[mes].pagado += total
    }

    const categoriasMap: Record<string, { count: number; monto: number }> = {}
    for (const fs of facturasServicioData) {
      categoriasMap[fs.categoria] = { count: fs._count, monto: Number(fs._sum.monto ?? 0) }
    }

    const totalMontoServicios = Object.values(categoriasMap).reduce((s, c) => s + c.monto, 0)

    // Porcentaje de ejecución
    const porcentajeEjecucion = totalContratado > 0 ? Math.round((totalCertificado / totalContratado) * 100) : 0
    const porcentajePagado = totalCertificado > 0 ? Math.round((totalPagado / totalCertificado) * 100) : 0

    return NextResponse.json({
      totales: {
        obras: totalObras,
        objetos: totalObjetos,
        vales: totalVales,
        ofertas: totalOfertas,
        facturasComerciales: totalFacturasComerciales,
        presupuestos: totalPresupuestos,
        certificaciones: totalCertificaciones,
        certificacionesPagadas,
        facturasServicio: totalFacturasServicio,
        usuarios: totalUsuarios,
      },
      finanzas: {
        totalContratado,
        totalCertificado,
        totalPendiente,
        totalPagado,
        totalPendientePago,
        totalMontoServicios,
        porcentajeEjecucion,
        porcentajePagado,
      },
      porCategoriaServicio: Object.entries(categoriasMap).map(([categoria, data]) => ({
        categoria,
        count: data.count,
        monto: data.monto,
      })),
      tendenciaMensual,
    })
  } catch (error) {
    console.error('[API] Error en dashboard:', error)
    return NextResponse.json({ error: 'Error al obtener estadísticas' }, { status: 500 })
  }
}
