// ===================================================================
// API ROUTE: /api/notificaciones
// ===================================================================
// GET -> lista notificaciones del usuario + genera alertas automáticas
//        en tiempo real escaneando anomalías del ejercicio activo.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET() {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    // === Generar alertas automáticas en background ===
    // NO se espera a que terminen (no await) para no ralentizar la respuesta.
    // Si hay errores, se capturan silenciosamente y se loguean.
    // Las alertas también se ejecutan vía Vercel Cron cada hora en producción.
    void generarAlertasAutomaticas(sesion.usuarioId, sesion.ejercicioId)
      .catch((err) => {
        console.error('[notificaciones] Error al generar alertas:', err)
      })

    // === Consultar notificaciones del usuario ===
    // Las que tienen usuarioId = null son para todos
    const notificaciones = await db.notificacion.findMany({
      where: {
        OR: [
          { usuarioId: sesion.usuarioId },
          { usuarioId: null },
        ],
        AND: [
          {
            OR: [
              { ejercicioId: sesion.ejercicioId },
              { ejercicioId: null },
            ],
          },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    const mapeadas = notificaciones.map((n) => ({
      id: n.id,
      tipo: n.tipo,
      titulo: n.titulo,
      mensaje: n.mensaje,
      leida: n.leida,
      link: n.link,
      refId: n.refId,
      createdAt: n.createdAt.toISOString(),
    }))

    const noLeidas = mapeadas.filter((n) => !n.leida).length

    return NextResponse.json({
      notificaciones: mapeadas,
      noLeidas,
    })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}

// ===================================================================
// Generación automática de alertas
// ===================================================================
// Escanea anomalías en tiempo real y crea notificaciones si no
// existen ya (deduplicación por tipo + refId + ejercicioId + dia).
// ===================================================================

async function generarAlertasAutomaticas(usuarioId: string, ejercicioId: string) {
  const hoy = new Date()
  const inicioDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())

  // Helper: verifica si ya existe una notificación de este tipo hoy
  async function existeHoy(tipo: string, refId: string | null): Promise<boolean> {
    const existente = await db.notificacion.findFirst({
      where: {
        tipo: tipo as never,
        refId,
        ejercicioId,
        createdAt: { gte: inicioDia },
      },
    })
    return !!existente
  }

  // Helper: crea notificación si no existe
  async function crearSiNoExiste(
    tipo: string,
    titulo: string,
    mensaje: string,
    refId: string | null,
    link: string | null,
  ) {
    if (await existeHoy(tipo, refId)) return
    await db.notificacion.create({
      data: {
        tipo: tipo as never,
        titulo,
        mensaje,
        refId,
        link,
        ejercicioId,
        usuarioId: null, // Para todos los usuarios del ejercicio
      },
    })
  }

  // === 1. Contratos sobregirados ===
  const objetos = await db.objetoObra.findMany({
    where: { ejercicioId },
    include: {
      certificacionesObra: {
        where: { estado: { not: 'ANULADO' } },
        select: { valorCertificado: true, descuentoMateriales: true },
      },
    },
  })

  for (const obj of objetos) {
    const valorContrato = Number(obj.valorContratoInicial ?? 0) +
      Number(obj.suplemento1 ?? 0) +
      Number(obj.suplemento2 ?? 0) +
      Number(obj.suplemento3 ?? 0) +
      Number(obj.suplemento4 ?? 0)

    if (valorContrato === 0) continue

    const totalCertificado = obj.certificacionesObra.reduce((s, c) => {
      return s + (Number(c.valorCertificado) - Number(c.descuentoMateriales))
    }, 0)

    const pendiente = valorContrato - totalCertificado

    if (pendiente < 0) {
      await crearSiNoExiste(
        'SOBREGIRO',
        'Contrato sobregirado',
        `El objeto "${obj.nombre}" tiene un sobregiro de ${Math.abs(pendiente).toLocaleString('es-CU', { minimumFractionDigits: 2 })} CUP sobre el valor contratado.`,
        obj.id,
        'obras',
      )
    }
  }

  // === 2. Certificaciones pendientes de pago ===
  const certPendientes = await db.certificacionObra.findMany({
    where: { ejercicioId, pagada: false, estado: { not: 'ANULADO' } },
    select: { id: true, mes: true, valorCertificado: true, descuentoMateriales: true },
  })

  if (certPendientes.length > 0) {
    const totalPendiente = certPendientes.reduce((s, c) => {
      return s + (Number(c.valorCertificado) - Number(c.descuentoMateriales))
    }, 0)

    await crearSiNoExiste(
      'PENDIENTE_PAGO',
      'Certificaciones pendientes de pago',
      `Hay ${certPendientes.length} certificación(es) pendiente(s) de pago por un total de ${totalPendiente.toLocaleString('es-CU', { minimumFractionDigits: 2 })} CUP.`,
      null,
      'presupuestos',
    )
  }

  // === 3. Inventario bajo o agotado ===
  // Consultar todos los items y filtrar en JS (Prisma no permite
  // comparar dos campos entre sí en where)
  const todosItems = await db.inventarioItem.findMany({
    where: { ejercicioId },
    select: { id: true, referencia: true, descripcion: true, disponible: true, cantidad: true },
  })

  const inventarioBajo = todosItems.filter((item) => {
    const disp = Number(item.disponible)
    const cant = Number(item.cantidad)
    return disp <= 0 || (cant > 0 && disp <= cant * 0.2)
  })

  for (const item of inventarioBajo) {
    const agotado = Number(item.disponible) <= 0
    await crearSiNoExiste(
      'INVENTARIO_BAJO',
      agotado ? 'Inventario agotado' : 'Inventario bajo',
      agotado
        ? `El item "${item.referencia} - ${item.descripcion}" está agotado (0 disponible).`
        : `El item "${item.referencia} - ${item.descripcion}" tiene bajo stock: ${Number(item.disponible).toFixed(2)} de ${Number(item.cantidad).toFixed(2)}.`,
      item.id,
      'almacen',
    )
  }

  // === 4. Obras sin actividad (sin certificaciones ni vales en 30 días) ===
  const hace30Dias = new Date(hoy.getTime() - 30 * 24 * 60 * 60 * 1000)
  const obras = await db.obra.findMany({
    where: { ejercicioId },
    select: {
      id: true, nombre: true,
      certificacionesObra: { where: { fecha: { gte: hace30Dias } }, select: { id: true } },
      valesSalida: { where: { fecha: { gte: hace30Dias } }, select: { id: true } },
    },
  })

  for (const obra of obras) {
    if (obra.certificacionesObra.length === 0 && obra.valesSalida.length === 0) {
      await crearSiNoExiste(
        'SIN_ACTIVIDAD',
        'Obra sin actividad reciente',
        `La obra "${obra.nombre}" no ha tenido certificaciones ni vales en los últimos 30 días.`,
        obra.id,
        'obras',
      )
    }
  }
}
