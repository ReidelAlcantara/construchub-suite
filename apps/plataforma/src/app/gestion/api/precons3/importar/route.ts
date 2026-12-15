// ===================================================================
// API ROUTE: /api/precons3/importar
// ===================================================================
// Importa un modelo PRECONS 3 desde Excel.
//
// El importador es inteligente:
//   - Lee TODAS las hojas del Excel
//   - Compara cada hoja y elige la que tenga más filas PRECONS 3 detectadas
//   - Acepta variaciones en los encabezados (Fila 1, F1, fila 1, etc.)
//   - Detecta automáticamente la fila de headers
//   - Soporta 22 filas (Resolución 153/2025 Anexo I)
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { db } from '@gestion/lib/db'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

function normalizar(s: string): string {
  return s.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\./g, '').replace(/\s+/g, ' ').trim()
}

function parsearNumero(valor: unknown): number | null {
  if (typeof valor === 'number') return valor
  if (typeof valor === 'string') {
    const limpio = valor.replace(/[,\s$€₱]/g, '').replace(/[^\d.-]/g, '')
    const num = parseFloat(limpio)
    return Number.isNaN(num) ? null : num
  }
  return null
}

// Buscar en qué columna está cada fila (1-22)
function detectarFilas(headers: string[]): Record<number, number> {
  const headersNorm = headers.map(normalizar)
  const mapa: Record<number, number> = {}

  for (let fila = 1; fila <= 22; fila++) {
    const patrones = [
      `FILA ${fila}`,
      `FILA${fila}`,
      `F${fila}`,
      `${fila}`,
    ]
    for (const patron of patrones) {
      const patronNorm = normalizar(patron)
      // Coincidencia exacta o que empiece con el patrón
      const idx = headersNorm.findIndex((h) => h === patronNorm || h.startsWith(patronNorm))
      if (idx !== -1) {
        mapa[fila] = idx
        break
      }
    }
  }

  return mapa
}

// Analiza una hoja y devuelve cuántas filas PRECONS 3 detecta + los datos
function analizarHoja(rows: unknown[][]): {
  puntaje: number
  headerRowIdx: number
  colMap: Record<number, number>
  dataRow: unknown[] | null
} {
  let mejorPuntaje = 0
  let mejorHeaderIdx = 0
  let mejorColMap: Record<number, number> = {}

  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const headers = (rows[i] ?? []).map((c) => String(c ?? '').trim())
    const colMap = detectarFilas(headers)
    const puntaje = Object.keys(colMap).length
    if (puntaje > mejorPuntaje) {
      mejorPuntaje = puntaje
      mejorHeaderIdx = i
      mejorColMap = colMap
    }
  }

  const dataRow = rows[mejorHeaderIdx + 1] ?? null

  return {
    puntaje: mejorPuntaje,
    headerRowIdx: mejorHeaderIdx,
    colMap: mejorColMap,
    dataRow,
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const formData = await request.formData()
    const archivo = formData.get('archivo') as File | null
    const objetoObraId = formData.get('objetoObraId') as string | null
    const tipo = (formData.get('tipo') as string) || 'CONTRATO_INICIAL'

    if (!archivo || !(archivo instanceof File)) {
      return NextResponse.json({ error: 'Archivo requerido' }, { status: 400 })
    }
    // SEC-04: validación de tamaño y tipo antes de parsear (xlsx).
    const TAMANIO_MAX = 5 * 1024 * 1024 // 5 MB
    const EXTENSIONES_OK = ['.xlsx', '.xls']
    const nombreArchivo = archivo.name ? archivo.name.toLowerCase() : ''
    if (!nombreArchivo || !EXTENSIONES_OK.some((ext) => nombreArchivo.endsWith(ext))) {
      return NextResponse.json(
        { error: 'El archivo debe ser un Excel (.xlsx o .xls)' },
        { status: 400 },
      )
    }
    if (archivo.size > TAMANIO_MAX) {
      return NextResponse.json(
        { error: 'El archivo supera el máximo de 5 MB' },
        { status: 400 },
      )
    }
    if (!objetoObraId) {
      return NextResponse.json({ error: 'objetoObraId requerido' }, { status: 400 })
    }

    const buffer = await archivo.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: 'array' })

    // === Analizar TODAS las hojas del Excel ===
    let mejorHoja = ''
    let mejorAnalisis: { puntaje: number; headerRowIdx: number; colMap: Record<number, number>; dataRow: unknown[] | null } = {
      puntaje: 0, headerRowIdx: 0, colMap: {}, dataRow: null,
    }
    let mejorSheetName = ''

    const hojasAnalizadas: Array<{ nombre: string; puntaje: number; filasDetectadas: number }> = []

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName]
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as unknown[][]
      if (rows.length < 2) {
        hojasAnalizadas.push({ nombre: sheetName, puntaje: 0, filasDetectadas: 0 })
        continue
      }

      const analisis = analizarHoja(rows)
      hojasAnalizadas.push({
        nombre: sheetName,
        puntaje: analisis.puntaje,
        filasDetectadas: Object.keys(analisis.colMap).length,
      })

      if (analisis.puntaje > mejorAnalisis.puntaje) {
        mejorAnalisis = analisis
        mejorSheetName = sheetName
        mejorHoja = sheetName
      }
    }

    // Si no encontró ninguna hoja con suficientes filas
    if (mejorAnalisis.puntaje < 5) {
      return NextResponse.json({
        error: 'No se detectaron suficientes filas PRECONS 3 en ninguna hoja del Excel. Asegúrese de que el Excel tenga columnas identificables como "Fila 1", "Fila 2", ... o "F1", "F2", ... hasta "F22"',
        hojasAnalizadas,
      }, { status: 400 })
    }

    // === Extraer valores de la mejor hoja ===
    const { colMap, headerRowIdx, dataRow } = mejorAnalisis

    if (!dataRow || dataRow.length === 0) {
      return NextResponse.json({ error: 'No hay fila de datos en la hoja seleccionada' }, { status: 400 })
    }

    const headers = (XLSX.utils.sheet_to_json(workbook.Sheets[mejorSheetName], { header: 1, defval: '' }) as unknown[][])[headerRowIdx] ?? []
    const headersStr = headers.map((c) => String(c ?? '').trim())

    // Extraer valores de las 22 filas
    const filas: Record<string, number | null> = {}
    for (let fila = 1; fila <= 22; fila++) {
      const colIdx = colMap[fila]
      if (colIdx !== undefined) {
        filas[`fila${fila}`] = parsearNumero(dataRow[colIdx])
      } else {
        filas[`fila${fila}`] = null
      }
    }

    // === Guardar en BD (upsert) ===
    const existente = await db.modeloPrecons3.findUnique({
      where: { objetoObraId_tipo: { objetoObraId, tipo: tipo as never } },
    })

    const data = {
      ...filas,
      tipo: tipo as never,
      objetoObraId,
      ejercicioId: sesion.ejercicioId,
      usuarioId: sesion.usuarioId,
    }

    let modelo
    if (existente) {
      modelo = await db.modeloPrecons3.update({ where: { id: existente.id }, data: data as never })
    } else {
      modelo = await db.modeloPrecons3.create({ data: data as never })
    }

    return NextResponse.json({
      ok: true,
      hojaSeleccionada: mejorSheetName,
      totalHojas: workbook.SheetNames.length,
      hojasAnalizadas,
      filasDetectadas: Object.keys(colMap).length,
      columnasMapeadas: Object.entries(colMap).map(([fila, colIdx]) => ({
        fila: parseInt(fila),
        columna: headersStr[colIdx] ?? `Columna ${colIdx}`,
      })),
      filas,
      modelo,
    }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al importar'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
