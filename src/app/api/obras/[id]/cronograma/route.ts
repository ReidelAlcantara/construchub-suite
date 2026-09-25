// ===================================================================
// API ROUTE: /api/obras/[id]/cronograma
// ===================================================================
// PATCH -> actualiza el cronograma de ejecución de la obra (v1.19.0):
//   - fechaInicio:  "YYYY-MM-DD" | null (fecha de inicio del plazo)
//   - fechaFin:     "YYYY-MM-DD" | null (fecha de terminación / plazo)
//   - terminada:    true | false (marcador de obra terminada)
//   - fechaFinReal: "YYYY-MM-DD" (fecha real de terminación; al marcar
//                   terminada=true es obligatoria y por defecto HOY)
//
// Reglas del cronograma (el estado se calcula, no se guarda):
//   - terminada en fecha <= fechaFin  -> cumplió el cronograma
//   - terminada luego de fechaFin     -> terminada con X días de atraso
//   - sin terminar y plazo vencido    -> atrasada por X días
//   - sin terminar y plazo vigente    -> en término, X días restantes
//
// Seguridad: sesión obligatoria + escrituras bloqueadas si el
// ejercicio contable activo está cerrado (SEC-03 · FLU-01).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actualizarCronogramaObraUseCase } from '@/infrastructure/container'
import { obtenerSesionActual } from '@/infrastructure/auth/session'
import { requerirEjercicioAbierto } from '@/infrastructure/auth/authorization'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id } = await params
    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const body = await request.json()
    const { fechaInicio, fechaFin, terminada, fechaFinReal } = body as {
      fechaInicio?: string | null
      fechaFin?: string | null
      terminada?: boolean
      fechaFinReal?: string | null
    }

    // Validación de tipos de entrada (los null limpian el campo).
    const esFecha = (v: unknown) => v === null || typeof v === 'string'
    if (fechaInicio !== undefined && !esFecha(fechaInicio)) {
      return NextResponse.json({ error: 'fechaInicio debe ser una fecha (AAAA-MM-DD) o null' }, { status: 400 })
    }
    if (fechaFin !== undefined && !esFecha(fechaFin)) {
      return NextResponse.json({ error: 'fechaFin debe ser una fecha (AAAA-MM-DD) o null' }, { status: 400 })
    }
    if (fechaFinReal !== undefined && !esFecha(fechaFinReal)) {
      return NextResponse.json({ error: 'fechaFinReal debe ser una fecha (AAAA-MM-DD) o null' }, { status: 400 })
    }
    if (terminada !== undefined && typeof terminada !== 'boolean') {
      return NextResponse.json({ error: 'terminada debe ser true o false' }, { status: 400 })
    }
    if (terminada === true && fechaFinReal === null) {
      return NextResponse.json(
        { error: 'Para marcar la obra como terminada indique la fecha de terminación real' },
        { status: 400 },
      )
    }

    // Nota: los valores se pasan tal cual — undefined = "no tocar",
    // null = "limpiar el campo", string = nuevo valor. NO usar `??`
    // aquí porque convertiría los null (limpiar) en undefined (no tocar).
    const obra = await actualizarCronogramaObraUseCase.ejecutar(
      id,
      {
        fechaInicio,
        fechaFin,
        terminada,
        fechaFinReal,
      },
      sesion,
    )
    return NextResponse.json({ obra })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar el cronograma'
    console.error('[API] Error al actualizar cronograma de obra:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
