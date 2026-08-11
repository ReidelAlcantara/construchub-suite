// ===================================================================
// API ROUTE: /api/obras/[id]/bloqueo
// ===================================================================
// GET    -> verifica si la obra está bloqueada por otro usuario
// POST   -> bloquea la obra para el usuario actual (30 min)
// DELETE -> libera el bloqueo de la obra
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

const BLOQUEO_MINUTOS = 30

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })

    const { id: obraId } = await params

    // Limpiar bloqueos expirados
    await db.bloqueoObra.deleteMany({
      where: { fechaExpiracion: { lt: new Date() } },
    })

    const bloqueo = await db.bloqueoObra.findUnique({
      where: { obraId },
    })

    if (!bloqueo) {
      return NextResponse.json({ bloqueado: false })
    }

    // Si el bloqueo es del propio usuario, no cuenta como bloqueado
    if (bloqueo.usuarioId === sesion.usuarioId) {
      return NextResponse.json({ bloqueado: false, propio: true })
    }

    return NextResponse.json({
      bloqueado: true,
      propio: false,
      bloqueadoPor: bloqueo.usuarioNombre,
      fechaBloqueo: bloqueo.fechaBloqueo,
      fechaExpiracion: bloqueo.fechaExpiracion,
    })
  } catch (error) {
    return NextResponse.json({ error: 'Error' }, { status: 500 })
  }
}

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })

    const { id: obraId } = await params

    // Limpiar bloqueos expirados
    await db.bloqueoObra.deleteMany({
      where: { fechaExpiracion: { lt: new Date() } },
    })

    // Verificar si ya está bloqueada por otro usuario
    const existente = await db.bloqueoObra.findUnique({ where: { obraId } })
    if (existente && existente.usuarioId !== sesion.usuarioId) {
      return NextResponse.json(
        { error: 'Obra bloqueada por otro usuario', bloqueadoPor: existente.usuarioNombre },
        { status: 409 },
      )
    }

    // Crear o actualizar el bloqueo
    const ahora = new Date()
    const expiracion = new Date(ahora.getTime() + BLOQUEO_MINUTOS * 60 * 1000)

    await db.bloqueoObra.upsert({
      where: { obraId },
      create: {
        obraId,
        usuarioId: sesion.usuarioId,
        usuarioNombre: sesion.nombre,
        fechaBloqueo: ahora,
        fechaExpiracion: expiracion,
      },
      update: {
        usuarioId: sesion.usuarioId,
        usuarioNombre: sesion.nombre,
        fechaBloqueo: ahora,
        fechaExpiracion: expiracion,
      },
    })

    return NextResponse.json({ ok: true, expiraEn: expiracion })
  } catch (error) {
    return NextResponse.json({ error: 'Error al bloquear' }, { status: 500 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })

    const { id: obraId } = await params

    // Solo el usuario que tiene el bloqueo puede liberarlo
    const bloqueo = await db.bloqueoObra.findUnique({ where: { obraId } })
    if (bloqueo && bloqueo.usuarioId !== sesion.usuarioId) {
      return NextResponse.json(
        { error: 'No puede liberar un bloqueo de otro usuario' },
        { status: 403 },
      )
    }

    await db.bloqueoObra.deleteMany({ where: { obraId } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return NextResponse.json({ error: 'Error al liberar' }, { status: 500 })
  }
}
