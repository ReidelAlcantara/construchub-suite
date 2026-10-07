// ===================================================================
// API ROUTE: /api/expedientes/detallado?objetoObraId=ID
// ===================================================================
// Devuelve el expediente ultradetallado de un objeto de obra con:
//   - Datos del objeto + obra + constructor
//   - Valores financieros (contrato, suplementos, total)
//   - Certificaciones (sin factor ni valorCalculado para no-DUEÑO)
//   - Cartas límites (resumen por especialidad)
//   - Áreas de ejecución (resumen por tipo de trabajo)
//   - Vales de salida asociados
//   - Facturas comerciales asociadas
//   - Fotos de obra
//   - Documentos del expediente
//   - Estado del expediente
//
// Excluye deliberadamente: factor calculado (solo DUEÑO en su informe)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import {
  calcularValoresFinancieros,
  sumarSuplementos,
} from '@/domain/finanzas'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

export async function GET(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json(
        { error: 'Sin sesión o ejercicio activo' },
        { status: 400 },
      )
    }

    const { searchParams } = new URL(request.url)
    const objetoObraId = searchParams.get('objetoObraId')
    if (!objetoObraId) {
      return NextResponse.json(
        { error: 'Parámetro objetoObraId requerido' },
        { status: 400 },
      )
    }

    const esDueno = sesion.rol === 'DUEÑO'

    // === Consulta principal: objeto + obra + certificaciones ===
    const objeto = await db.objetoObra.findFirst({
      where: { id: objetoObraId, deletedAt: null },
      include: {
        obra: {
          select: {
            id: true,
            nombre: true,
            instalacionHotelera: true,
            cadenaHotelera: true,
            habitacionesTotales: true,
          },
        },
        usuario: { select: { nombre: true } },
        ejercicio: { select: { anio: true } },
        certificacionesObra: {
          where: { estado: { not: 'ANULADO' } },
          orderBy: { fecha: 'desc' },
          include: {
            constructorItem: { select: { nombre: true } },
            elaboradoPor: { select: { nombre: true } },
            aprobadoPor: { select: { nombre: true } },
          },
        },
        valesSalida: {
          orderBy: { fecha: 'desc' },
          include: {
            cliente: { select: { nombre: true } },
            obra: { select: { nombre: true } },
          },
        },
        ofertasComerciales: {
          orderBy: { fecha: 'desc' },
          include: {
            cliente: { select: { nombre: true } },
          },
        },
        facturasComerciales: {
          orderBy: { fecha: 'desc' },
          include: {
            cliente: { select: { nombre: true } },
            oferta: { select: { fecha: true } },
          },
        },
        fotosObra: {
          orderBy: { fecha: 'desc' },
          take: 20, // últimas 20 fotos
        },
        expediente: {
          include: {
            documentos: {
              orderBy: { fecha: 'desc' },
              // v1.35.0: certificación revisada (actas de revisión)
              include: { certificacion: { select: { mes: true, numeroFactura: true } } },
            },
            // v1.35.0: elementos de la conformación del expediente
            solicitudesOferta: { orderBy: { createdAt: 'asc' } },
            representantesDesignados: { orderBy: { createdAt: 'asc' } },
            anotacionesLibroObra: { orderBy: { folio: 'asc' } },
          },
        },
      },
    })

    if (!objeto) {
      return NextResponse.json(
        { error: 'Objeto de obra no encontrado' },
        { status: 404 },
      )
    }

    // === Consultas paralelas: cartas límites + áreas ===
    const [cartasLimites, areasEjecucion] = await Promise.all([
      db.cartaLimite.findMany({
        where: { objetoObraId },
        include: {
          items: {
            orderBy: { orden: 'asc' },
            select: { valorTotal: true },
          },
        },
      }),
      db.areaEjecucion.findMany({
        where: { objetoObraId, padreId: null },
        include: {
          hijos: {
            include: {
              hijos: {
                include: {
                  cantidades: { select: { valorTotal: true, tipoTrabajo: true, unidad: true } },
                },
              },
              cantidades: { select: { valorTotal: true, tipoTrabajo: true, unidad: true } },
            },
          },
          cantidades: { select: { valorTotal: true, tipoTrabajo: true, unidad: true } },
        },
      }),
    ])

    // === Calcular totales financieros ===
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

    const certificacionesMapeadas = objeto.certificacionesObra.map((c) => {
      const valorCert = Number(c.valorCertificado)
      const descuento = Number(c.descuentoMateriales)
      const totalFactura = valorCert - descuento
      return {
        id: c.id,
        fecha: c.fecha.toISOString(),
        mes: c.mes,
        numeroFactura: c.numeroFactura,
        constructorNombre: c.constructorItem?.nombre ?? null,
        elaboradoPorNombre: c.elaboradoPor?.nombre ?? null,
        aprobadoPorNombre: c.aprobadoPor?.nombre ?? null,
        valorCertificado: valorCert,
        descuentoMateriales: descuento,
        totalFactura,
        // Factor y valorCalculado solo para DUEÑO
        factor: esDueno ? (c.factor ? Number(c.factor) : null) : null,
        valorCalculado: esDueno
          ? c.factor
            ? totalFactura * (Number(c.factor) / 100)
            : null
          : null,
        pagada: c.pagada,
        fechaPago: c.fechaPago?.toISOString() ?? null,
        mesPago: c.mesPago,
        estado: c.estado,
        observaciones: c.observaciones,
      }
    })

    const totalCertificado = certificacionesMapeadas.reduce(
      (s, c) => s + c.totalFactura,
      0,
    )
    // Fórmula financiera núcleo única: src/domain/finanzas.ts (CAL-03)
    const { valorTotalContratado, pendientePorFacturar } =
      calcularValoresFinancieros(contrato, totalCertificado)
    const totalPagado = certificacionesMapeadas
      .filter((c) => c.pagada)
      .reduce((s, c) => s + c.totalFactura, 0)
    const totalPendientePago = certificacionesMapeadas
      .filter((c) => !c.pagada)
      .reduce((s, c) => s + c.totalFactura, 0)

    // === Cartas límites resumen ===
    const cartasResumen = cartasLimites.map((carta) => {
      const valorTotal = carta.items.reduce(
        (s, it) => s + Number(it.valorTotal),
        0,
      )
      return {
        id: carta.id,
        especialidad: carta.especialidad,
        codigo: carta.codigo,
        titulo: carta.titulo,
        moneda: carta.moneda,
        estado: carta.estado,
        valorTotal,
        cantidadItems: carta.items.length,
      }
    })

    // === Áreas de ejecución resumen ===
    function contarCantidades(areas: any[]): { total: number; tipos: string[] } {
      let total = 0
      const tipos = new Set<string>()
      for (const area of areas) {
        for (const cant of area.cantidades ?? []) {
          total += cant.valorTotal ? Number(cant.valorTotal) : 0
          tipos.add(cant.tipoTrabajo)
        }
        if (area.hijos?.length > 0) {
          const sub = contarCantidades(area.hijos)
          total += sub.total
          sub.tipos.forEach((t) => tipos.add(t))
        }
      }
      return { total, tipos: Array.from(tipos) }
    }
    const areasResumen = contarCantidades(areasEjecucion)

    // === Vales mapeados ===
    const valesMapeados = objeto.valesSalida.map((v) => ({
      id: v.id,
      fecha: v.fecha.toISOString(),
      estado: v.estado,
      clienteNombre: v.cliente?.nombre ?? null,
      observaciones: v.observaciones,
    }))

    // === Facturas comerciales mapeadas ===
    const facturasMapeadas = objeto.facturasComerciales.map((f) => ({
      id: f.id,
      fecha: f.fecha.toISOString(),
      estado: f.estado,
      clienteNombre: f.cliente?.nombre ?? null,
      observaciones: f.observaciones,
    }))

    // === Fotos mapeadas ===
    const fotosMapeadas = objeto.fotosObra.map((f) => ({
      id: f.id,
      url: f.url,
      nombre: f.nombre,
      periodo: f.periodo,
      fecha: f.fecha.toISOString(),
      descripcion: f.descripcion,
    }))

    return NextResponse.json({
      objeto: {
        id: objeto.id,
        nombre: objeto.nombre,
        constructorContratado: objeto.constructorContratado,
        numeroContrato: objeto.numeroContrato,
        constructorNit: objeto.constructorNit,
        entidadInversionistaNombre: objeto.entidadInversionistaNombre,
        entidadInversionistaNit: objeto.entidadInversionistaNit,
        obraId: objeto.obraId,
        obra: objeto.obra,
        nombreResponsable: objeto.usuario.nombre,
        ejercicioAnio: objeto.ejercicio.anio,
        // v1.35.0: vínculos del expediente con el cronograma del objeto
        fechaInicio: objeto.fechaInicio?.toISOString() ?? null,
        fechaFin: objeto.fechaFin?.toISOString() ?? null,
        terminada: objeto.terminada,
        fechaFinReal: objeto.fechaFinReal?.toISOString() ?? null,
      },
      finanzas: {
        valorContratoInicial,
        suplementos,
        valorTotalContratado,
        totalCertificado,
        pendientePorFacturar,
        cantidadCertificaciones: certificacionesMapeadas.length,
        cantidadPagadas: certificacionesMapeadas.filter((c) => c.pagada).length,
        cantidadPendientes: certificacionesMapeadas.filter((c) => !c.pagada).length,
        totalPagado,
        totalPendientePago,
      },
      certificaciones: certificacionesMapeadas,
      cartasLimites: cartasResumen,
      areasEjecucion: {
        cantidadAreas: areasEjecucion.length,
        valorTotal: areasResumen.total,
        tiposTrabajo: areasResumen.tipos,
      },
      vales: valesMapeados,
      facturasComerciales: facturasMapeadas,
      fotos: fotosMapeadas,
      expediente: objeto.expediente
        ? {
            id: objeto.expediente.id,
            estado: objeto.expediente.estado,
            observaciones: objeto.expediente.observaciones,
            fechaApertura: objeto.expediente.fechaApertura.toISOString(),
            fechaCierre: objeto.expediente.fechaCierre?.toISOString() ?? null,
            // v1.35.0: campos de la solicitud de servicio y contrato
            solFechaSolicitud: objeto.expediente.solFechaSolicitud?.toISOString() ?? null,
            conFechaFirma: objeto.expediente.conFechaFirma?.toISOString() ?? null,
            conDocUrl: objeto.expediente.conDocUrl,
            documentos: objeto.expediente.documentos.map((d) => ({
              id: d.id,
              tipo: d.tipo,
              titulo: d.titulo,
              descripcion: d.descripcion,
              fecha: d.fecha.toISOString(),
              url: d.url,
              nombreArchivo: d.nombreArchivo,
              // v1.35.0: conformación
              resultado: d.resultado ?? 'N_A',
              numero: d.numero,
              refCertificacionId: d.refCertificacionId,
              certificacionMes: d.certificacion?.mes ?? null,
              certificacionNumeroFactura: d.certificacion?.numeroFactura ?? null,
            })),
            // v1.35.0: solicitudes de oferta (licitación)
            solicitudesOferta: objeto.expediente.solicitudesOferta.map((o) => ({
              id: o.id,
              expedienteId: o.expedienteId,
              constructorItemId: o.constructorItemId,
              constructorNombre: o.constructorNombre,
              constructorNit: o.constructorNit,
              fechaSolicitud: o.fechaSolicitud?.toISOString() ?? null,
              fechaOferta: o.fechaOferta?.toISOString() ?? null,
              valorOfertado: o.valorOfertado ? Number(o.valorOfertado) : null,
              plazoOfertado: o.plazoOfertado,
              estado: o.estado,
              observaciones: o.observaciones,
              docUrl: o.docUrl,
              docNombre: o.docNombre,
              createdAt: o.createdAt.toISOString(),
            })),
            // v1.35.0: representantes designados
            representantesDesignados: objeto.expediente.representantesDesignados.map((r) => ({
              id: r.id,
              expedienteId: r.expedienteId,
              rol: r.rol,
              entidadItemId: r.entidadItemId,
              entidadNombre: r.entidadNombre,
              representanteNombre: r.representanteNombre,
              cargo: r.cargo,
              fechaDesignacion: r.fechaDesignacion?.toISOString() ?? null,
              docUrl: r.docUrl,
              docNombre: r.docNombre,
              observaciones: r.observaciones,
              createdAt: r.createdAt.toISOString(),
            })),
            // v1.35.0: anotaciones del Libro de Obra
            anotacionesLibroObra: objeto.expediente.anotacionesLibroObra.map((a) => ({
              id: a.id,
              expedienteId: a.expedienteId,
              folio: a.folio,
              fecha: a.fecha.toISOString(),
              descripcion: a.descripcion,
              realizadaPorNombre: a.realizadaPorNombre,
              adjuntoUrl: a.adjuntoUrl,
              adjuntoNombre: a.adjuntoNombre,
              createdAt: a.createdAt.toISOString(),
            })),
          }
        : null,
    })
  } catch (error) {
    const mensaje =
      error instanceof Error ? error.message : 'Error al cargar expediente detallado'
    console.error('[API] Error en expediente detallado:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
