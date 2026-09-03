// ===================================================================
// LIB: Generación automática de alertas (FLU-02)
// ===================================================================
// ÚNICA fuente de verdad para las alertas automáticas. La llaman:
//   - GET /api/notificaciones  (generador en vivo, fire-and-forget)
//   - GET /api/cron/alertas    (Vercel Cron, sin sesión de usuario)
//
// Antes el cron re-implementaba una versión minimal (solo sobregiros y
// SIN suplementos), divergiendo del generador en vivo: un objeto con
// suplementos que en la app no marcaba sobregiro podía marcarlo (o al
// revés) en el escaneo nocturno. Ahora ambos ejecutan exactamente este
// código, con los suplementos incluidos en el valor contratado.
//
// Deduplicación: por tipo + refId + ejercicioId + día natural (no se
// crea la misma alerta dos veces el mismo día). Las notificaciones se
// crean con usuarioId = null, visibles para todo el ejercicio.
// ===================================================================

import { db } from '@/lib/db'
import type { TipoNotificacion } from '@prisma/client'

/**
 * Escanea anomalías del ejercicio y crea las notificaciones que falten
 * hoy. Devuelve la cantidad de notificaciones creadas.
 */
export async function generarAlertasAutomaticas(
  ejercicioId: string,
): Promise<number> {
  const hoy = new Date()
  const inicioDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())

  // Helper: verifica si ya existe una notificación de este tipo hoy
  async function existeHoy(
    tipo: TipoNotificacion,
    refId: string | null,
  ): Promise<boolean> {
    const existente = await db.notificacion.findFirst({
      where: {
        tipo,
        refId,
        ejercicioId,
        createdAt: { gte: inicioDia },
      },
    })
    return !!existente
  }

  // Helper: crea notificación si no existe. Devuelve true si la creó.
  async function crearSiNoExiste(
    tipo: TipoNotificacion,
    titulo: string,
    mensaje: string,
    refId: string | null,
    link: string | null,
  ): Promise<boolean> {
    if (await existeHoy(tipo, refId)) return false
    await db.notificacion.create({
      data: {
        tipo,
        titulo,
        mensaje,
        refId,
        link,
        ejercicioId,
        usuarioId: null, // Para todos los usuarios del ejercicio
      },
    })
    return true
  }

  let creadas = 0

  // === 1. Contratos sobregirados ===
  // (incluye suplementos: valorContrato = inicial + Σ suplementos)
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
    const valorContrato =
      Number(obj.valorContratoInicial ?? 0) +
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
      const creada = await crearSiNoExiste(
        'SOBREGIRO',
        'Contrato sobregirado',
        `El objeto "${obj.nombre}" tiene un sobregiro de ${Math.abs(pendiente).toLocaleString('es-CU', { minimumFractionDigits: 2 })} CUP sobre el valor contratado.`,
        obj.id,
        'obras',
      )
      if (creada) creadas++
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

    const creada = await crearSiNoExiste(
      'PENDIENTE_PAGO',
      'Certificaciones pendientes de pago',
      `Hay ${certPendientes.length} certificación(es) pendiente(s) de pago por un total de ${totalPendiente.toLocaleString('es-CU', { minimumFractionDigits: 2 })} CUP.`,
      null,
      'presupuestos',
    )
    if (creada) creadas++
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
    const creada = await crearSiNoExiste(
      'INVENTARIO_BAJO',
      agotado ? 'Inventario agotado' : 'Inventario bajo',
      agotado
        ? `El item "${item.referencia} - ${item.descripcion}" está agotado (0 disponible).`
        : `El item "${item.referencia} - ${item.descripcion}" tiene bajo stock: ${Number(item.disponible).toFixed(2)} de ${Number(item.cantidad).toFixed(2)}.`,
      item.id,
      'almacen',
    )
    if (creada) creadas++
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
      const creada = await crearSiNoExiste(
        'SIN_ACTIVIDAD',
        'Obra sin actividad reciente',
        `La obra "${obra.nombre}" no ha tenido certificaciones ni vales en los últimos 30 días.`,
        obra.id,
        'obras',
      )
      if (creada) creadas++
    }
  }

  return creadas
}
