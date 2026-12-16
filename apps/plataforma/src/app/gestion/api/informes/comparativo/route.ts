// ===================================================================
// API ROUTE: /api/informes/comparativo
// ===================================================================
// Compara dos ejercicios contables (año A vs año B) con:
//   - Total de obras por año
//   - Total de objetos por año
//   - Valor total contratado por año
//   - Total certificado por año
//   - Variación absoluta y porcentual
//   - Top 10 obras con mayor crecimiento en valor contratado
//
// Query params:
//   ?ejercicioA=ID1&ejercicioB=ID2
//
// Si no se especifican, usa los dos últimos ejercicios disponibles.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const ejercicioAId = searchParams.get('ejercicioA')
    const ejercicioBId = searchParams.get('ejercicioB')

    // Si no se especifican, usar los dos últimos ejercicios
    let ejA = ejercicioAId
    let ejB = ejercicioBId

    if (!ejA || !ejB) {
      const ejercicios = await db.ejercicioContable.findMany({
        orderBy: { anio: 'desc' },
        take: 2,
        select: { id: true, anio: true },
      })
      if (ejercicios.length < 2) {
        return NextResponse.json(
          { error: 'Se requieren al menos 2 ejercicios contables para comparar' },
          { status: 400 },
        )
      }
      // El más reciente es B (derecha), el anterior es A (izquierda)
      ejB = ejB ?? ejercicios[0].id
      ejA = ejA ?? ejercicios[1].id
    }

    if (ejA === ejB) {
      return NextResponse.json(
        { error: 'No se puede comparar un ejercicio consigo mismo' },
        { status: 400 },
      )
    }

    // === Cargar datos de ambos ejercicios en paralelo ===
    const [ejercicioA, ejercicioB, objetosA, objetosB] = await Promise.all([
      db.ejercicioContable.findUnique({
        where: { id: ejA },
        select: { id: true, anio: true, nombre: true },
      }),
      db.ejercicioContable.findUnique({
        where: { id: ejB },
        select: { id: true, anio: true, nombre: true },
      }),
      // Objetos del ejercicio A
      db.objetoObra.findMany({
        where: { ejercicioId: ejA, deletedAt: null },
        select: {
          id: true,
          nombre: true,
          valorContratoInicial: true,
          suplemento1: true,
          suplemento2: true,
          suplemento3: true,
          suplemento4: true,
          obraId: true,
          obra: { select: { nombre: true } },
          certificacionesObra: {
            where: { estado: { not: 'ANULADO' } },
            select: { valorCertificado: true, descuentoMateriales: true },
          },
        },
      }),
      // Objetos del ejercicio B
      db.objetoObra.findMany({
        where: { ejercicioId: ejB, deletedAt: null },
        select: {
          id: true,
          nombre: true,
          valorContratoInicial: true,
          suplemento1: true,
          suplemento2: true,
          suplemento3: true,
          suplemento4: true,
          obraId: true,
          obra: { select: { nombre: true } },
          certificacionesObra: {
            where: { estado: { not: 'ANULADO' } },
            select: { valorCertificado: true, descuentoMateriales: true },
          },
        },
      }),
    ])

    if (!ejercicioA || !ejercicioB) {
      return NextResponse.json(
        { error: 'Uno o ambos ejercicios no existen' },
        { status: 404 },
      )
    }

    // === Calcular métricas para cada ejercicio ===
    function calcMetricas(objetos: typeof objetosA) {
      let valorContratado = 0
      let totalCertificado = 0
      const obrasSet = new Set<string>()

      for (const obj of objetos) {
        obrasSet.add(obj.obraId)
        const contrato = Number(obj.valorContratoInicial ?? 0)
        const suplementos =
          Number(obj.suplemento1 ?? 0) +
          Number(obj.suplemento2 ?? 0) +
          Number(obj.suplemento3 ?? 0) +
          Number(obj.suplemento4 ?? 0)
        valorContratado += contrato + suplementos
        const cert = obj.certificacionesObra.reduce(
          (s, c) => s + (Number(c.valorCertificado) - Number(c.descuentoMateriales)),
          0,
        )
        totalCertificado += cert
      }

      return {
        totalObras: obrasSet.size,
        totalObjetos: objetos.length,
        valorContratado,
        totalCertificado,
        pendienteFacturar: valorContratado - totalCertificado,
      }
    }

    const metricasA = calcMetricas(objetosA)
    const metricasB = calcMetricas(objetosB)

    // === Variaciones ===
    function variacion(a: number, b: number) {
      if (a === 0) {
        return { absoluta: b, porcentual: b > 0 ? 100 : 0 }
      }
      const absoluta = b - a
      const porcentual = (absoluta / Math.abs(a)) * 100
      return { absoluta, porcentual }
    }

    const variaciones = {
      totalObras: variacion(metricasA.totalObras, metricasB.totalObras),
      totalObjetos: variacion(metricasA.totalObjetos, metricasB.totalObjetos),
      valorContratado: variacion(metricasA.valorContratado, metricasB.valorContratado),
      totalCertificado: variacion(metricasA.totalCertificado, metricasB.totalCertificado),
      pendienteFacturar: variacion(metricasA.pendienteFacturar, metricasB.pendienteFacturar),
    }

    // === Top 10 obras con mayor crecimiento en valor contratado ===
    // Para cada obra, sumar su valor contratado en A y B, calcular variación
    const obrasMap = new Map<
      string,
      { nombre: string; valorA: number; valorB: number }
    >()

    for (const obj of objetosA) {
      const contrato = Number(obj.valorContratoInicial ?? 0)
      const suplementos =
        Number(obj.suplemento1 ?? 0) +
        Number(obj.suplemento2 ?? 0) +
        Number(obj.suplemento3 ?? 0) +
        Number(obj.suplemento4 ?? 0)
      const valor = contrato + suplementos
      const existing = obrasMap.get(obj.obraId)
      if (existing) {
        existing.valorA += valor
      } else {
        obrasMap.set(obj.obraId, {
          nombre: obj.obra.nombre,
          valorA: valor,
          valorB: 0,
        })
      }
    }

    for (const obj of objetosB) {
      const contrato = Number(obj.valorContratoInicial ?? 0)
      const suplementos =
        Number(obj.suplemento1 ?? 0) +
        Number(obj.suplemento2 ?? 0) +
        Number(obj.suplemento3 ?? 0) +
        Number(obj.suplemento4 ?? 0)
      const valor = contrato + suplementos
      const existing = obrasMap.get(obj.obraId)
      if (existing) {
        existing.valorB += valor
      } else {
        obrasMap.set(obj.obraId, {
          nombre: obj.obra.nombre,
          valorA: 0,
          valorB: valor,
        })
      }
    }

    const topObrasCrecimiento = Array.from(obrasMap.entries())
      .map(([obraId, data]) => {
        const variacionAbsoluta = data.valorB - data.valorA
        const variacionPorcentual =
          data.valorA === 0
            ? data.valorB > 0
              ? 100
              : 0
            : (variacionAbsoluta / Math.abs(data.valorA)) * 100
        return {
          obraId,
          nombre: data.nombre,
          valorA: data.valorA,
          valorB: data.valorB,
          variacionAbsoluta,
          variacionPorcentual,
        }
      })
      .filter((o) => o.variacionAbsoluta !== 0)
      .sort((a, b) => Math.abs(b.variacionAbsoluta) - Math.abs(a.variacionAbsoluta))
      .slice(0, 10)

    return NextResponse.json({
      ejercicioA: {
        id: ejercicioA.id,
        anio: ejercicioA.anio,
        nombre: ejercicioA.nombre,
      },
      ejercicioB: {
        id: ejercicioB.id,
        anio: ejercicioB.anio,
        nombre: ejercicioB.nombre,
      },
      metricasA,
      metricasB,
      variaciones,
      topObrasCrecimiento,
    })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al generar informe comparativo'
    console.error('[API] Error en informe comparativo:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
