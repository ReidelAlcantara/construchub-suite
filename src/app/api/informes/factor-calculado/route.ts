// ===================================================================
// API ROUTE: /api/informes/factor-calculado
// ===================================================================
// Informe exclusivo para Dueño con los valores calculados del factor
// por certificación y por constructor.
//
// Devuelve:
//   - Lista de certificaciones con factor aplicado (valor calculado)
//   - Agrupado por constructor con subtotales
//   - Total general de todos los valores calculados
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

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

    // === Consulta: certificaciones con factor del ejercicio ===
    const certificaciones = await db.certificacionObra.findMany({
      where: {
        ejercicioId,
        estado: { not: 'ANULADO' },
        factor: { not: null },
        pagada: false,  // SOLO pendientes de pago
      },
      orderBy: { fecha: 'asc' },
      include: {
        obra: { select: { id: true, nombre: true } },
        objetoObra: { select: { id: true, nombre: true, constructorContratado: true } },
        constructorItem: { select: { id: true, nombre: true } },
      },
    })

    // === Cargar factor global ===
    const factorGlobalItem = await db.configuracionItem.findFirst({
      where: { tipo: 'FACTOR_CERTIFICACION', ejercicioId, activo: true },
    })
    const factorGlobal = factorGlobalItem ? parseFloat(factorGlobalItem.nombre) : null

    // === Cargar constructores con factor personalizado ===
    const constructoresConFactor = await db.configuracionItem.findMany({
      where: {
        tipo: 'CONSTRUCTOR',
        ejercicioId,
        activo: true,
        factor: { not: null },
      },
      select: { id: true, nombre: true, factor: true },
    })
    const mapConstructoresFactor = new Map<string, { nombre: string; factor: number }>()
    for (const c of constructoresConFactor) {
      mapConstructoresFactor.set(c.nombre, {
        nombre: c.nombre,
        factor: Number(c.factor),
      })
    }

    // === Procesar certificaciones ===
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

    const certProcesadas: CertProcesada[] = certificaciones.map((c) => {
      const valorCert = Number(c.valorCertificado)
      const descuento = Number(c.descuentoMateriales)
      const totalFactura = valorCert - descuento
      const factor = Number(c.factor)
      const valorCalculado = totalFactura * (factor / 100)

      // Determinar origen del factor
      const constructorNombre = c.constructorItem?.nombre ?? c.objetoObra?.constructorContratado ?? 'Sin constructor'
      const constructorFactor = mapConstructoresFactor.get(constructorNombre)
      const factorOrigen: 'global' | 'constructor' = constructorFactor && constructorFactor.factor === factor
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

    // === Agrupar por constructor ===
    const porConstructorMap = new Map<string, {
      constructorNombre: string
      cantidadCertificaciones: number
      totalFacturado: number
      totalCalculado: number
      factor: number | null
      factorOrigen: 'global' | 'constructor' | 'mixto'
      certificaciones: CertProcesada[]
    }>()

    for (const cert of certProcesadas) {
      const key = cert.constructorNombre
      if (!porConstructorMap.has(key)) {
        porConstructorMap.set(key, {
          constructorNombre: key,
          cantidadCertificaciones: 0,
          totalFacturado: 0,
          totalCalculado: 0,
          factor: null,
          factorOrigen: cert.factorOrigen,
          certificaciones: [],
        })
      }
      const grupo = porConstructorMap.get(key)!
      grupo.cantidadCertificaciones++
      grupo.totalFacturado += cert.totalFactura
      grupo.totalCalculado += cert.valorCalculado
      grupo.certificaciones.push(cert)

      // Si hay factores diferentes, marcar como mixto
      if (grupo.factor !== null && grupo.factor !== cert.factor) {
        grupo.factorOrigen = 'mixto'
      }
      if (grupo.factor === null) {
        grupo.factor = cert.factor
      }
    }

    const porConstructor = Array.from(porConstructorMap.values())
      .sort((a, b) => b.totalCalculado - a.totalCalculado)

    // === Totales generales ===
    const totalGeneralCalculado = certProcesadas.reduce((s, c) => s + c.valorCalculado, 0)
    const totalGeneralFacturado = certProcesadas.reduce((s, c) => s + c.totalFactura, 0)
    const cantidadCertificaciones = certProcesadas.length
    const cantidadConstructores = porConstructor.length

    // === Resumen de factores ===
    const resumenFactores = {
      global: factorGlobal,
      constructoresPersonalizados: constructoresConFactor.map((c) => ({
        nombre: c.nombre,
        factor: Number(c.factor),
      })),
    }

    return NextResponse.json({
      ejercicio: {
        id: ejercicioId,
        anio: sesion.ejercicioAnio,
      },
      factorGlobal,
      certificaciones: certProcesadas,
      porConstructor,
      totales: {
        cantidadCertificaciones,
        cantidadConstructores,
        totalGeneralFacturado,
        totalGeneralCalculado,
      },
      resumenFactores,
    })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al generar informe'
    console.error('[API] Error en informe factor calculado:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
