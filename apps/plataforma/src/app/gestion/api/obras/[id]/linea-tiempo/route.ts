// ===================================================================
// RUTA: /gestion/api/obras/[id]/linea-tiempo — FD-10 (F-E.4)
// ===================================================================
// «La línea de tiempo unificada de obra incorpora las anotaciones del
// libro de obra (Res. 742/2000)» (FD-10): UNA sola cronología de la
// obra de gestión que fusiona dos fuentes que hoy viven separadas:
//
//   (a) el cronograma CPM de TODOS sus objetos — acontecimientos reales
//       de ejecución: actividades iniciadas (fechaInicioReal),
//       terminadas (fechaFinReal) y hitos cumplidos, con su avance; y
//   (b) las ANOTACIONES del Libro de Obra de cada expediente (Res.
//       742/2000 MICONS): la bitácora física de la obra, folio a folio.
//
// Todo lectura directa entre módulos sobre la base consolidada (el
// shell lee sus propias tablas de gestión), ordenado por fecha con
// tipo y origen. Tras la bandera FD-10; sesión de gestión obligatoria
// y pertenencia de la obra al ejercicio activo (SEC-02, igual que el
// radar del cronograma). Solo lectura: no toca SEC-03.
// ===================================================================
import { NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { fdHabilitado, flujoRevertido } from '@/infraestructura/flags'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  // Bandera por flujo: FD-10 revertido → 404 (patrón F-E.2/F-E.3).
  if (!fdHabilitado('FD-10')) return flujoRevertido()
  const sesion = await obtenerSesionActual()
  if (!sesion || !sesion.ejercicioId) {
    return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
  }

  try {
    const { id: obraId } = await params

    // 1. La obra con sus objetos del ejercicio activo (SEC-02) y, por
    //    objeto, las dos fuentes de la línea de tiempo.
    const obra = await db.obra.findUnique({
      where: { id: obraId },
      select: {
        id: true,
        nombre: true,
        deletedAt: true,
        objetosObra: {
          where: {
            deletedAt: null,
            ejercicioId: sesion.ejercicioId,
          },
          select: {
            id: true,
            nombre: true,
            terminada: true,
            fechaInicio: true,
            fechaFin: true,
            fechaFinReal: true,
            actividadesCronograma: {
              where: { deletedAt: null },
              select: {
                id: true,
                nombre: true,
                codigo: true,
                esHito: true,
                progreso: true,
                terminada: true,
                fechaInicioReal: true,
                fechaFinReal: true,
                responsable: true,
              },
            },
            expediente: {
              select: {
                id: true,
                estado: true,
                anotacionesLibroObra: {
                  orderBy: { folio: 'asc' },
                  select: {
                    id: true,
                    folio: true,
                    fecha: true,
                    descripcion: true,
                    realizadaPorNombre: true,
                    adjuntoUrl: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    })
    if (!obra || obra.deletedAt) {
      return NextResponse.json({ error: 'Obra no encontrada' }, { status: 404 })
    }

    // 2. Fusionar las dos fuentes en UNA cronología de eventos:
    //    cada fila dice qué es, de qué objeto viene y cuándo pasó.
    type Evento = {
      fecha: string // ISO de la FECHA del acontecimiento
      tipo: 'actividad-iniciada' | 'actividad-terminada' | 'hito' | 'anotacion-libro-obra' | 'objeto-terminado'
      objetoId: string
      objetoNombre: string
      titulo: string
      detalle: string | null
      /** Actividades: avance físico 0-100; anotaciones: null. */
      progreso: number | null
      /** Anotaciones: folio del libro físico; actividades: null. */
      folio: number | null
      /** Anotaciones: quién la escribió; actividades: responsable. */
      actor: string | null
      /** Anotaciones: foto/escaneo de la página; actividades: null. */
      adjuntoUrl: string | null
      /** Anotaciones: id de la anotación (deep-link al expediente). */
      refId: string | null
    }
    const eventos: Evento[] = []

    for (const obj of obra.objetosObra) {
      // (a) Cronograma CPM: acontecimientos reales de ejecución.
      for (const act of obj.actividadesCronograma) {
        if (act.fechaInicioReal) {
          eventos.push({
            fecha: act.fechaInicioReal.toISOString(),
            tipo: 'actividad-iniciada',
            objetoId: obj.id,
            objetoNombre: obj.nombre,
            titulo: act.esHito ? `Hito en marcha: ${act.nombre}` : `Inicio real: ${act.nombre}`,
            detalle: act.codigo ? `Código ${act.codigo}` : null,
            progreso: act.progreso,
            folio: null,
            actor: act.responsable,
            adjuntoUrl: null,
            refId: null,
          })
        }
        if (act.fechaFinReal) {
          eventos.push({
            fecha: act.fechaFinReal.toISOString(),
            tipo: act.esHito ? 'hito' : 'actividad-terminada',
            objetoId: obj.id,
            objetoNombre: obj.nombre,
            titulo: act.esHito ? `Hito cumplido: ${act.nombre}` : `Terminada: ${act.nombre}`,
            detalle: act.codigo ? `Código ${act.codigo}` : null,
            progreso: act.progreso,
            folio: null,
            actor: act.responsable,
            adjuntoUrl: null,
            refId: null,
          })
        }
      }
      // Cierre del objeto: la obra también cuenta cuándo se terminó
      // cada objeto (fechaFinReal del propio objeto).
      if (obj.terminada && obj.fechaFinReal) {
        eventos.push({
          fecha: obj.fechaFinReal.toISOString(),
          tipo: 'objeto-terminado',
          objetoId: obj.id,
          objetoNombre: obj.nombre,
          titulo: `Objeto terminado: ${obj.nombre}`,
          detalle: null,
          progreso: 100,
          folio: null,
          actor: null,
          adjuntoUrl: null,
          refId: null,
        })
      }

      // (b) Libro de Obra (Res. 742/2000): folio a folio, TODAS las
      //     anotaciones del expediente del objeto entran a la línea.
      for (const an of obj.expediente?.anotacionesLibroObra ?? []) {
        eventos.push({
          fecha: an.fecha.toISOString(),
          tipo: 'anotacion-libro-obra',
          objetoId: obj.id,
          objetoNombre: obj.nombre,
          titulo: `Libro de Obra · Folio ${an.folio}`,
          detalle: an.descripcion,
          progreso: null,
          folio: an.folio,
          actor: an.realizadaPorNombre,
          adjuntoUrl: an.adjuntoUrl,
          refId: an.id,
        })
      }
    }

    // 3. Cronología: por fecha ascendente (lo más antiguo arriba, la
    //    línea se lee como la bitácora de la obra).
    eventos.sort((a, b) => a.fecha.localeCompare(b.fecha))

    // 4. Agregados de la línea (para el resumen de la sección).
    const porTipo = eventos.reduce<Record<string, number>>((m, e) => {
      m[e.tipo] = (m[e.tipo] ?? 0) + 1
      return m
    }, {})

    return NextResponse.json({
      obraId: obra.id,
      nombre: obra.nombre,
      fd: 'FD-10',
      objetos: obra.objetosObra.map((o) => ({
        id: o.id,
        nombre: o.nombre,
        expedienteAbierto: o.expediente?.estado === 'ABIERTO',
      })),
      eventos,
      resumen: {
        totalEventos: eventos.length,
        porTipo,
        primeraFecha: eventos[0]?.fecha ?? null,
        ultimaFecha: eventos[eventos.length - 1]?.fecha ?? null,
      },
    })
  } catch (error) {
    console.error('[FD-10] Error al consolidar la línea de tiempo:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
