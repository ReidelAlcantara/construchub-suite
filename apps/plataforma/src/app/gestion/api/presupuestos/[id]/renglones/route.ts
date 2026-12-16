// ===================================================================
// RUTA: /gestion/api/presupuestos/[id]/renglones — FD-4 (F-E.2)
// ===================================================================
// Renglones oficiales de un presupuesto: GET lista, POST añade
// {codigo, cantidad} — el servidor resuelve el renglón oficial y
// captura su precio de la base vigente (SIN digitar precios: el precio
// nunca viene del cliente). SEC-02 (pertenencia al ejercicio) y FLU-01
// (ejercicio abierto) como las demás rutas de presupuestos.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import {
  requerirEjercicioAbierto,
  validarPertenenciaEjercicio,
} from '@gestion/infraestructura/auth/authorization'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import { renglonPorCodigo, versionBaseVigente } from '@/infraestructura/precons'

function mapear(r: {
  id: string
  presupuestoId: string
  codigo: string
  descripcion: string
  unidad: string | null
  cantidad: unknown
  precioOficial: unknown
  versionBase: number
}): {
  id: string
  codigo: string
  descripcion: string
  unidad: string | null
  cantidad: number
  precioOficial: number
  importe: number
  versionBase: number
} {
  const cantidad = Number(r.cantidad)
  const precio = Number(r.precioOficial)
  return {
    id: r.id,
    codigo: r.codigo,
    descripcion: r.descripcion,
    unidad: r.unidad,
    cantidad,
    precioOficial: precio,
    importe: Math.round(cantidad * precio * 100) / 100,
    versionBase: r.versionBase,
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!fdHabilitado('FD-4')) return flujoRevertido()
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    const check = await validarPertenenciaEjercicio('presupuestoObra', id, sesion)
    if (!check.ok) return check.response

    const filas = await db.presupuestoRenglon.findMany({
      where: { presupuestoId: id },
      orderBy: { codigo: 'asc' },
    })
    const renglones = filas.map(mapear)
    const total = Math.round(
      renglones.reduce((suma, r) => suma + r.importe, 0) * 100,
    ) / 100
    return NextResponse.json({ renglones, total })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al listar renglones'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!fdHabilitado('FD-4')) return flujoRevertido()
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion) return NextResponse.json({ error: 'Sin sesión' }, { status: 401 })
    const { id } = await params
    const check = await validarPertenenciaEjercicio('presupuestoObra', id, sesion)
    if (!check.ok) return check.response
    const bloqueo = await requerirEjercicioAbierto(sesion)
    if (bloqueo) return bloqueo

    const body = (await request.json()) as { codigo?: string; cantidad?: number }
    const codigo = (body.codigo ?? '').trim()
    const cantidad = Number(body.cantidad ?? 0)
    if (!/^\d{5,7}$/.test(codigo)) {
      return NextResponse.json({ error: 'Código de renglón inválido (5-7 dígitos)' }, { status: 400 })
    }
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      return NextResponse.json({ error: 'Cantidad inválida' }, { status: 400 })
    }

    // FD-4: el precio SIEMPRE llega del renglón oficial vigente —
    // nunca del cliente («sin digitar precios»).
    const oficial = await renglonPorCodigo(codigo)
    if (!oficial) {
      return NextResponse.json(
        { error: `El código ${codigo} no existe en la base PRECONS vigente` },
        { status: 400 },
      )
    }
    const version = (await versionBaseVigente()) ?? oficial.versionBase

    const duplicado = await db.presupuestoRenglon.findFirst({
      where: { presupuestoId: id, codigo },
      select: { id: true },
    })
    if (duplicado) {
      return NextResponse.json(
        { error: `El renglón ${codigo} ya está en el presupuesto` },
        { status: 400 },
      )
    }

    const creado = await db.presupuestoRenglon.create({
      data: {
        presupuestoId: id,
        codigo,
        descripcion: oficial.descripcion,
        unidad: oficial.unidad,
        cantidad,
        precioOficial: oficial.total ?? 0,
        versionBase: version,
      },
    })
    return NextResponse.json({ renglon: mapear(creado) }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al añadir renglón'
    return NextResponse.json({ error: mensaje }, { status: 400 })
  }
}
