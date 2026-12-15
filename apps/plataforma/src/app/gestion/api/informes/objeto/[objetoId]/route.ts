// ===================================================================
// API ROUTE: /api/informes/objeto/[objetoId]
// ===================================================================
// Genera el informe completo de un objeto de obra:
//   - Datos del objeto + obra + constructor + entidad inversionista
//   - Cronograma de ejecución del objeto con su estado calculado
//     según la modalidad de conteo (?modalidad=, v1.21.0)
//   - Resumen financiero (contratado, certificado, pendiente, pagado)
//   - Certificaciones del ejercicio con sus totales
//   - Vales, ofertas y facturas comerciales vinculadas
//   - Adjuntos (escaneos PDF) subidos al objeto
//   - Alertas: sobregiro, pendientes de pago, cronograma atrasado
//
// Permisos: cualquier usuario autenticado puede ver el informe de
// cualquier objeto (no hay aislamiento por usuario en informes).
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'
import { adjuntoDocumentoRepository } from '@gestion/data/repositories/adjuntos'
import { informeEjecucionRepository } from '@gestion/data/repositories/informes-ejecucion'
import {
  calcularValoresFinancieros,
  sumarSuplementos,
} from '@suite/modulo-construchub/domain/finanzas'
import {
  calcularEstadoCronograma,
  progresoCronograma,
  normalizarModalidad,
  modalidadDiasInfo,
} from '@suite/modulo-construchub/domain/cronograma'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ objetoId: string }> },
) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin sesión o ejercicio activo' },
        { status: 400 },
      )
    }

    const { objetoId } = await params

    // === Modalidad de conteo (v1.21.0) ===
    // El informe respeta la preferencia del negocio que el cliente
    // envía como ?modalidad= (persistida en localStorage por el
    // selector del cronograma). Valor inválido o ausente → la
    // modalidad por defecto (sábados hábiles).
    const modalidadParam = request.nextUrl.searchParams.get('modalidad')
    const modalidad = normalizarModalidad(modalidadParam)
    const infoModalidad = modalidadDiasInfo(modalidad)

    // === Consulta 1: Objeto de obra con relaciones ===
    const objeto = await db.objetoObra.findUnique({
      where: { id: objetoId },
      include: {
        obra: { select: { id: true, nombre: true, instalacionHotelera: true, cadenaHotelera: true, habitacionesTotales: true } },
        usuario: { select: { id: true, nombre: true } },
        ejercicio: { select: { id: true, anio: true, nombre: true } },
      },
    })

    if (!objeto) {
      return NextResponse.json(
        { error: 'Objeto de obra no encontrado' },
        { status: 404 },
      )
    }

    // === Consulta 2: Certificaciones del objeto en el ejercicio ===
    const certificaciones = await db.certificacionObra.findMany({
      where: {
        objetoObraId: objetoId,
        ejercicioId: sesion.ejercicioId,
        estado: { not: 'ANULADO' },
      },
      orderBy: { fecha: 'asc' },
      include: {
        constructorItem: { select: { id: true, nombre: true } },
        elaboradoPor: { select: { id: true, nombre: true } },
        aprobadoPor: { select: { id: true, nombre: true } },
      },
    })

    // === Consulta 3: Vales vinculados ===
    const vales = await db.valeSalida.findMany({
      where: {
        objetoObraId: objetoId,
        ejercicioId: sesion.ejercicioId,
        estado: { not: 'ANULADO' },
      },
      orderBy: { fecha: 'asc' },
      include: {
        cliente: { select: { id: true, nombre: true } },
        _count: { select: { materiales: true } },
      },
    })

    // === Consulta 4: Ofertas vinculadas ===
    const ofertas = await db.ofertaComercial.findMany({
      where: {
        objetoObraId: objetoId,
        ejercicioId: sesion.ejercicioId,
        estado: { not: 'ANULADO' },
      },
      orderBy: { fecha: 'asc' },
      include: {
        cliente: { select: { id: true, nombre: true } },
      },
    })

    // === Consulta 5: Facturas comerciales vinculadas ===
    const facturasComerciales = await db.facturaComercial.findMany({
      where: {
        objetoObraId: objetoId,
        ejercicioId: sesion.ejercicioId,
        estado: { not: 'ANULADO' },
      },
      orderBy: { fecha: 'asc' },
      include: {
        cliente: { select: { id: true, nombre: true } },
      },
    })

    // === Consulta 6: Adjuntos del objeto ===
    const adjuntos = await adjuntoDocumentoRepository.listarPorReferencia(
      'CERTIFICACION_OBRA',
      objetoId,
    )

    // === Cálculos derivados ===
    // Fórmula núcleo única en src/domain/finanzas.ts (CAL-03). El campo
    // se normaliza con ?? 0 para mantener el comportamiento histórico
    // de esta ruta con objetos sin contrato inicial.
    const valorContratoInicial = Number(objeto.valorContratoInicial ?? 0)
    const contrato = {
      valorContratoInicial,
      suplemento1: Number(objeto.suplemento1 ?? 0),
      suplemento2: Number(objeto.suplemento2 ?? 0),
      suplemento3: Number(objeto.suplemento3 ?? 0),
      suplemento4: Number(objeto.suplemento4 ?? 0),
    }
    const suplementos = sumarSuplementos(contrato)

    const certificacionesMapeadas = certificaciones.map((c) => {
      const valorCert = Number(c.valorCertificado)
      const descuento = Number(c.descuentoMateriales)
      const totalFactura = valorCert - descuento
      const factor = c.factor ? Number(c.factor) : null
      const valorCalculado = factor !== null ? totalFactura * (factor / 100) : null
      // === SEGURIDAD: el factor y valorCalculado solo los ve el DUEÑO ===
      // ADMINISTRADOR y USUARIO no reciben estos datos sensibles en la
      // respuesta del API (aunque existan en BD).
      const puedeVerFactor = sesion.rol === 'DUEÑO'
      return {
        id: c.id,
        fecha: c.fecha,
        mes: c.mes,
        numeroFactura: c.numeroFactura,
        valorCertificado: valorCert,
        descuentoMateriales: descuento,
        totalFactura,
        factor: puedeVerFactor ? factor : null,
        valorCalculado: puedeVerFactor ? valorCalculado : null,
        pagada: c.pagada,
        estado: c.estado,
        constructorItem: c.constructorItem,
        elaboradoPor: c.elaboradoPor,
        aprobadoPor: c.aprobadoPor,
        observaciones: c.observaciones,
      }
    })

    const totalCertificado = certificacionesMapeadas.reduce(
      (s, c) => s + c.totalFactura,
      0,
    )
    const totalCertificadoBruto = certificacionesMapeadas.reduce(
      (s, c) => s + c.valorCertificado,
      0,
    )
    const totalDescuentoMateriales = certificacionesMapeadas.reduce(
      (s, c) => s + c.descuentoMateriales,
      0,
    )

    const certPagadas = certificacionesMapeadas.filter((c) => c.pagada)
    const totalPagado = certPagadas.reduce((s, c) => s + c.totalFactura, 0)
    const totalPendientePago = totalCertificado - totalPagado

    // Fórmula financiera núcleo única: src/domain/finanzas.ts (CAL-03)
    const { valorTotalContratado, pendientePorFacturar } =
      calcularValoresFinancieros(contrato, totalCertificado)
    const sobregirado = pendientePorFacturar < 0
    const porcentajeEjecucion =
      valorTotalContratado > 0
        ? (totalCertificado / valorTotalContratado) * 100
        : 0
    const porcentajePagado =
      totalCertificado > 0 ? (totalPagado / totalCertificado) * 100 : 0

    // Vales: total materiales (usando _count para cantidad)
    const valesMapeados = vales.map((v) => {
      return {
        id: v.id,
        fecha: v.fecha,
        estado: v.estado,
        cliente: v.cliente,
        totalMateriales: 0, // No hay precio unitario en MaterialVale; el total se calcula en la oferta
        cantidadMateriales: v._count.materiales,
        observaciones: v.observaciones,
      }
    })
    const totalVales = 0 // Se mantiene como 0 ya que el total real está en las ofertas

    // Ofertas
    const ofertasMapeadas = ofertas.map((o) => ({
      id: o.id,
      fecha: o.fecha,
      estado: o.estado,
      cliente: o.cliente,
      observaciones: o.observaciones,
      asociadoAFactura: o.asociadoAFactura,
    }))

    // Facturas comerciales
    const facturasMapeadas = facturasComerciales.map((f) => ({
      id: f.id,
      fecha: f.fecha,
      estado: f.estado,
      cliente: f.cliente,
      observaciones: f.observaciones,
    }))

    // === Agregación mensual para gráfico ===
    const MESES_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
    const tendenciaMensual = Array.from({ length: 12 }, (_, i) => ({
      mes: MESES_LABELS[i],
      valor: 0,
      pagado: 0,
      pendiente: 0,
    }))
    for (const c of certificacionesMapeadas) {
      const mesIdx = new Date(c.fecha).getUTCMonth()
      tendenciaMensual[mesIdx].valor += c.totalFactura
      if (c.pagada) {
        tendenciaMensual[mesIdx].pagado += c.totalFactura
      } else {
        tendenciaMensual[mesIdx].pendiente += c.totalFactura
      }
    }

    // === Cronograma de ejecución del objeto (v1.20.0 · v1.21.0) ===
    // Estado calculado en el DOMINIO con la modalidad de conteo
    // indicada (?modalidad=): la misma lógica que el detalle del
    // objeto y el de la obra.
    const datosCronograma = {
      fechaInicio: objeto.fechaInicio,
      fechaFin: objeto.fechaFin,
      terminada: objeto.terminada,
      fechaFinReal: objeto.fechaFinReal,
    }
    const infoCronograma = calcularEstadoCronograma(
      datosCronograma,
      undefined,
      'objeto',
      modalidad,
    )
    const progreso = progresoCronograma(datosCronograma, undefined, modalidad)

    // === Último Informe de Ejecución de Inversiones (v1.23.0) ===
    // El más reciente elaborado para el objeto (si existe): se
    // incorpora a la Ficha de Objetos del módulo Informes.
    const ultimoInformeEjecucion = await informeEjecucionRepository.obtenerUltimoPorObjeto(
      objetoId,
    )

    // === Alertas ===
    const alertas: Array<{ tipo: 'warning' | 'danger' | 'info'; mensaje: string }> = []
    // Alertas del cronograma de ejecución (según la modalidad).
    if (infoCronograma.estado === 'atrasada') {
      alertas.push({
        tipo: 'warning',
        mensaje: `Cronograma atrasado — ${infoCronograma.descripcion}`,
      })
    } else if (infoCronograma.estado === 'terminada-atraso') {
      alertas.push({
        tipo: 'warning',
        mensaje: `Cronograma cumplido con atraso — ${infoCronograma.descripcion}`,
      })
    } else if (
      infoCronograma.estado === 'en-termino' &&
      (infoCronograma.dias ?? 0) > 0 &&
      (infoCronograma.dias ?? 0) <= 5
    ) {
      alertas.push({
        tipo: 'info',
        mensaje: `Cronograma: ${infoCronograma.descripcion}`,
      })
    }
    if (sobregirado) {
      alertas.push({
        tipo: 'danger',
        mensaje: `Presupuesto sobregirado por ${Math.abs(pendientePorFacturar).toLocaleString('es-CU', { minimumFractionDigits: 2 })} CUP`,
      })
    }
    if (totalPendientePago > 0) {
      alertas.push({
        tipo: 'warning',
        mensaje: `${certificacionesMapeadas.length - certPagadas.length} certificación(es) pendiente(s) de pago por ${totalPendientePago.toLocaleString('es-CU', { minimumFractionDigits: 2 })} CUP`,
      })
    }
    if (certificacionesMapeadas.length === 0) {
      alertas.push({
        tipo: 'info',
        mensaje: 'Este objeto aún no tiene certificaciones registradas en el ejercicio activo.',
      })
    }

    return NextResponse.json({
      objeto: {
        id: objeto.id,
        nombre: objeto.nombre,
        constructorContratado: objeto.constructorContratado,
        constructorNit: objeto.constructorNit,
        numeroContrato: objeto.numeroContrato,
        entidadInversionistaNombre: objeto.entidadInversionistaNombre,
        entidadInversionistaNit: objeto.entidadInversionistaNit,
        obra: objeto.obra,
        usuario: objeto.usuario,
        ejercicio: objeto.ejercicio,
        createdAt: objeto.createdAt,
        // Cronograma de ejecución registrado en el objeto (v1.20.0):
        // las fechas crudas; el estado va en `cronograma`.
        fechaInicio: objeto.fechaInicio,
        fechaFin: objeto.fechaFin,
        terminada: objeto.terminada,
        fechaFinReal: objeto.fechaFinReal,
      },
      // Estado del cronograma calculado en la modalidad indicada
      // (domain/cronograma): estado, etiqueta, dias, descripcion,
      // variante + progreso [0..1] + cómo se contaron los días.
      cronograma: { ...infoCronograma, progreso },
      // Modalidad de conteo usada (v1.21.0): etiqueta y explicación
      // para mostrarla en el informe (transparencia del cálculo).
      cronogramaModalidad: { ...infoModalidad, valor: modalidad },
      // Último Informe de Ejecución de Inversiones elaborado (v1.23.0):
      // registro histórico con actores, cronograma y redacción del
      // estado de la inversión en su fecha. Null si nunca hubo.
      ultimoInformeEjecucion,
      finanzas: {
        valorContratoInicial,
        suplementos: {
          suplemento1: Number(objeto.suplemento1 ?? 0),
          suplemento2: Number(objeto.suplemento2 ?? 0),
          suplemento3: Number(objeto.suplemento3 ?? 0),
          suplemento4: Number(objeto.suplemento4 ?? 0),
        },
        valorTotalContratado,
        totalCertificado,
        totalCertificadoBruto,
        totalDescuentoMateriales,
        pendientePorFacturar,
        sobregirado,
        totalPagado,
        totalPendientePago,
        porcentajeEjecucion,
        porcentajePagado,
        cantidadCertificaciones: certificacionesMapeadas.length,
        cantidadPagadas: certPagadas.length,
        cantidadPendientes: certificacionesMapeadas.length - certPagadas.length,
      },
      certificaciones: certificacionesMapeadas,
      almacen: {
        vales: valesMapeados,
        totalVales,
        cantidadVales: valesMapeados.length,
        ofertas: ofertasMapeadas,
        cantidadOfertas: ofertasMapeadas.length,
        facturasComerciales: facturasMapeadas,
        cantidadFacturasComerciales: facturasMapeadas.length,
      },
      adjuntos: adjuntos.map((a) => ({
        id: a.id,
        nombre: a.nombre,
        url: a.url,
        tamaño: a.tamaño,
        mimeType: a.mimeType,
        createdAt: a.createdAt,
      })),
      tendenciaMensual,
      alertas,
    })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al generar informe'
    console.error('[API] Error en informe de objeto:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
