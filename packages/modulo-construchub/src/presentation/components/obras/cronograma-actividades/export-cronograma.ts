'use client'

// ===================================================================
// EXPORTACIÓN DEL CRONOGRAMA DEL OBJETO (v1.31.0)
// ===================================================================
// Genera el documento de la reunión con UN clic — el que hoy se pega
// a mano en Word: PDF (identidad corporativa del kit de diseño) y
// Excel (hojas por sección), ambos 100% en el cliente:
//
//   1. Resumen del objeto y del cronograma (KPIs + plazo + modalidad)
//   2. Cronograma (mini-Gantt vectorial con línea de hoy, ruta
//      crítica, línea base y días de paro técnico)
//   3. Informe de actividades y atrasos (días · semanas · meses)
//   4. Curva S (gráfico de líneas + tabla por período, SPI/CPI)
//   5. Físico-financiero mensual (plan físico/financiero vs real)
//   6. Paros técnicos registrados (los días que no consumen plazo)
//   7. Línea base: desvíos del plan contra la base congelada
//   8. Pronóstico de terminación + alertas proactivas (v1.33.0)
//
// El cálculo ya viene hecho (dominio puro); aquí solo se dibuja.
// Compartido web + desktop (jsPDF + autoTable + xlsx).
// ===================================================================

import jsPDF from 'jspdf'
import {
  formatFechaUTC,
} from '../../../../lib/format'
import {
  aFechaDia,
  type DatosActividad,
  type InfoAtrasoActividad,
  type InfoCurvaS,
  type InfoFisicoFinanciero,
  type InformeAtrasos,
  type InfoLineaBase,
  type PlazoObjeto,
  type PronosticoCronograma,
  type AlertaCronograma,
  type RedCPM,
} from '../../../../domain/cronograma-actividades'
import {
  diasParoEnRango,
  expandirParos,
  isoSoloFecha,
  modalidadDiasInfo,
  type ModalidadDiasPlazo,
  type ParoTecnico,
} from '../../../../domain/cronograma'
import { exportarExcel, type HojaExcel } from '../../../../lib/export-excel'
import {
  PDF_C,
  asegurarEspacio,
  bloqueVacio,
  cabeceraPDF,
  filaKPIs,
  finalY,
  leyenda,
  metricasPagina,
  nota,
  pieDePagina,
  tablaPDF,
  tituloSeccion,
  type RGB,
} from '../../compartidos/pdf-kit'

// -------------------------------------------------------------------
// Datos que el panel prepara para exportar (todo ya calculado)
// -------------------------------------------------------------------

export interface DatosExportCronograma {
  objeto: {
    nombre: string
    numeroContrato?: string | null
    constructorContratado: string
    obraNombre: string
  }
  plazo: PlazoObjeto
  modalidad: ModalidadDiasPlazo
  actividades: readonly DatosActividad[]
  infos: Record<string, InfoAtrasoActividad>
  red: RedCPM
  /** Informe de atrasos (de las marcadas, o del total si ninguna). */
  informe: InformeAtrasos
  curva: InfoCurvaS
  fisicoFinanciero: InfoFisicoFinanciero
  paros: readonly ParoTecnico[]
  lineaBase: InfoLineaBase | null
  baseVigenteFecha: string | null
  avancePromedio: number | null
  /** v1.33.0: pronóstico de terminación (null si no pudo calcularse). */
  pronostico?: PronosticoCronograma | null
  /** v1.33.0: alertas proactivas (sección del informe). */
  alertas?: readonly AlertaCronograma[]
}

/** "12 ene 26" compacto para celdas densas. */
function fechaCorta(f: Date | null): string {
  if (!f) return '—'
  return f.toLocaleDateString('es-CU', { day: '2-digit', month: 'short', year: '2-digit', timeZone: 'UTC' })
}

/** Nombre base del archivo: cronograma-<objeto>-<fecha>. */
function nombreArchivo(datos: DatosExportCronograma): string {
  const hoy = new Date().toISOString().slice(0, 10)
  const slug = datos.objeto.nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return `cronograma-${slug || 'objeto'}-${hoy}`
}

// -------------------------------------------------------------------
// PDF
// -------------------------------------------------------------------

export function exportarCronogramaPDF(datos: DatosExportCronograma): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const { pageW, margin, contentW } = metricasPagina(doc)
  const infoMod = modalidadDiasInfo(datos.modalidad)

  const plazoIni = aFechaDia(datos.plazo.inicio)
  const plazoFin = aFechaDia(datos.plazo.fin)
  const parosSet = expandirParos(datos.paros)
  const totalParoDias = diasParoEnRango(
    parosSet,
    plazoIni ?? new Date(Date.UTC(2000, 0, 1)),
    plazoFin ?? new Date(Date.UTC(2100, 0, 1)),
  )

  // === Cabecera (membrete del objeto) ===
  let y = cabeceraPDF(doc, {
    titulo: 'Informe del cronograma de actividades',
    subtitulo: `${datos.objeto.nombre} · ${datos.objeto.obraNombre}`,
    meta: [
      `Constructor: ${datos.objeto.constructorContratado}`,
      datos.objeto.numeroContrato ? `Contrato: ${datos.objeto.numeroContrato}` : null,
      `Conteo: ${infoMod.etiqueta}`,
      `Generado: ${new Date().toLocaleDateString('es-CU')}`,
    ].filter((s): s is string => s !== null),
    confidencial: true,
  })

  // === 1. Resumen ===
  y = tituloSeccion(doc, y, 1, 'Resumen del cronograma')
  y = filaKPIs(doc, y, [
    { label: 'Actividades', value: String(datos.actividades.length), color: PDF_C.primary },
    {
      label: 'Ruta crítica',
      value: String(datos.red.rutaCritica.length),
      color: PDF_C.red,
    },
    {
      label: 'Atrasadas',
      value: String(datos.actividades.filter((a) => datos.infos[a.id]?.atrasada).length),
      color: PDF_C.amber,
    },
    {
      label: 'Avance promedio',
      value: datos.avancePromedio !== null ? `${datos.avancePromedio}%` : '—',
      color: PDF_C.emerald,
    },
  ])
  y = filaKPIs(doc, y, [
    {
      label: 'SPI (cumplimiento plan)',
      value: datos.curva.spi !== null ? datos.curva.spi.toFixed(2) : '—',
      color: datos.curva.spi !== null && datos.curva.spi < 1 ? PDF_C.red : PDF_C.emerald,
    },
    {
      label: 'CPI (eficiencia costo)',
      value: datos.curva.cpi !== null ? datos.curva.cpi.toFixed(2) : '—',
      color: datos.curva.cpi !== null && datos.curva.cpi < 1 ? PDF_C.amber : PDF_C.emerald,
    },
    {
      label: 'Plazo del objeto',
      value: plazoIni && plazoFin ? `${fechaCorta(plazoIni)} → ${fechaCorta(plazoFin)}` : 'sin plazo',
      color: PDF_C.accent,
    },
    {
      label: 'Días de paro técnico',
      value: totalParoDias > 0 ? `${totalParoDias} exentos` : 'ninguno',
      color: PDF_C.blue,
    },
  ])
  y = nota(doc, y + 2, `Unidad de conteo: ${infoMod.unidadPlural} (${infoMod.descripcion})${totalParoDias > 0 ? '. Los días de paro técnico registrados no consumen plazo.' : '.'}`)

  // === 2. Cronograma (mini-Gantt vectorial) ===
  y = asegurarEspacio(doc, y, 60)
  y = tituloSeccion(doc, y, 2, 'Cronograma de ejecución')
  y = dibujarGanttPDF(doc, y, datos, parosSet)

  // === 3. Actividades y atrasos ===
  y = asegurarEspacio(doc, y, 50)
  y = tituloSeccion(doc, y, 3, 'Actividades y atrasos')
  {
    const filas = datos.actividades.map((a) => {
      const info = datos.infos[a.id]
      const nodo = datos.red.nodos[a.id]
      const ini = aFechaDia(a.fechaInicio) ?? nodo?.es ?? null
      const fin = aFechaDia(a.fechaFin) ?? nodo?.ef ?? null
      const d = info?.desglose
      // v1.32.0: fechas reales de ejecución (inicio real → fin real/hoy).
      const iR = aFechaDia(a.fechaInicioReal)
      const fR = aFechaDia(a.fechaFinReal)
      const real = iR
        ? `${fechaCorta(iR)}${fR ? ` → ${fechaCorta(fR)}` : ' → hoy'}`
        : '—'
      return [
        a.codigo ?? '',
        a.nombre,
        fechaCorta(ini),
        fechaCorta(fin),
        real,
        a.esHito ? 'hito' : `${Math.round(a.progreso)}%`,
        info?.critica || nodo?.critica ? 'sí' : '',
        d?.dias !== null && d?.dias !== undefined
          ? `${d.dias} d (${d.semanas ?? '—'} sem · ${d.textoMeses || '—'})`
          : (info?.descripcion ?? '—').slice(0, 60),
      ]
    })
    if (filas.length === 0) {
      y = bloqueVacio(doc, y, 'El objeto no tiene actividades registradas.')
    } else {
      tablaPDF(doc, {
        startY: y,
        head: [['Código', 'Actividad', 'Inicio', 'Fin', 'Real', 'Avance', 'Crítica', 'Estado / atraso']],
        body: filas,
        columnStyles: {
          0: { cellWidth: 16 },
          1: { cellWidth: 48 },
          2: { cellWidth: 17, halign: 'center' as const },
          3: { cellWidth: 17, halign: 'center' as const },
          4: { cellWidth: 24, halign: 'center' as const },
          5: { cellWidth: 13, halign: 'center' as const },
          6: { cellWidth: 12, halign: 'center' as const },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 7) {
            const a = datos.actividades[data.row.index]
            const info = datos.infos[a?.id ?? '']
            if (info?.variante === 'danger') data.cell.styles.textColor = PDF_C.red
            else if (info?.variante === 'warning') data.cell.styles.textColor = PDF_C.amber
            else if (info?.variante === 'success') data.cell.styles.textColor = PDF_C.emerald
          }
          // v1.32.0: la columna Real en esmeralda (identidad de la
          // barra real del Gantt).
          if (data.section === 'body' && data.column.index === 4) {
            const a = datos.actividades[data.row.index]
            if (a?.fechaInicioReal) data.cell.styles.textColor = PDF_C.emerald
          }
        },
      })
      y = finalY(doc) + 4
      // Resumen del informe de atrasos.
      y = nota(doc, y, datos.informe.resumen)
    }
  }

  // === 4. Curva S ===
  y = asegurarEspacio(doc, y, 70)
  y = tituloSeccion(doc, y, 4, 'Curva S (valor ganado)')
  {
    if (datos.curva.puntos.length === 0 || datos.curva.pvTotal <= 0) {
      y = bloqueVacio(doc, y, 'Sin actividades con plan: no hay curva S que trazar.')
    } else {
      y = dibujarCurvaSPDF(doc, y, datos.curva)
      const unidad = datos.curva.conCostos ? 'CUP' : '% físico'
      tablaPDF(doc, {
        startY: y + 2,
        head: [['Período', `Plan (PV) ${unidad}`, `Ejecutado (EV) ${unidad}`, 'Costo real (AC)', 'Certificado CUP']],
        body: datos.curva.puntos.map((p) => [
          p.etiqueta,
          String(Math.round(p.pv).toLocaleString('es-CU')),
          String(Math.round(p.ev).toLocaleString('es-CU')),
          p.ac > 0 ? String(Math.round(p.ac).toLocaleString('es-CU')) : '—',
          p.certificado > 0 ? String(Math.round(p.certificado).toLocaleString('es-CU')) : '—',
        ]),
        columnStyles: {
          1: { halign: 'right' as const },
          2: { halign: 'right' as const },
          3: { halign: 'right' as const },
          4: { halign: 'right' as const },
        },
      })
      y = finalY(doc) + 4
      y = nota(doc, y, `${datos.curva.diagnostico} Ponderación: ${datos.curva.conCostos ? 'por costos planificados' : 'física (por duración).'}`)
    }
  }

  // === 5. Físico-financiero ===
  y = asegurarEspacio(doc, y, 50)
  y = tituloSeccion(doc, y, 5, 'Físico-financiero mensual')
  {
    const ff = datos.fisicoFinanciero
    if (ff.filas.length === 0) {
      y = bloqueVacio(doc, y, 'Sin plan físico que comparar.')
    } else {
      tablaPDF(doc, {
        startY: y,
        head: [['Mes', 'Plan fís. %', 'Real fís. %', 'Plan CUP', 'Certificado CUP', 'Acum. plan %', 'Acum. real %']],
        body: ff.filas.map((f) => [
          f.etiqueta,
          `${f.planFisicoPct}%`,
          `${f.realFisicoPct}%`,
          ff.conCostos ? Math.round(f.planFinanciero).toLocaleString('es-CU') : '—',
          Math.round(f.certificado).toLocaleString('es-CU'),
          `${f.planAcumuladoPct}%`,
          `${f.realAcumuladoPct}%`,
        ]),
        columnStyles: {
          1: { halign: 'right' as const },
          2: { halign: 'right' as const },
          3: { halign: 'right' as const },
          4: { halign: 'right' as const },
          5: { halign: 'right' as const },
          6: { halign: 'right' as const },
        },
      })
      y = finalY(doc) + 4
      y = nota(doc, y, ff.resumen)
    }
  }

  // === 6. Paros técnicos ===
  y = asegurarEspacio(doc, y, 30)
  y = tituloSeccion(doc, y, 6, 'Paros técnicos registrados')
  {
    if (datos.paros.length === 0) {
      y = bloqueVacio(doc, y, 'El objeto no tiene días de paro técnico registrados.')
    } else {
      tablaPDF(doc, {
        startY: y,
        head: [['Desde', 'Hasta', 'Días', 'Motivo']],
        body: datos.paros.map((p) => [
          formatFechaUTC(p.inicio),
          p.fin ? formatFechaUTC(p.fin) : '—',
          String(
            diasParoEnRango([p], new Date(`${p.inicio}T00:00:00Z`), new Date(`${(p.fin ?? p.inicio).slice(0, 10)}T00:00:00Z`)),
          ),
          p.motivo ?? '—',
        ]),
        columnStyles: { 2: { halign: 'center' as const } },
      })
      y = finalY(doc) + 4
      y = nota(
        doc,
        y,
        `Los ${totalParoDias} días de paro técnico NO consumen plazo: el atraso del objeto y de sus actividades se cuenta sin ellos.`,
      )
    }
  }

  // === 7. Línea base ===
  y = asegurarEspacio(doc, y, 40)
  y = tituloSeccion(doc, y, 7, 'Línea base del cronograma')
  {
    const lb = datos.lineaBase
    if (!lb || !datos.baseVigenteFecha) {
      y = bloqueVacio(doc, y, 'El objeto no tiene una línea base congelada. Congélela desde el panel para comparar replanificaciones.')
    } else {
      y = filaKPIs(doc, y, [
        { label: 'Congelada', value: formatFechaUTC(datos.baseVigenteFecha), color: PDF_C.primary },
        { label: 'Corridas', value: String(lb.corridas), color: lb.corridas > 0 ? PDF_C.amber : PDF_C.emerald },
        { label: 'Nuevas / eliminadas', value: `${lb.nuevas} / ${lb.eliminadas}`, color: PDF_C.accent },
        {
          label: 'Fin del plan vs base',
          value: lb.desfaseFinProyectoDias !== null ? `${lb.desfaseFinProyectoDias > 0 ? '+' : ''}${lb.desfaseFinProyectoDias} d` : '—',
          color: (lb.desfaseFinProyectoDias ?? 0) > 0 ? PDF_C.red : PDF_C.emerald,
        },
      ])
      y = nota(doc, y + 2, lb.resumen)
      const desvios = lb.filas.filter((f) => f.estado !== 'igual')
      if (desvios.length > 0) {
        tablaPDF(doc, {
          startY: y + 2,
          head: [['Actividad', 'Estado', 'Fin en la base', 'Fin actual', 'Desfase']],
          body: desvios.slice(0, 40).map((f) => [
            `${f.codigo ? `${f.codigo} · ` : ''}${f.nombre}`,
            f.estado,
            fechaCorta(f.baseFin),
            fechaCorta(f.actualFin),
            f.estado === 'corrida' && f.desfaseFinDias !== null ? `${f.desfaseFinDias > 0 ? '+' : ''}${f.desfaseFinDias} d` : '—',
          ]),
          columnStyles: { 4: { halign: 'center' as const } },
          didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 4) {
              const texto = String(data.cell.raw ?? '')
              if (texto.startsWith('+')) data.cell.styles.textColor = PDF_C.red
            }
          },
        })
        y = finalY(doc) + 4
        if (desvios.length > 40) {
          y = nota(doc, y, `…y ${desvios.length - 40} desvíos más (la tabla muestra los 40 primeros).`)
        }
      }
    }
  }

  // === 8. Pronóstico de terminación y alertas (v1.33.0) ===
  y = asegurarEspacio(doc, y, 40)
  y = tituloSeccion(doc, y, 8, 'Pronóstico de terminación y alertas')
  {
    const pr = datos.pronostico ?? null
    const alertas = datos.alertas ?? []
    if (!pr || !pr.finPronostico) {
      y = bloqueVacio(doc, y, 'El cronograma no tiene plan suficiente para pronosticar la terminación.')
    } else {
      const desvio = pr.desvioPlazoDias
      y = filaKPIs(doc, y, [
        { label: 'Fin del plan', value: fechaCorta(pr.finPlan), color: PDF_C.primary },
        { label: 'Fin pronosticado', value: fechaCorta(pr.finPronostico), color: PDF_C.amber },
        {
          label: 'Desvío vs plazo',
          value:
            desvio !== null
              ? desvio > 0
                ? `+${desvio} d`
                : 'en plazo'
              : 'sin plazo',
          color: desvio !== null && desvio > 0 ? PDF_C.red : PDF_C.emerald,
        },
        {
          label: 'Alertas activas',
          value: String(alertas.length),
          color: alertas.some((a) => a.severidad === 'danger') ? PDF_C.red : alertas.length > 0 ? PDF_C.amber : PDF_C.emerald,
        },
      ])
      y = nota(doc, y + 2, pr.resumen)
      // Alertas (máx 20, ordenadas por severidad como vienen).
      if (alertas.length > 0) {
        tablaPDF(doc, {
          startY: y + 2,
          head: [['Sev.', 'Alerta', 'Detalle']],
          body: alertas.slice(0, 20).map((a) => [
            a.severidad === 'danger' ? 'CRÍTICA' : a.severidad === 'warning' ? 'atenta' : 'info',
            a.titulo,
            a.detalle,
          ]),
          columnStyles: { 0: { cellWidth: 14 } },
          didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 0) {
              const alerta = alertas[data.row.index]
              if (alerta?.severidad === 'danger') data.cell.styles.textColor = PDF_C.red
              else if (alerta?.severidad === 'warning') data.cell.styles.textColor = PDF_C.amber
              else data.cell.styles.textColor = PDF_C.blue
            }
          },
        })
        y = finalY(doc) + 4
        if (alertas.length > 20) {
          y = nota(doc, y, `…y ${alertas.length - 20} alertas más.`)
        }
      }
      // Proyecciones que se alargan (las que explican el desvío).
      const alargadas = pr.proyecciones
        .filter((p) => p.base !== 'terminada' && p.finPronostico && (p.desfaseDias ?? 0) > 0)
        .sort((a, b) => (b.desfaseDias ?? 0) - (a.desfaseDias ?? 0))
        .slice(0, 12)
      if (alargadas.length > 0) {
        tablaPDF(doc, {
          startY: y + 2,
          head: [['Actividad', 'Fin plan', 'Fin pron.', 'Desfase', 'Base']],
          body: alargadas.map((p) => [
            p.nombre,
            fechaCorta(p.finPlan),
            fechaCorta(p.finPronostico),
            `+${p.desfaseDias} d`,
            p.base,
          ]),
          columnStyles: {
            1: { halign: 'center' as const, cellWidth: 18 },
            2: { halign: 'center' as const, cellWidth: 18 },
            3: { halign: 'center' as const, cellWidth: 16 },
            4: { cellWidth: 20 },
          },
          didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 3) {
              data.cell.styles.textColor = PDF_C.red
            }
          },
        })
        y = finalY(doc) + 4
        y = nota(
          doc,
          y,
          'Pronóstico: ritmo real observado (avance ÷ días contables ejecutados, sin días de paro); sin ejecución registrada se proyecta desde hoy con la duración de plan; las futuras siguen el plan.',
        )
      }
    }
  }

  void pageW
  void contentW
  void margin

  pieDePagina(doc, {
    informe: 'Informe del cronograma de actividades',
    detalle: datos.objeto.nombre,
    confidencial: true,
  })
  doc.save(`${nombreArchivo(datos)}.pdf`)
}

// -------------------------------------------------------------------
// Mini-Gantt vectorial
// -------------------------------------------------------------------

function dibujarGanttPDF(
  doc: jsPDF,
  y0: number,
  datos: DatosExportCronograma,
  parosSet: ReadonlySet<string>,
): number {
  const { pageH, margin, contentW } = metricasPagina(doc)
  const nombreW = 62
  const ganttW = contentW - nombreW
  const altoFila = 4.6
  const altoCab = 7

  // Filas con plan efectivo (mismo criterio que la vista Gantt).
  const filas = datos.actividades
    .map((a) => {
      const nodo = datos.red.nodos[a.id]
      return {
        act: a,
        inicio: aFechaDia(a.fechaInicio) ?? nodo?.es ?? null,
        fin: aFechaDia(a.fechaFin) ?? nodo?.ef ?? null,
        critica: nodo?.critica ?? false,
      }
    })
    .filter((f) => f.inicio && f.fin)
    .sort((a, b) => (a.inicio?.getTime() ?? 0) - (b.inicio?.getTime() ?? 0))

  if (filas.length === 0) {
    return bloqueVacio(doc, y0, 'Sin actividades con fechas: no hay barras que dibujar.')
  }

  // Rango: actividades + plazo del objeto.
  const plazoIni = aFechaDia(datos.plazo.inicio)
  const plazoFin = aFechaDia(datos.plazo.fin)
  // v1.33.0: proyección por id (el segmento del pronóstico también
  // debe caber en el lienzo).
  const pronPorId = new Map(
    (datos.pronostico?.proyecciones ?? []).map((p) => [p.actividadId, p]),
  )
  let min = filas[0]?.inicio as Date
  let max = filas[0]?.fin as Date
  for (const f of filas) {
    if (f.inicio && f.inicio.getTime() < min.getTime()) min = f.inicio
    if (f.fin && f.fin.getTime() > max.getTime()) max = f.fin
    const fp = pronPorId.get(f.act.id)?.finPronostico
    if (fp && fp.getTime() > max.getTime()) max = fp
  }
  if (plazoIni && plazoIni.getTime() < min.getTime()) min = plazoIni
  if (plazoFin && plazoFin.getTime() > max.getTime()) max = plazoFin
  const DIA_MS = 86400000
  const totalDias = Math.max(7, Math.round((max.getTime() - min.getTime()) / DIA_MS) + 1)
  const xDe = (f: Date) => margin + nombreW + (Math.round((f.getTime() - min.getTime()) / DIA_MS) / totalDias) * ganttW

  // Base por id (para el contorno de la línea base).
  const basePorId = new Map((datos.lineaBase?.filas ?? []).map((f) => [f.actividadId, f]))

  let y = y0
  let indice = 0
  const HOY = new Date()
  const hoyUTC = new Date(Date.UTC(HOY.getUTCFullYear(), HOY.getUTCMonth(), HOY.getUTCDate()))
  const xHoy = xDe(hoyUTC)

  const chunk = (porPagina: number) => Math.max(1, Math.min(porPagina, filas.length - indice))

  while (indice < filas.length) {
    const caben = Math.floor((pageH - y - altoCab - 22) / altoFila)
    const n = chunk(Math.max(4, Math.min(caben, 26)))
    const altoCuerpo = n * altoFila

    // Cabecera de meses.
    doc.setFillColor(...PDF_C.light)
    doc.rect(margin, y, contentW, altoCab, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6)
    doc.setTextColor(...PDF_C.muted)
    doc.text('Actividad', margin + 2, y + altoCab - 2.5)
    let cursor = new Date(min.getTime())
    while (cursor.getTime() <= max.getTime()) {
      const y0m = cursor.getUTCFullYear()
      const m = cursor.getUTCMonth()
      const finMes = new Date(Date.UTC(y0m, m + 1, 0))
      const xI = xDe(cursor)
      const xF = Math.min(xDe(finMes), margin + contentW)
      doc.setTextColor(...PDF_C.dark)
      doc.text(`${m + 1}/${String(y0m).slice(2)}`, xI + 1.5, y + altoCab - 2.5)
      doc.setDrawColor(...PDF_C.line)
      doc.setLineWidth(0.15)
      doc.line(xF, y, xF, y + altoCab + altoCuerpo)
      cursor = new Date(Date.UTC(y0m, m + 1, 1))
    }
    doc.setTextColor(...PDF_C.dark)

    // Rejilla horizontal suave + barras.
    for (let i = 0; i < n; i++) {
      const f = filas[indice + i] as { act: DatosActividad; inicio: Date | null; fin: Date | null; critica: boolean }
      const filaY = y + altoCab + i * altoFila
      if (i % 2 === 1) {
        doc.setFillColor(...PDF_C.lighter)
        doc.rect(margin, filaY, contentW, altoFila, 'F')
      }
      // Nombre (truncado).
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6)
      doc.setTextColor(...PDF_C.text)
      const nombre = `${f.act.codigo ? `${f.act.codigo} ` : ''}${f.act.nombre}`
      const nombreRecortado = doc.splitTextToSize(nombre, nombreW - 4)[0] ?? nombre
      doc.text(nombreRecortado, margin + 2, filaY + altoFila - 1.4)
      if (f.act.esHito) {
        // Hito: rombo.
        const x = xDe(f.inicio as Date)
        doc.setFillColor(...PDF_C.amber)
        doc.circle(x, filaY + altoFila / 2, 1.3, 'F')
        continue
      }
      const xi = xDe(f.inicio as Date)
      const xf = Math.max(xDe(f.fin as Date), xi + 0.8)
      const info = datos.infos[f.act.id]
      let color: RGB = PDF_C.primary
      if (info?.variante === 'danger') color = PDF_C.red
      else if (info?.variante === 'warning') color = PDF_C.amber
      else if (info?.variante === 'success') color = PDF_C.emerald
      // Barra (borde si crítica).
      doc.setFillColor(...color)
      doc.roundedRect(xi, filaY + 1, xf - xi, altoFila - 2, 0.5, 0.5, f.critica ? 'FD' : 'F')
      if (f.critica) {
        doc.setDrawColor(...PDF_C.red)
        doc.setLineWidth(0.3)
        doc.roundedRect(xi, filaY + 1, xf - xi, altoFila - 2, 0.5, 0.5, 'S')
      }
      // Avance: relleno interior hasta el % (tono más profundo).
      const avance = Math.max(0, Math.min(100, f.act.progreso)) / 100
      if (avance > 0) {
        doc.setFillColor(...PDF_C.primaryDark)
        doc.roundedRect(xi, filaY + 1, Math.max((xf - xi) * avance, 0.6), altoFila - 2, 0.5, 0.5, 'F')
      }
      // Línea base: contorno punteado del plan congelado.
      const lb = basePorId.get(f.act.id)
      if (lb?.baseInicio && lb?.baseFin) {
        const bi = xDe(lb.baseInicio)
        const bf = Math.max(xDe(lb.baseFin), bi + 0.8)
        doc.setDrawColor(...PDF_C.muted)
        doc.setLineWidth(0.25)
        doc.setLineDashPattern([0.7, 0.5], 0)
        doc.rect(bi, filaY + altoFila - 1.3, bf - bi, 0.8, 'S')
        doc.setLineDashPattern([], 0)
      }
      // v1.32.0: barra REAL (esmeralda sólida, base de la fila) —
      // de la fecha de inicio real a la de fin real (u hoy).
      const iR = aFechaDia(f.act.fechaInicioReal)
      if (iR) {
        const fR = aFechaDia(f.act.fechaFinReal) ?? hoyUTC
        const xr = Math.max(xDe(iR), margin + nombreW)
        const xfr = Math.max(xDe(fR), xr + 0.6)
        doc.setFillColor(...PDF_C.emerald)
        doc.rect(xr, filaY + altoFila - 0.75, xfr - xr, 0.7, 'F')
      }
      // v1.33.0: SEGMENTO DEL PRONÓSTICO — tramo punteado ámbar del
      // fin del plan al fin pronosticado cuando la proyección se
      // alarga (ritmo real o ventana desplazada).
      const proy = pronPorId.get(f.act.id)
      const fp = proy?.finPronostico
      if (
        fp &&
        !f.act.terminada &&
        fp.getTime() > (f.fin?.getTime() ?? 0)
      ) {
        const xfP = xDe(fp)
        if (xfP > xf) {
          doc.setDrawColor(...PDF_C.amber)
          doc.setLineWidth(0.3)
          doc.setLineDashPattern([0.8, 0.6], 0)
          doc.roundedRect(xf + 0.2, filaY + 1, Math.max(xfP - xf - 0.2, 0.6), altoFila - 2, 0.5, 0.5, 'S')
          doc.setLineDashPattern([], 0)
        }
      }
    }

    // Días de paro técnico: franjas verticales suaves (máx 60 líneas).
    // Azul claro sólido (pre-mezclado; jsPDF 4 no expone opacidades).
    const AZUL_PARO: RGB = [204, 225, 255]
    let dibujados = 0
    let cursorP = new Date(min.getTime())
    while (cursorP.getTime() <= max.getTime() && dibujados < 60) {
      if (parosSet.has(isoSoloFecha(cursorP))) {
        doc.setFillColor(...AZUL_PARO)
        doc.rect(xDe(cursorP), y + altoCab, Math.max(ganttW / totalDias, 0.3), altoCuerpo, 'F')
        dibujados++
      }
      cursorP = new Date(cursorP.getTime() + DIA_MS)
    }

    // Línea de HOY.
    if (xHoy >= margin + nombreW && xHoy <= margin + contentW) {
      doc.setDrawColor(...PDF_C.amber)
      doc.setLineWidth(0.4)
      doc.setLineDashPattern([1.4, 1], 0)
      doc.line(xHoy, y, xHoy, y + altoCab + altoCuerpo)
      doc.setLineDashPattern([], 0)
    }

    indice += n
    y = y + altoCab + altoCuerpo + 2
    if (indice < filas.length) {
      doc.addPage()
      y = margin + 6
    }
  }

  // Leyenda.
  y = leyenda(doc, margin, y, [
    { etiqueta: 'plan', color: PDF_C.primary },
    { etiqueta: 'vencida', color: PDF_C.red },
    { etiqueta: 'terminada', color: PDF_C.emerald },
    { etiqueta: 'ruta crítica (borde)', color: PDF_C.red },
    { etiqueta: 'real (barra inferior)', color: PDF_C.emerald },
    { etiqueta: 'línea base (contorno)', color: PDF_C.muted },
    { etiqueta: 'paro técnico (franja)', color: PDF_C.blue },
    ...(datos.pronostico
      ? [{ etiqueta: 'pronóstico (tramo punteado)', color: PDF_C.amber }]
      : []),
  ])
  return y + 2
}

// -------------------------------------------------------------------
// Curva S (gráfico de líneas)
// -------------------------------------------------------------------

function dibujarCurvaSPDF(doc: jsPDF, y0: number, curva: InfoCurvaS): number {
  const { margin, contentW } = metricasPagina(doc)
  const W = contentW
  const H = 58
  const PAD = { top: 4, right: 2, bottom: 10, left: 24 }
  const wGraf = W - PAD.left - PAD.right
  const hGraf = H - PAD.top - PAD.bottom
  const n = curva.puntos.length
  const maxV =
    Math.max(
      curva.pvTotal,
      ...curva.puntos.map((p) => Math.max(p.pv, p.ev, p.ac, p.certificado)),
    ) || 1
  const xAt = (i: number) => margin + PAD.left + (i / Math.max(1, n - 1)) * wGraf
  const yAt = (v: number) => y0 + PAD.top + hGraf - (v / maxV) * hGraf
  const fmt = (v: number) => {
    if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
    if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)}k`
    return String(Math.round(v))
  }

  // Rejilla + eje Y.
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(5.5)
  for (let g = 0; g <= 4; g++) {
    const v = (maxV * g) / 4
    const gy = yAt(v)
    doc.setDrawColor(...PDF_C.line)
    doc.setLineWidth(0.15)
    doc.line(margin + PAD.left, gy, margin + W - PAD.right, gy)
    doc.setTextColor(...PDF_C.soft)
    doc.text(fmt(v), margin + PAD.left - 2, gy + 1.6, { align: 'right' })
  }
  // Eje X: etiqueta cada ~10 puntos.
  const paso = Math.max(1, Math.ceil(n / 10))
  curva.puntos.forEach((p, i) => {
    if (i % paso === 0 || i === n - 1) {
      doc.setTextColor(...PDF_C.muted)
      doc.text(p.etiqueta, xAt(i), y0 + H - 3, { align: 'center' })
    }
  })

  // Series.
  const serie = (campo: 'pv' | 'ev' | 'ac' | 'certificado', color: RGB, dashed: boolean) => {
    doc.setDrawColor(...color)
    doc.setLineWidth(dashed ? 1 : 1.4)
    if (dashed) doc.setLineDashPattern([2, 1.4], 0)
    curva.puntos.forEach((p, i) => {
      if (i === 0) return
      const prev = curva.puntos[i - 1] as (typeof curva.puntos)[number]
      doc.line(xAt(i - 1), yAt(prev[campo]), xAt(i), yAt(p[campo]))
    })
    doc.setLineDashPattern([], 0)
  }
  serie('pv', PDF_C.accent, true)
  const hayAC = curva.puntos.some((p) => p.ac > 0)
  if (hayAC) serie('ac', PDF_C.amber, false)
  if (curva.certificadoHoy > 0) serie('certificado', PDF_C.emerald, false)
  serie('ev', PDF_C.primary, false)

  return leyenda(doc, margin, y0 + H - 1, [
    { etiqueta: 'Plan (PV)', color: PDF_C.accent },
    { etiqueta: 'Ejecutado (EV)', color: PDF_C.primary },
    ...(hayAC ? [{ etiqueta: 'Costo real (AC)', color: PDF_C.amber }] : []),
    ...(curva.certificadoHoy > 0 ? [{ etiqueta: 'Certificado', color: PDF_C.emerald }] : []),
  ])
}

// -------------------------------------------------------------------
// Excel
// -------------------------------------------------------------------

export function exportarCronogramaExcel(datos: DatosExportCronograma): void {
  const infoMod = modalidadDiasInfo(datos.modalidad)
  const parosSet = expandirParos(datos.paros)
  const basePorId = new Map((datos.lineaBase?.filas ?? []).map((f) => [f.actividadId, f]))

  const hojaActividades: HojaExcel<Record<string, string | number>> = {
    nombre: 'Actividades',
    filas: datos.actividades.map((a) => {
      const info = datos.infos[a.id]
      const nodo = datos.red.nodos[a.id]
      const d = info?.desglose
      const lb = basePorId.get(a.id)
      return {
        codigo: a.codigo ?? '',
        actividad: a.nombre,
        inicio: isoSoloFecha(aFechaDia(a.fechaInicio) ?? nodo?.es ?? null) || '',
        fin: isoSoloFecha(aFechaDia(a.fechaFin) ?? nodo?.ef ?? null) || '',
        inicioReal: a.fechaInicioReal ? isoSoloFecha(a.fechaInicioReal) : '',
        finReal: a.fechaFinReal ? isoSoloFecha(a.fechaFinReal) : '',
        duracionDias: a.esHito ? 0 : (a.duracionDias ?? ''),
        hito: a.esHito ? 'sí' : '',
        avancePct: Math.round(a.progreso),
        critica: nodo?.critica ? 'sí' : '',
        estado: info?.estado ?? '',
        atrasoDias: d?.dias ?? '',
        atrasoSemanas: d?.semanas ?? '',
        atrasoMeses: d?.textoMeses ?? '',
        costoPlanificado: a.costoPlanificado ?? '',
        costoEjecutado: a.costoEjecutado ?? '',
        inicioBase: lb?.baseInicio ? isoSoloFecha(lb.baseInicio) : '',
        finBase: lb?.baseFin ? isoSoloFecha(lb.baseFin) : '',
        desfaseFinBase: lb?.estado === 'corrida' && lb.desfaseFinDias !== null ? lb.desfaseFinDias : '',
        responsable: a.responsable ?? '',
      }
    }),
    columnas: [
      { header: 'Código', key: 'codigo', width: 10 },
      { header: 'Actividad', key: 'actividad', width: 42 },
      { header: 'Inicio', key: 'inicio', format: 'text', width: 12 },
      { header: 'Fin', key: 'fin', format: 'text', width: 12 },
      { header: 'In. real', key: 'inicioReal', format: 'text', width: 11 },
      { header: 'Fin real', key: 'finReal', format: 'text', width: 11 },
      { header: 'Duración (d)', key: 'duracionDias', width: 11 },
      { header: 'Hito', key: 'hito', width: 6 },
      { header: 'Avance %', key: 'avancePct', width: 9 },
      { header: 'Crítica', key: 'critica', width: 8 },
      { header: 'Estado', key: 'estado', width: 18 },
      { header: 'Atraso (días)', key: 'atrasoDias', width: 12 },
      { header: 'Atraso (semanas)', key: 'atrasoSemanas', width: 14 },
      { header: 'Atraso (meses)', key: 'atrasoMeses', width: 16 },
      { header: 'Costo planificado', key: 'costoPlanificado', format: 'number', width: 16 },
      { header: 'Costo ejecutado', key: 'costoEjecutado', format: 'number', width: 16 },
      { header: 'Inicio línea base', key: 'inicioBase', format: 'text', width: 14 },
      { header: 'Fin línea base', key: 'finBase', format: 'text', width: 14 },
      { header: 'Desfase fin vs base (d)', key: 'desfaseFinBase', width: 16 },
      { header: 'Responsable', key: 'responsable', width: 18 },
    ],
  }

  const hojaCurva: HojaExcel<Record<string, string | number>> = {
    nombre: 'Curva S',
    filas: datos.curva.puntos.map((p) => ({
      periodo: p.etiqueta,
      pv: Math.round(p.pv),
      ev: Math.round(p.ev),
      ac: Math.round(p.ac),
      certificado: Math.round(p.certificado),
    })),
    columnas: [
      { header: 'Período', key: 'periodo', width: 12 },
      { header: 'Plan acumulado (PV)', key: 'pv', format: 'number', width: 18 },
      { header: 'Ejecutado acumulado (EV)', key: 'ev', format: 'number', width: 20 },
      { header: 'Costo real acumulado (AC)', key: 'ac', format: 'number', width: 20 },
      { header: 'Certificado acumulado (CUP)', key: 'certificado', format: 'number', width: 22 },
    ],
  }

  const ff = datos.fisicoFinanciero
  const hojaFF: HojaExcel<Record<string, string | number>> = {
    nombre: 'Físico-financiero',
    filas: ff.filas.map((f) => ({
      mes: f.etiqueta,
      planFisicoPct: f.planFisicoPct,
      realFisicoPct: f.realFisicoPct,
      planFinanciero: Math.round(f.planFinanciero),
      certificado: Math.round(f.certificado),
      planAcumuladoPct: f.planAcumuladoPct,
      realAcumuladoPct: f.realAcumuladoPct,
    })),
    columnas: [
      { header: 'Mes', key: 'mes', width: 14 },
      { header: 'Plan físico %', key: 'planFisicoPct', width: 12 },
      { header: 'Real físico %', key: 'realFisicoPct', width: 12 },
      { header: 'Plan financiero (CUP)', key: 'planFinanciero', format: 'number', width: 18 },
      { header: 'Certificado (CUP)', key: 'certificado', format: 'number', width: 16 },
      { header: 'Acum. plan %', key: 'planAcumuladoPct', width: 12 },
      { header: 'Acum. real %', key: 'realAcumuladoPct', width: 12 },
    ],
  }

  const hojaParos: HojaExcel<Record<string, string | number>> = {
    nombre: 'Paros técnicos',
    filas: datos.paros.map((p) => ({
      desde: p.inicio,
      hasta: p.fin ?? p.inicio,
      dias: diasParoEnRango([p], new Date(`${p.inicio}T00:00:00Z`), new Date(`${(p.fin ?? p.inicio).slice(0, 10)}T00:00:00Z`)),
      motivo: p.motivo ?? '',
    })),
    columnas: [
      { header: 'Desde', key: 'desde', format: 'text', width: 12 },
      { header: 'Hasta', key: 'hasta', format: 'text', width: 12 },
      { header: 'Días exentos', key: 'dias', width: 12 },
      { header: 'Motivo', key: 'motivo', width: 36 },
    ],
  }

  const hojaResumen: HojaExcel<Record<string, string | number>> = {
    nombre: 'Resumen',
    filas: [
      { aspecto: 'Objeto', valor: datos.objeto.nombre },
      { aspecto: 'Obra', valor: datos.objeto.obraNombre },
      { aspecto: 'Constructor', valor: datos.objeto.constructorContratado },
      { aspecto: 'Contrato', valor: datos.objeto.numeroContrato ?? '' },
      { aspecto: 'Plazo del objeto', valor: `${isoSoloFecha(datos.plazo.inicio) || '—'} → ${isoSoloFecha(datos.plazo.fin) || '—'}` },
      { aspecto: 'Modalidad de conteo', valor: `${infoMod.etiqueta} (${infoMod.unidadPlural})` },
      { aspecto: 'Actividades', valor: datos.actividades.length },
      { aspecto: 'Ruta crítica', valor: datos.red.rutaCritica.length },
      { aspecto: 'Atrasadas', valor: datos.actividades.filter((a) => datos.infos[a.id]?.atrasada).length },
      { aspecto: 'Avance promedio %', valor: datos.avancePromedio ?? '' },
      { aspecto: 'SPI', valor: datos.curva.spi !== null ? datos.curva.spi.toFixed(2) : '' },
      { aspecto: 'CPI', valor: datos.curva.cpi !== null ? datos.curva.cpi.toFixed(2) : '' },
      { aspecto: 'Días de paro técnico (exentos)', valor: parosSet.size },
      { aspecto: 'Línea base', valor: datos.baseVigenteFecha ? `Congelada el ${datos.baseVigenteFecha}` : 'sin congelar' },
      { aspecto: 'Desvíos vs base', valor: datos.lineaBase ? `${datos.lineaBase.corridas} corridas · ${datos.lineaBase.nuevas} nuevas · ${datos.lineaBase.eliminadas} eliminadas` : '' },
      { aspecto: 'Informe de atrasos', valor: datos.informe.resumen },
      // v1.33.0: el pronóstico también va al resumen.
      {
        aspecto: 'Fin pronosticado',
        valor: datos.pronostico?.finPronostico ? isoSoloFecha(datos.pronostico.finPronostico) : '',
      },
      {
        aspecto: 'Desvío vs plazo (días)',
        valor:
          datos.pronostico?.desvioPlazoDias !== null && datos.pronostico?.desvioPlazoDias !== undefined
            ? datos.pronostico.desvioPlazoDias
            : '',
      },
      { aspecto: 'Alertas activas', valor: (datos.alertas ?? []).length },
    ],
    columnas: [
      { header: 'Aspecto', key: 'aspecto', width: 32 },
      { header: 'Valor', key: 'valor', width: 70 },
    ],
  }

  // v1.33.0: hoja del PRONÓSTICO por actividad (las vivas con plan).
  const hojaPronostico: HojaExcel<Record<string, string | number>> = {
    nombre: 'Pronóstico',
    filas: (datos.pronostico?.proyecciones ?? [])
      .filter((p) => p.base !== 'sin-plan' && p.base !== 'terminada')
      .map((p) => ({
        actividad: p.nombre,
        finPlan: p.finPlan ? isoSoloFecha(p.finPlan) : '',
        finPronostico: p.finPronostico ? isoSoloFecha(p.finPronostico) : '',
        desfaseDias: p.desfaseDias ?? '',
        base: p.base,
        ritmoPctDia: p.ritmoPctDia !== null ? Math.round(p.ritmoPctDia * 100) / 100 : '',
      })),
    columnas: [
      { header: 'Actividad', key: 'actividad', width: 42 },
      { header: 'Fin plan', key: 'finPlan', format: 'text', width: 12 },
      { header: 'Fin pronosticado', key: 'finPronostico', format: 'text', width: 15 },
      { header: 'Desfase (días)', key: 'desfaseDias', width: 13 },
      { header: 'Base del pronóstico', key: 'base', width: 18 },
      { header: 'Ritmo real (%/día)', key: 'ritmoPctDia', width: 16 },
    ],
  }

  // v1.33.0: hoja de ALERTAS (si hay).
  const hojaAlertas: HojaExcel<Record<string, string | number>> = {
    nombre: 'Alertas',
    filas: (datos.alertas ?? []).map((a) => ({
      severidad: a.severidad === 'danger' ? 'CRÍTICA' : a.severidad === 'warning' ? 'atenta' : 'info',
      alerta: a.titulo,
      detalle: a.detalle,
    })),
    columnas: [
      { header: 'Severidad', key: 'severidad', width: 12 },
      { header: 'Alerta', key: 'alerta', width: 48 },
      { header: 'Detalle', key: 'detalle', width: 90 },
    ],
  }

  exportarExcel({
    nombreArchivo: nombreArchivo(datos),
    hojas: [
      hojaResumen,
      hojaActividades,
      hojaCurva,
      hojaFF,
      hojaParos,
      ...(hojaPronostico.filas.length > 0 ? [hojaPronostico] : []),
      ...(hojaAlertas.filas.length > 0 ? [hojaAlertas] : []),
    ],
  })
}
