// ===================================================================
// API ROUTE: /api/certificaciones
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { certificacionRepository } from '@gestion/data/repositories/presupuestos'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { requerirEjercicioAbierto } from '@gestion/infraestructura/auth/authorization'
import { crearCertificacionSchema } from '@gestion/lib/validation-schemas'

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
    // === SEC-04: whitelist Zod (los campos no permitidos se descartan:
    // estado, pagada, ejercicioId, usuarioId, fechas de pago...) ===
    const parsed = crearCertificacionSchema.safeParse(body)
    if (!parsed.success) {
      const detalle = parsed.error.issues[0]?.message ?? 'Datos inválidos'
      return NextResponse.json({ error: detalle }, { status: 400 })
    }
    // === SEC-04: el factor solo lo escribe el DUEÑO ===
    // Para otros roles se ignora (la propia UI de no-DUEÑO ya lo envía
    // como null al editar, así el flujo legítimo no cambia).
    const { factor, ...datos } = parsed.data
    const fechaObj = new Date(datos.fecha)
    const mesCalculado = calcularMes(fechaObj)
    const nuevo = await certificacionRepository.crear({
      ...datos,
      fecha: fechaObj,
      mes: mesCalculado,
      ...(sesion.rol === 'DUEÑO' ? { factor: factor ?? null } : {}),
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    })
    return NextResponse.json({ certificacion: nuevo }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al crear certificación'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
