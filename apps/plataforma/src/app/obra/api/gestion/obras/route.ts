// ===================================================================
// RUTA: /obra/api/gestion/obras — FD-1 · estructura de obras de
// ConstrucHub (F-E.3)
// ===================================================================
// «La estructura de obras de ConstrucHub llega al módulo del
// inversionista sin re-digitar» (FD-1): lectura DIRECTA del módulo de
// gestión sobre la base consolidada (obras + objetos de obra, con los
// datos que el alta del inversionista necesita) por el cliente de
// gestión del shell. Mismos guardes que el API de sync del módulo:
// sesión de plataforma o secreto de servicio (pila dual), tras la
// bandera FD-1.
// ===================================================================
import { NextResponse } from 'next/server'
import { autorizadoSync } from '@/servidor/controlobra/autorizacion'
import { plataformaConfigurada } from '@/infraestructura/auth'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'
import { db } from '@gestion/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  // Fail-closed: sin la plataforma configurada nada responde (503).
  if (!plataformaConfigurada()) {
    return NextResponse.json({ error: 'Plataforma no configurada' }, { status: 503 })
  }
  // Bandera por flujo: FD-1 revertido → 404 (patrón F-E.2).
  if (!fdHabilitado('FD-1')) return flujoRevertido()
  // Pila dual: secreto de servicio O sesión de plataforma viva.
  if (!(await autorizadoSync(request.headers))) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    // La estructura completa: obras vivas con sus objetos vivos y los
    // datos del alta del inversionista (contrato, constructor,
    // inversionista, montos, fechas). Las obras son GLOBALES (v1.42.0):
    // se listan todas; el inversionista filtra por contrato al importar.
    const obras = await db.obra.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        nombre: true,
        instalacionHotelera: true,
        cadenaHotelera: true,
        habitacionesTotales: true,
        objetosObra: {
          where: { deletedAt: null },
          select: {
            id: true,
            nombre: true,
            constructorContratado: true,
            constructorNit: true,
            numeroContrato: true,
            entidadInversionistaNombre: true,
            entidadInversionistaNit: true,
            valorContratoInicial: true,
            suplemento1: true,
            suplemento2: true,
            suplemento3: true,
            suplemento4: true,
            fechaInicio: true,
            fechaFin: true,
            terminada: true,
            // FD-7: la taxonomía del cronograma CPM (etapas = nombres de
            // actividades; brigadas = responsables) llega con la estructura.
            actividadesCronograma: {
              where: { deletedAt: null },
              select: { nombre: true, responsable: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    // Se devuelve PLANO (sin Decimal de Prisma) y con los suplementos
    // sumados: el módulo del inversionista no conoce los tipos de
    // gestión — solo el contrato de esta ruta.
    return NextResponse.json({
      obras: obras.map((o) => ({
        id: o.id,
        nombre: o.nombre,
        instalacionHotelera: o.instalacionHotelera,
        cadenaHotelera: o.cadenaHotelera,
        habitacionesTotales: o.habitacionesTotales,
        objetos: o.objetosObra.map((ob) => ({
          id: ob.id,
          nombre: ob.nombre,
          constructorContratado: ob.constructorContratado,
          constructorNit: ob.constructorNit,
          numeroContrato: ob.numeroContrato,
          inversionista: ob.entidadInversionistaNombre,
          inversionistaNit: ob.entidadInversionistaNit,
          valorContratoCup:
            (ob.valorContratoInicial?.toNumber() ?? 0) +
            (ob.suplemento1?.toNumber() ?? 0) +
            (ob.suplemento2?.toNumber() ?? 0) +
            (ob.suplemento3?.toNumber() ?? 0) +
            (ob.suplemento4?.toNumber() ?? 0),
          fechaInicio: ob.fechaInicio?.toISOString() ?? null,
          fechaFin: ob.fechaFin?.toISOString() ?? null,
          terminada: ob.terminada,
          // FD-7: taxonomía para poblar etapas/brigadas del cronograma.
          etapas: [...new Set(ob.actividadesCronograma.map((a) => a.nombre))],
          brigadas: [...new Set(ob.actividadesCronograma.map((a) => a.responsable).filter((r): r is string => !!r))],
        })),
      })),
    })
  } catch (error) {
    console.error('[FD-1] Error al leer la estructura de obras:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
