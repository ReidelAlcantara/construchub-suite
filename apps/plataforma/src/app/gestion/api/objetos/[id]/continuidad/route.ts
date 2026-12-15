// ===================================================================
// API ROUTE: POST /api/objetos/[id]/continuidad
// ===================================================================
// v1.42.0 — Marca el objeto de obra DE CONTINUIDAD y lo pasa al
// siguiente ejercicio.
//
// Body: { ejercicioDestinoId: string }  (id del ejercicio destino)
//
// Qué hace (transaccional):
//   1. Crea la COPIA del objeto en el ejercicio destino, "tal como
//      está creado": constructor, contrato, NIT, entidad inversionista,
//      valores financieros, plazo planificado y el cronograma de
//      actividades (plan + red CPM). El avance de las actividades se
//      REINICIA (estadísticas en cero a partir del periodo).
//   2. NO copia certificaciones, presupuestos, movimientos, vales,
//      paros técnicos ni fotos: las estadísticas del periodo terminado
//      se mantienen en ese periodo (en el objeto original).
//   3. Marca el original: continuidad=true, pasoAEjercicioAnio=anio,
//      pasadoEn=ahora.
//
// El destino debe existir y no estar cerrado. Si el siguiente año
// todavía no existe, la UI ofrece crearlo primero (Configuración →
// Ejercicios o desde el propio diálogo).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { continuidadRepository } from '@gestion/data/repositories/continuidad'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  validarPertenenciaEjercicio,
  requerirEjercicioAbierto,
} from '@gestion/infraestructura/auth/authorization'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) {
      return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
    }

    const { id: objetoId } = await params

    // El objeto debe pertenecer al ejercicio ACTIVO (SEC-02): el pase
    // se hace desde el año que termina hacia el siguiente.
    const pertenencia = await validarPertenenciaEjercicio('objetoObra', objetoId, sesion)
    if (!pertenencia.ok) return pertenencia.response

    // SEC-03 (FLU-01): escrituras bloqueadas en ejercicios cerrados.
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const body = await request.json()
    const { ejercicioDestinoId } = body as { ejercicioDestinoId?: string }
    if (!ejercicioDestinoId) {
      return NextResponse.json(
        { error: 'Indique el ejercicio destino (ejercicioDestinoId)' },
        { status: 400 },
      )
    }

    const resultado = await continuidadRepository.pasarAEjercicio(
      objetoId,
      ejercicioDestinoId,
      sesion.usuarioId,
    )

    return NextResponse.json(
      {
        ok: true,
        objetoId: resultado.original.id,
        copiaId: resultado.copiaId,
        anioDestino: resultado.anioDestino,
        actividadesCopiadas: resultado.actividadesCopiadas,
        mensaje:
          `Objeto pasado al ejercicio ${resultado.anioDestino} tal como estaba ` +
          `creado, con estadísticas en cero (${resultado.actividadesCopiadas} ` +
          'actividades del plan copiadas con avance reiniciado).',
      },
      { status: 201 },
    )
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al pasar el objeto de continuidad'
    console.error('[API] Error al pasar objeto de continuidad:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
