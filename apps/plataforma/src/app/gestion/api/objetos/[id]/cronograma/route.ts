// ===================================================================
// API ROUTE: /api/objetos/[id]/cronograma
// ===================================================================
// PATCH -> actualiza el cronograma de ejecución de un OBJETO de obra
// (v1.19.0):
//   - fechaInicio:  "YYYY-MM-DD" | null (fecha de inicio del plazo)
//   - fechaFin:     "YYYY-MM-DD" | null (fecha de terminación / plazo)
//   - terminada:    true | false (marcador de objeto terminado)
//   - fechaFinReal: "YYYY-MM-DD" (fecha real de terminación; al marcar
//                   terminada=true es obligatoria y por defecto HOY)
//
// Reglas del cronograma (el estado se calcula, no se guarda):
//   - terminado en fecha <= fechaFin  -> cumplió el cronograma
//   - terminado luego de fechaFin     -> terminado con X días de atraso
//   - sin terminar y plazo vencido    -> atrasado por X días
//   - sin terminar y plazo vigente    -> en término, X días restantes
//
// La OBRA consolida automáticamente el cronograma de sus objetos:
//   - inicio = la fecha más antigua registrada en sus objetos
//   - terminación = la fecha de terminación más lejana
//   - terminada cuando TODOS sus objetos lo están
//
// Seguridad: sesión obligatoria + pertenencia al ejercicio activo
// (SEC-02) + escrituras bloqueadas si el ejercicio está cerrado
// (SEC-03 · FLU-01).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { actualizarCronogramaObjetoUseCase } from '@gestion/infraestructura/container'
import { objetoObraRepository } from '@gestion/data/repositories'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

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
    // SEC-02: el objeto debe pertenecer al ejercicio contable activo.
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', id, sesion)
    if (!pertenencia.ok) return pertenencia.response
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
        { error: 'Para marcar el objeto como terminado indique la fecha de terminación real' },
        { status: 400 },
      )
    }

    // Nota: los valores se pasan tal cual — undefined = "no tocar",
    // null = "limpiar el campo", string = nuevo valor. NO usar `??`
    // aquí porque convertiría los null (limpiar) en undefined (no tocar).
    const objeto = await actualizarCronogramaObjetoUseCase.ejecutar(
      id,
      {
        fechaInicio,
        fechaFin,
        terminada,
        fechaFinReal,
      },
      sesion,
    )

    // v1.39.0: sello de "última edición" — actualizar el cronograma de
    // ejecución del objeto también edita el objeto (y su obra madre).
    await objetoObraRepository.registrarUltimaEdicion(id, sesion.usuarioId)

    return NextResponse.json({ objeto })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al actualizar el cronograma'
    console.error('[API] Error al actualizar cronograma del objeto:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
