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

import { db } from '@gestion/lib/db'
import { obtenerPrisma } from '@/lib/db'
import { fdHabilitado } from '@/infraestructura/flags'
import {
  calcularSaldos,
  estadoActividad,
  UMBRAL_AL_LIMITE_PCT,
} from '@suite/modulo-controlobra/dominio'
import type { TipoNotificacion } from '@/generated/prisma-gestion/client'
import {
  consolidarCronogramas,
  RELACION_DESDE_PRISMA,
  type DatosActividad,
  type DatosDependencia,
} from '@suite/modulo-construchub/domain/cronograma-actividades'
import { expandirParos, normalizarParosTecnicos } from '@suite/modulo-construchub/domain/cronograma'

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

  // === 5. Cronograma de actividades: riesgos y pronóstico (v1.34.0) ===
  // El MISMO motor que ve el usuario dentro de cada cronograma
  // (consolidarCronogramas: red CPM, atrasos honestos, pronóstico y
  // alertas) se ejecuta aquí para todos los objetos del ejercicio.
  // Solo se notifican los objetos con alertas que cuentan (danger o
  // warning): UNA notificación por objeto y por día, agregando sus
  // alertas principales — la campana dice DÓNDE mirar; el detalle
  // vive en el cronograma del objeto.
  // La modalidad de conteo es la del servidor (sábados hábiles por
  // defecto): los paros técnicos de cada objeto sí se respetan.
  try {
    const objetosConCronograma = await db.objetoObra.findMany({
      where: { ejercicioId },
      select: {
        id: true,
        nombre: true,
        fechaInicio: true,
        fechaFin: true,
        parosTecnicos: true,
        actividadesCronograma: {
          where: { deletedAt: null },
          orderBy: [{ orden: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            orden: true,
            codigo: true,
            nombre: true,
            descripcion: true,
            fechaInicio: true,
            fechaFin: true,
            duracionDias: true,
            esHito: true,
            progreso: true,
            fechaInicioReal: true,
            fechaFinReal: true,
            terminada: true,
            responsable: true,
            // Dependencias donde la actividad es PREDECESORA: cada
            // arista del objeto aparece exactamente una vez.
            dependenciasSalientes: {
              select: {
                id: true,
                predecesoraId: true,
                sucesoraId: true,
                tipo: true,
                lagDias: true,
              },
            },
          },
        },
      },
    })

    const consolidado = consolidarCronogramas({
      objetos: objetosConCronograma.map((o) => {
        const actividades: DatosActividad[] = o.actividadesCronograma.map((a) => ({
          id: a.id,
          orden: a.orden,
          codigo: a.codigo,
          nombre: a.nombre,
          descripcion: a.descripcion,
          fechaInicio: a.fechaInicio,
          fechaFin: a.fechaFin,
          duracionDias: a.duracionDias,
          esHito: a.esHito,
          progreso: a.progreso,
          fechaInicioReal: a.fechaInicioReal,
          fechaFinReal: a.fechaFinReal,
          terminada: a.terminada,
          costoPlanificado: null,
          costoEjecutado: null,
          responsable: a.responsable,
        }))
        const dependencias: DatosDependencia[] = o.actividadesCronograma.flatMap((a) =>
          a.dependenciasSalientes.map((d) => ({
            id: d.id,
            predecesoraId: d.predecesoraId,
            sucesoraId: d.sucesoraId,
            tipo: RELACION_DESDE_PRISMA[d.tipo] ?? 'FS',
            lagDias: d.lagDias,
          })),
        )
        let paros: ReadonlySet<string> | undefined
        try {
          paros = o.parosTecnicos
            ? expandirParos(normalizarParosTecnicos(JSON.parse(o.parosTecnicos)).paros)
            : undefined
        } catch {
          paros = undefined // JSON corrupto: sin paros (robustez)
        }
        return {
          objetoId: o.id,
          nombre: o.nombre,
          actividades,
          dependencias,
          plazo:
            o.fechaInicio || o.fechaFin
              ? { inicio: o.fechaInicio, fin: o.fechaFin }
              : null,
          paros,
        }
      }),
    })

    for (const o of consolidado.objetos) {
      if (o.estado !== 'critico' && o.estado !== 'atencion') continue
      const total = o.alertasDanger + o.alertasWarning
      const top = o.titulosAlertas.slice(0, 3).join(' · ')
      const resto = o.titulosAlertas.length - Math.min(3, o.titulosAlertas.length)
      let mensaje = `${total} ${total === 1 ? 'alerta' : 'alertas'}: ${top}${
        resto > 0 ? ` (y ${resto} más)` : ''
      }.`
      if (o.desvioPlazoDias !== null && o.desvioPlazoDias > 0) {
        mensaje += ` El pronóstico se sale ${o.desvioPlazoDias} ${
          o.desvioPlazoDias === 1 ? 'día' : 'días'
        } del plazo del objeto.`
      }
      mensaje += ' Abra el cronograma del objeto para actuar.'
      const creada = await crearSiNoExiste(
        'CRONOGRAMA_ATRASO',
        o.estado === 'critico'
          ? `Riesgo en el cronograma: "${o.nombre}"`
          : `Atención en el cronograma: "${o.nombre}"`,
        mensaje,
        o.objetoId,
        'obras',
      )
      if (creada) creadas++
    }
  } catch (error) {
    // El cronograma JAMÁS rompe las demás alertas: se loguea y sigue.
    console.error(
      '[alertas] Error al consolidar los cronogramas:',
      error instanceof Error ? error.message : error,
    )
  }

  // === 6. Excesos del módulo del inversionista (F-E.3 · FD-9) ===
  // «Las alertas de exceso alimentan el centro de notificaciones con
  // el cron diario existente» (FD-9): el control de certificaciones
  // del inversionista (tablas de controlobra, matcheadas por número
  // de contrato) avisa cuando hay partidas excedidas / al límite
  // (≥ 90 %) o el concepto 17 «Precio del Servicio» sobregirado. Tras
  // la bandera FD-9 y con el MISMO try/catch: JAMÁS rompe las demás
  // familias.
  try {
    if (fdHabilitado('FD-9')) {
      const objetos = await db.objetoObra.findMany({
        where: { ejercicioId, deletedAt: null },
        select: {
          id: true,
          nombre: true,
          numeroContrato: true,
          constructorContratado: true,
        },
      })

      // Obras del inversionista vivas con TODO lo que el motor necesita.
      const shell = obtenerPrisma()
      const obrasInversor = await shell.obra.findMany({
        where: { deleted: 0 },
        select: {
          id: true,
          numeroContrato: true,
          certificaciones: { where: { deleted: 0 }, select: { id: true, montoCup: true } },
          conceptosNormativa: { where: { deleted: 0, numero: '17' }, select: { importeCup: true } },
        },
      })
      const porContrato = new Map(
        obrasInversor.map((o) => [o.numeroContrato.trim().toLowerCase(), o]),
      )

      for (const obj of objetos) {
        const vinculada = porContrato.get(obj.numeroContrato.trim().toLowerCase())
        if (!vinculada) continue

        // Motor del inversionista (subpath './dominio'): la MISMA regla
        // de negocio que ve el inversionista en su módulo.
        const partidas = await shell.partida.findMany({
          where: { obraId: vinculada.id, deleted: 0 },
        })
        const lineas = await shell.lineaCertificacion.findMany({
          where: { obraId: vinculada.id },
        })
        const saldos = calcularSaldos(
          partidas.map((p) => ({
            id: p.id,
            obraId: p.obraId,
            codigo: p.codigo,
            codigoSuministro: p.codigoSuministro ?? undefined,
            descripcion: p.descripcion,
            um: p.um,
            cantidad: Number(p.cantidad),
            precioUnitario: Number(p.precioUnitario),
            importe: Number(p.importe),
            etapa: p.etapa ?? undefined,
            brigada: p.brigada ?? undefined,
            listado: undefined,
            origen: { tipo: 'contrato' } as const,
            createdAt: p.createdAt.toISOString(),
            updatedAt: p.updatedAt.toISOString(),
            rev: 1,
            deleted: p.deleted === 0 ? (0 as const) : (1 as const),
          })),
          lineas.map((l) => ({
            id: l.id,
            certificacionId: l.certificacionId,
            obraId: l.obraId,
            partidaId: l.partidaId,
            codigo: l.codigo,
            codigoSuministro: l.codigoSuministro ?? undefined,
            descripcion: l.descripcion,
            um: l.um ?? '',
            cantidad: Number(l.cantidad),
            precioUnitario: Number(l.precioUnitario),
            importe: Number(l.importe),
            etapa: l.etapa ?? undefined,
            createdAt: l.createdAt.toISOString(),
          })),
        )

        // (a) Partidas excedidas o al límite (≥ 90 % del contratado).
        const criticas = saldos.filter(
          (s) => estadoActividad(s) === 'Excedida' || estadoActividad(s) === 'Al límite',
        )
        if (criticas.length > 0) {
          const excedidas = criticas.filter((s) => estadoActividad(s) === 'Excedida').length
          const alLimite = criticas.length - excedidas
          const detalle = criticas
            .slice(0, 3)
            .map(
              (s) =>
                `${s.codigo} (${estadoActividad(s).toLowerCase()}, ${Math.round(s.pctEjecutado)} %)`,
            )
            .join(' · ')
          const resto = criticas.length - Math.min(3, criticas.length)
          const partes: string[] = []
          if (excedidas > 0) partes.push(`${excedidas} ${excedidas === 1 ? 'actividad excedida' : 'actividades excedidas'}`)
          if (alLimite > 0) partes.push(`${alLimite} al límite (≥ ${UMBRAL_AL_LIMITE_PCT} %)`)
          let mensaje = `El control del inversionista reporta ${partes.join(' y ')}: ${detalle}${
            resto > 0 ? ` (y ${resto} más)` : ''
          }.`
          mensaje += ' Abra la pestaña «Presupuesto y Certificaciones» del objeto para actuar.'
          const creada = await crearSiNoExiste(
            'EXCESO_OBRA',
            `Exceso en el certificado: "${obj.nombre}"`,
            mensaje,
            obj.id,
            'obras',
          )
          if (creada) creadas++
        }

        // (b) Concepto 17 «Precio del Servicio» sobregirado: lo
        //     certificado supera el importe presupuestado del concepto.
        const c17 = vinculada.conceptosNormativa.reduce((s, c) => s + c.importeCup.toNumber(), 0)
        const certificado = vinculada.certificaciones.reduce((s, c) => s + c.montoCup.toNumber(), 0)
        if (c17 > 0 && certificado > c17) {
          const sobregiro = certificado - c17
          const creada = await crearSiNoExiste(
            'EXCESO_OBRA',
            `Concepto 17 sobregirado: "${obj.nombre}"`,
            `Lo certificado (${certificado.toLocaleString('es-CU', {
              minimumFractionDigits: 2,
            })} CUP) supera el tope del concepto 17 «Precio del Servicio» en ${sobregiro.toLocaleString(
              'es-CU',
              { minimumFractionDigits: 2 },
            )} CUP.`,
            // refId compuesto: el dedup diario es por (tipo, refId, día);
            // sin el sufijo, la alerta del C17 conviviría con la de
            // partidas SOLO si el objeto excede en el mismo día — con
            // él, cada caso de exceso tiene su ventana diaria propia.
            `${obj.id}:c17`,
            'obras',
          )
          if (creada) creadas++
        }
      }
    }
  } catch (error) {
    // Los excesos JAMÁS rompen las demás alertas: se loguea y sigue.
    console.error(
      '[alertas] Error al escanear los excesos del inversionista (FD-9):',
      error instanceof Error ? error.message : error,
    )
  }

  return creadas
}
