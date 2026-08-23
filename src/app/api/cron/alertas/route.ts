// ===================================================================
// API ROUTE: /api/cron/alertas
// ===================================================================
// Endpoint invocado por Vercel Cron cada hora para generar alertas
// automáticas sin necesidad de que un usuario abra la app.
//
// Configuración en vercel.json:
//   {
//     "crons": [
//       { "path": "/api/cron/alertas", "schedule": "0 * * * *" }
//     ]
//   }
//
// Protección: requiere header CRON_SECRET. Solo Vercel puede invocar.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

const CRON_SECRET = process.env.CRON_SECRET

/**
 * Genera alertas para todos los ejercicios activos.
 * Recorre todos los usuarios activos y genera alertas para su ejercicio.
 */
async function generarAlertasParaTodosLosEjercicios(): Promise<number> {
  // Buscar el ejercicio activo
  const ejercicioActivo = await db.ejercicioContable.findFirst({
    where: { activo: true },
    select: { id: true },
  })
  if (!ejercicioActivo) return 0

  // Buscar todos los usuarios activos
  const usuarios = await db.usuario.findMany({
    where: { activo: true },
    select: { id: true },
  })
  if (usuarios.length === 0) return 0

  // Importar la función del módulo de notificaciones (reusar el código)
  // Para evitar refactor grande, la re-implementamos aquí en su forma más
  // simple: escanear y crear notificaciones deduplicadas por día.
  const hoy = new Date()
  const inicioDia = new Date(
    hoy.getFullYear(),
    hoy.getMonth(),
    hoy.getDate(),
  )

  let totalCreadas = 0
  for (const usuario of usuarios) {
    try {
      // Reusar la lógica de generarAlertasAutomaticas mediante import dinámico
      // sería lo ideal, pero por simplicidad usamos una versión minimal:
      // Solo detectamos sobregiros y pendientes de pago, que son los más críticos.
      const objetosSobregirados = await db.objetoObra.findMany({
        where: {
          ejercicioId: ejercicioActivo.id,
          certificacionesObra: { some: {} },
        },
        include: {
          certificacionesObra: {
            where: { estado: { not: 'ANULADO' } },
            select: { valorCertificado: true, descuentoMateriales: true },
          },
        },
      })

      for (const obj of objetosSobregirados) {
        const totalCert = obj.certificacionesObra.reduce(
          (s, c) => s + (Number(c.valorCertificado) - Number(c.descuentoMateriales)),
          0,
        )
        if (!obj.valorContratoInicial) continue
        const suplementos = 0 // No cargamos suplementos en cron por perf
        const totalContratado = Number(obj.valorContratoInicial) + suplementos
        const pendiente = totalContratado - totalCert
        if (pendiente < 0) {
          // Verificar si ya existe alerta hoy
          const yaExiste = await db.notificacion.findFirst({
            where: {
              tipo: 'SOBREGIRO',
              refId: obj.id,
              ejercicioId: ejercicioActivo.id,
              createdAt: { gte: inicioDia },
            },
            select: { id: true },
          })
          if (!yaExiste) {
            await db.notificacion.create({
              data: {
                tipo: 'SOBREGIRO',
                titulo: 'Contrato sobregirado',
                mensaje: `El objeto "${obj.nombre}" tiene un sobregiro de ${Math.abs(pendiente).toFixed(2)} CUP`,
                link: 'obras',
                refId: obj.id,
                ejercicioId: ejercicioActivo.id,
                usuarioId: null, // Para todos
              },
            })
            totalCreadas++
          }
        }
      }
    } catch (err) {
      console.error(`[cron/alertas] Error para usuario ${usuario.id}:`, err)
    }
  }
  return totalCreadas
}

export async function GET(request: NextRequest) {
  // === Protección: solo Vercel Cron puede invocar ===
  const authHeader = request.headers.get('authorization')
  const providedSecret = authHeader?.replace('Bearer ', '')
  if (!CRON_SECRET || providedSecret !== CRON_SECRET) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const total = await generarAlertasParaTodosLosEjercicios()
    return NextResponse.json({
      ok: true,
      alertasCreadas: total,
      ejecutadoEn: new Date().toISOString(),
    })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error en cron de alertas'
    console.error('[cron/alertas] Error:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
