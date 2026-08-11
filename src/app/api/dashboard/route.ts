// ===================================================================
// API ROUTE: /api/dashboard
// ===================================================================
// Devuelve estadísticas agregadas para el dashboard:
// - Totales por módulo (obras, objetos, vales, ofertas, facturas, etc.)
// - Distribución de obras por cadena hotelera
// - Distribución de facturas de servicio por categoría
// - Valores financieros (total contratado, certificado, pendiente)
// - Tendencia mensual de certificaciones
// ===================================================================

import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const ejId = sesion.ejercicioId

    // === Paralelizar consultas ===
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
      valesPorMes,
    ] = await Promise.all([
      db.obra.count(),
      db.objetoObra.count({ where: { ejercicioId: ejId } }),
      db.valeSalida.count({ where: { ejercicioId: ejId } }),
      db.ofertaComercial.count({ where: { ejercicioId: ejId } }),
      db.facturaComercial.count({ where: { ejercicioId: ejId } }),
      db.presupuestoObra.count({ where: { ejercicioId: ejId } }),
      db.certificacionObra.count({ where: { ejercicioId: ejId } }),
      db.facturaServicio.count({ where: { ejercicioId: ejId } }),
      db.usuario.count({ where: { activo: true } }),
      // Objetos con valores financieros
      db.objetoObra.findMany({
        where: { ejercicioId: ejId },
        select: {
          valorContratoInicial: true,
          suplemento1: true,
          suplemento2: true,
          suplemento3: true,
          suplemento4: true,
          certificacionesObra: {
            where: { estado: { not: 'ANULADO' } },
            select: { valorCertificado: true, descuentoMateriales: true },
          },
          obra: { select: { cadenaHotelera: true } },
        },
      }),
      // Facturas de servicio por categoría
      db.facturaServicio.groupBy({
        by: ['categoria'],
        where: { ejercicioId: ejId },
        _count: true,
        _sum: { monto: true },
      }),
      // Certificaciones con fecha para tendencia mensual
      db.certificacionObra.findMany({
        where: { ejercicioId: ejId, estado: { not: 'ANULADO' } },
        select: { fecha: true, valorCertificado: true, descuentoMateriales: true },
        orderBy: { fecha: 'asc' },
      }),
      // Vales por mes
      db.valeSalida.groupBy({
        by: ['fecha'],
        where: { ejercicioId: ejId },
        _count: true,
      }),
    ])

    // === Calcular valores financieros ===
    let totalContratado = 0
    let totalCertificado = 0
    let totalPendiente = 0

    // Distribución por cadena hotelera
    const porCadena: Record<string, { count: number; contratado: number }> = {}

    for (const obj of objetosData) {
      const contratoInicial = Number(obj.valorContratoInicial ?? 0)
      const suplementos =
        Number(obj.suplemento1 ?? 0) +
        Number(obj.suplemento2 ?? 0) +
        Number(obj.suplemento3 ?? 0) +
        Number(obj.suplemento4 ?? 0)
      const contratado = contratoInicial + suplementos

      const certificado = obj.certificacionesObra.reduce((sum, c) => {
        return sum + (Number(c.valorCertificado) - Number(c.descuentoMateriales))
      }, 0)

      totalContratado += contratado
      totalCertificado += certificado
      totalPendiente += contratado - certificado

      const cadena = obj.obra.cadenaHotelera
      if (!porCadena[cadena]) porCadena[cadena] = { count: 0, contratado: 0 }
      porCadena[cadena].count++
      porCadena[cadena].contratado += contratado
    }

    // === Tendencia mensual de certificaciones ===
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
    const tendenciaMensual = Array(12).fill(0).map((_, i) => ({
      mes: meses[i],
      valor: 0,
    }))

    for (const cert of certificacionesData) {
      const mes = new Date(cert.fecha).getMonth()
      tendenciaMensual[mes].valor += Number(cert.valorCertificado) - Number(cert.descuentoMateriales)
    }

    // === Facturas de servicio por categoría ===
    const categoriasMap: Record<string, { count: number; monto: number }> = {}
    for (const fs of facturasServicioData) {
      categoriasMap[fs.categoria] = {
        count: fs._count,
        monto: Number(fs._sum.monto ?? 0),
      }
    }

    // Total facturas de servicio
    const totalMontoServicios = Object.values(categoriasMap).reduce((s, c) => s + c.monto, 0)

    return NextResponse.json({
      totales: {
        obras: totalObras,
        objetos: totalObjetos,
        vales: totalVales,
        ofertas: totalOfertas,
        facturasComerciales: totalFacturasComerciales,
        presupuestos: totalPresupuestos,
        certificaciones: totalCertificaciones,
        facturasServicio: totalFacturasServicio,
        usuarios: totalUsuarios,
      },
      finanzas: {
        totalContratado,
        totalCertificado,
        totalPendiente,
        totalMontoServicios,
      },
      porCadena: Object.entries(porCadena).map(([nombre, data]) => ({
        nombre,
        count: data.count,
        contratado: data.contratado,
      })),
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
