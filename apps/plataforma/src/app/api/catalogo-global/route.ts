// ===================================================================
// RUTA: /api/catalogo-global — FD-8 · catálogo global único (F-E.1)
// ===================================================================
// Administración en el shell del catálogo compartido de constructores,
// objetos de obra, ubicaciones e inversionistas: LECTURA fusionada de
// ConfiguracionItem (gestión) + config_items (obra) y ESCRITURA a los
// dos almacenes con un solo gesto. La sesión tiene que ser de
// plataforma; la edición exige administrador (DUEÑO/ADMINISTRADOR).
// El flujo vive tras la bandera FD-8 (reversión por flujo).
// ===================================================================

import { NextResponse } from 'next/server'
import { sesionActual } from '@/infraestructura/auth'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import {
  TIPOS_CATALOGO_GLOBAL,
  crearEntradaCatalogoGlobal,
  editarEntradaCatalogoGlobal,
  esAdminPlataforma,
  etiquetaTipo,
  leerCatalogoGlobal,
  leerCatalogosGlobal,
  retirarEntradaCatalogoGlobal,
  ErrorCatalogoGlobal,
} from '@/infraestructura/catalogo-global'

function malPedido(mensaje: string) {
  return NextResponse.json({ error: mensaje }, { status: 400 })
}

/** GET — el catálogo fusionado (los cuatro tipos o ?tipo=). */
export async function GET(request: Request) {
  if (!fdHabilitado('FD-8')) return flujoRevertido()
  const sesion = await sesionActual()
  if (!sesion) return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })

  try {
    const tipoParam = new URL(request.url).searchParams.get('tipo')
    if (tipoParam) {
      const tipo = TIPOS_CATALOGO_GLOBAL.find((t) => t === tipoParam)
      if (!tipo) return malPedido(`Tipo de catálogo desconocido: ${tipoParam}`)
      return NextResponse.json(await leerCatalogoGlobal(tipo))
    }
    return NextResponse.json({ catalogos: await leerCatalogosGlobal() })
  } catch {
    return NextResponse.json(
      { error: 'No se pudo leer el catálogo global' },
      { status: 500 },
    )
  }
}

/** POST — alta en los dos almacenes que conozcan el tipo. */
export async function POST(request: Request) {
  if (!fdHabilitado('FD-8')) return flujoRevertido()
  const sesion = await sesionActual()
  if (!sesion) return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
  if (!esAdminPlataforma(sesion.user.rol)) {
    return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
  }

  let cuerpo: { tipo?: string; valor?: string; nit?: string; descripcion?: string }
  try {
    cuerpo = await request.json()
  } catch {
    return malPedido('Cuerpo JSON inválido')
  }
  const tipo = TIPOS_CATALOGO_GLOBAL.find((t) => t === cuerpo.tipo)
  if (!tipo || !cuerpo.valor) {
    return malPedido('Se requieren «tipo» (uno de los cuatro del catálogo) y «valor»')
  }

  try {
    const entrada = await crearEntradaCatalogoGlobal(
      {
        tipo,
        valor: cuerpo.valor,
        nit: cuerpo.nit?.trim() || null,
        descripcion: cuerpo.descripcion?.trim() || null,
      },
      sesion.user.id,
    )
    return NextResponse.json(
      { entrada, mensaje: `Añadido a ${etiquetaTipo(tipo)} (los dos almacenes)` },
      { status: 201 },
    )
  } catch (e) {
    if (e instanceof ErrorCatalogoGlobal) return malPedido(e.message)
    console.error('[catalogo-global] alta falló:', e)
    return NextResponse.json({ error: 'No se pudo crear la entrada' }, { status: 500 })
  }
}

/** PATCH — edición de una entrada (por gestionId y/u obraId). */
export async function PATCH(request: Request) {
  if (!fdHabilitado('FD-8')) return flujoRevertido()
  const sesion = await sesionActual()
  if (!sesion) return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
  if (!esAdminPlataforma(sesion.user.rol)) {
    return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
  }

  let cuerpo: {
    gestionId?: string
    obraId?: string
    valor?: string
    nit?: string | null
    descripcion?: string | null
    activo?: boolean
  }
  try {
    cuerpo = await request.json()
  } catch {
    return malPedido('Cuerpo JSON inválido')
  }
  if (!cuerpo.gestionId && !cuerpo.obraId) {
    return malPedido('Se requiere gestionId u obraId')
  }

  try {
    await editarEntradaCatalogoGlobal(cuerpo)
    return NextResponse.json({ ok: true })
  } catch (e) {
    if (e instanceof ErrorCatalogoGlobal) return malPedido(e.message)
    console.error('[catalogo-global] edición falló:', e)
    return NextResponse.json({ error: 'No se pudo editar la entrada' }, { status: 500 })
  }
}

/** DELETE — retiro de la entrada (desactiva en gestión, borra lógico en obra). */
export async function DELETE(request: Request) {
  if (!fdHabilitado('FD-8')) return flujoRevertido()
  const sesion = await sesionActual()
  if (!sesion) return NextResponse.json({ error: 'Debe iniciar sesión' }, { status: 401 })
  if (!esAdminPlataforma(sesion.user.rol)) {
    return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
  }

  const params = new URL(request.url).searchParams
  const gestionId = params.get('gestionId') ?? undefined
  const obraId = params.get('obraId') ?? undefined
  if (!gestionId && !obraId) return malPedido('Se requiere gestionId u obraId')

  try {
    await retirarEntradaCatalogoGlobal(gestionId, obraId)
    return NextResponse.json({ ok: true })
  } catch (e) {
    if (e instanceof ErrorCatalogoGlobal) return malPedido(e.message)
    console.error('[catalogo-global] retiro falló:', e)
    return NextResponse.json({ error: 'No se pudo retirar la entrada' }, { status: 500 })
  }
}
