// ===================================================================
// API ROUTE: /api/informes/cartas-vs-areas
// ===================================================================
// Vista cruzada que compara, por cada especialidad:
//   - Valor límite (suma de CartaLimite)
//   - Valor ejecutado (suma de AreaCantidad con esa especialidad)
//   - % de ejecución
//   - Semáforo (verde/amarillo/rojo)
//
// Query params:
//   ?objetoObraId=ID (obligatorio)
//
// Lógica de semáforos:
//   - 🟢 Verde: ejecutado < 80% del límite
//   - 🟡 Amarillo: ejecutado 80-100% del límite
//   - 🔴 Rojo: ejecutado > 100% del límite (sobregirado)
//   - ⚪ Gris: no hay carta límite para esa especialidad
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
    const objetoObraId = searchParams.get('objetoObraId')

    if (!objetoObraId) {
      return NextResponse.json(
        { error: 'Parámetro objetoObraId requerido' },
        { status: 400 },
      )
    }

    // === Cargar cartas límites + áreas en paralelo ===
    const [cartas, areas] = await Promise.all([
      // Cartas límites del objeto
      db.cartaLimite.findMany({
        where: { objetoObraId },
        include: {
          items: {
            select: { valorTotal: true },
          },
        },
      }),
      // Áreas + cantidades del objeto (todos los niveles del árbol)
      db.areaEjecucion.findMany({
        where: { objetoObraId },
        select: {
          id: true,
          cantidades: {
            select: {
              especialidad: true,
              valorTotal: true,
              cantidad: true,
              unidad: true,
              tipoTrabajo: true,
            },
          },
        },
      }),
    ])

    // === Calcular límite por especialidad ===
    // Map<especialidad, valorLimite>
    const limitePorEspecialidad = new Map<string, number>()
    for (const carta of cartas) {
      const valorCarta = carta.items.reduce(
        (s, it) => s + Number(it.valorTotal),
        0,
      )
      const actual = limitePorEspecialidad.get(carta.especialidad) ?? 0
      limitePorEspecialidad.set(carta.especialidad, actual + valorCarta)
    }

    // === Calcular ejecutado por especialidad (sumando de todas las áreas) ===
    // Map<especialidad, valorEjecutado>
    const ejecutadoPorEspecialidad = new Map<
      string,
      { valor: number; cantidadItems: number; tiposTrabajo: Set<string> }
    >()

    for (const area of areas) {
      for (const cant of area.cantidades) {
        if (!cant.especialidad) continue
        const actual = ejecutadoPorEspecialidad.get(cant.especialidad) ?? {
          valor: 0,
          cantidadItems: 0,
          tiposTrabajo: new Set<string>(),
        }
        actual.valor += cant.valorTotal ? Number(cant.valorTotal) : 0
        actual.cantidadItems++
        actual.tiposTrabajo.add(cant.tipoTrabajo)
        ejecutadoPorEspecialidad.set(cant.especialidad, actual)
      }
    }

    // === Construir resultado combinado ===
    const todasEspecialidades = new Set([
      ...limitePorEspecialidad.keys(),
      ...ejecutadoPorEspecialidad.keys(),
    ])

    const especialidades = Array.from(todasEspecialidades).map((esp) => {
      const limite = limitePorEspecialidad.get(esp) ?? 0
      const ejec = ejecutadoPorEspecialidad.get(esp)
      const ejecutado = ejec?.valor ?? 0
      const cantidadItems = ejec?.cantidadItems ?? 0
      const tiposTrabajo = ejec?.tiposTrabajo
        ? Array.from(ejec.tiposTrabajo)
        : []

      const porcentajeEjecucion = limite > 0 ? (ejecutado / limite) * 100 : ejecutado > 0 ? 100 : 0

      // Semáforo
      let semaforo: 'verde' | 'amarillo' | 'rojo' | 'gris'
      if (limite === 0 && ejecutado === 0) {
        semaforo = 'gris'
      } else if (limite === 0 && ejecutado > 0) {
        // No hay carta pero hay ejecución → rojo (no hay límite definido)
        semaforo = 'rojo'
      } else if (porcentajeEjecucion < 80) {
        semaforo = 'verde'
      } else if (porcentajeEjecucion <= 100) {
        semaforo = 'amarillo'
      } else {
        semaforo = 'rojo'
      }

      return {
        especialidad: esp,
        limite,
        ejecutado,
        pendiente: limite - ejecutado,
        porcentajeEjecucion,
        semaforo,
        cantidadItems,
        tiposTrabajo,
      }
    })

    // Ordenar por semáforo (rojo primero, luego amarillo, verde, gris)
    const ordenSemaforo = { rojo: 0, amarillo: 1, verde: 2, gris: 3 }
    especialidades.sort((a, b) => ordenSemaforo[a.semaforo] - ordenSemaforo[b.semaforo])

    // === Totales generales ===
    const totalLimite = especialidades.reduce((s, e) => s + e.limite, 0)
    const totalEjecutado = especialidades.reduce((s, e) => s + e.ejecutado, 0)
    const totalPendiente = totalLimite - totalEjecutado
    const porcentajeGeneral =
      totalLimite > 0 ? (totalEjecutado / totalLimite) * 100 : 0

    return NextResponse.json({
      especialidades,
      total: {
        limite: totalLimite,
        ejecutado: totalEjecutado,
        pendiente: totalPendiente,
        porcentajeEjecucion: porcentajeGeneral,
        semaforo:
          porcentajeGeneral < 80
            ? 'verde'
            : porcentajeGeneral <= 100
              ? 'amarillo'
              : 'rojo',
      },
    })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al generar informe cartas-vs-areas'
    console.error('[API] Error en informe cartas-vs-areas:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
