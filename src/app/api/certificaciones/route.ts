// ===================================================================
// API ROUTE: /api/certificaciones
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { certificacionRepository } from '@/data/repositories/presupuestos'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { requerirEjercicioAbierto } from '@/infrastructure/auth/authorization'

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

/**
 * Calcula el string del mes a partir de una fecha.
 * Siempre devuelve "Mes Año" (ej: "Julio 2026"), independientemente
 * de la zona horaria del servidor.
 */
function calcularMes(fecha: Date): string {
  return `${MESES[fecha.getUTCMonth()]} ${fecha.getUTCFullYear()}`
}

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    const items = await certificacionRepository.listar(sesion.ejercicioId)
    // === SEGURIDAD: el factor y valorCalculado solo los ve el DUEÑO ===
    // Para ADMINISTRADOR y USUARIO, devolvemos null en esos campos.
    if (sesion.rol !== 'DUEÑO') {
      const sanitized = items.map((c) => ({
        ...c,
        factor: null,
        valorCalculado: null,
      }))
      return NextResponse.json({ certificaciones: sanitized })
    }
    return NextResponse.json({ certificaciones: items })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar certificaciones'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio activo' }, { status: 400 })
    }
    // FLU-01: no se escribe en un ejercicio cerrado
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo
    const body = await request.json()
    const { fecha, mes, ...rest } = body
    // Ignorar el 'mes' que manda el cliente (puede venir mal formateado).
    // Recalcularlo a partir de la fecha usando UTC para evitar errores
    // de zona horaria (ej: "Julio 5" en vez de "Julio 2026").
    const fechaObj = new Date(fecha)
    const mesCalculado = calcularMes(fechaObj)
    const nuevo = await certificacionRepository.crear({
      ...rest,
      fecha: fechaObj,
      mes: mesCalculado,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return NextResponse.json({ certificacion: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear certificación'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
