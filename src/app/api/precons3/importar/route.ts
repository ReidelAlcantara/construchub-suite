// ===================================================================
// API ROUTE: /api/precons3/importar
// ===================================================================
// Importa un modelo PRECONS 3 desde Excel.
// El importador detecta las filas por número (Fila 1, Fila 2, ... Fila 19)
// y acepta variaciones en los encabezados.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { db } from '@/lib/db'
import { obtenerSesionActual } from '@/infrastructure/auth/session'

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

// Buscar en qué columna está cada fila (1-19)
function detectarFilas(headers: string[]): Record<number, number> {
  const headersNorm = headers.map(normalizar)
  const mapa: Record<number, number> = {}

  for (let fila = 1; fila <= 19; fila++) {
    // Patrones: "FILA 1", "F1", "1", "FILA 1. MATERIAS PRIMAS"
    const patrones = [
      `FILA ${fila}`,
      `F${fila}`,
      `${fila}`,
    ]
    for (const patron of patrones) {
      const patronNorm = normalizar(patron)
      const idx = headersNorm.findIndex((h) => h === patronNorm || h.startsWith(patronNorm))
      if (idx !== -1) {
        mapa[fila] = idx
        break
      }
    }
  }

  return mapa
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
    if (!objetoObraId) {
      return NextResponse.json({ error: 'objetoObraId requerido' }, { status: 400 })
    }

    const buffer = await archivo.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: 'array' })
    const primeraHoja = workbook.SheetNames[0]
    if (!primeraHoja) {
      return NextResponse.json({ error: 'El archivo no tiene hojas' }, { status: 400 })
    }

    const sheet = workbook.Sheets[primeraHoja]
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as unknown[][]

    if (rows.length < 2) {
      return NextResponse.json({ error: 'El archivo debe tener headers y al menos una fila de datos' }, { status: 400 })
    }

    // Buscar la fila de headers (puede estar en cualquier posición)
    let headerRowIdx = 0
    let mejorPuntaje = 0

    for (let i = 0; i < Math.min(5, rows.length); i++) {
      const headers = (rows[i] ?? []).map((c) => String(c ?? '').trim())
      const mapa = detectarFilas(headers)
      const puntaje = Object.keys(mapa).length
      if (puntaje > mejorPuntaje) {
        mejorPuntaje = puntaje
        headerRowIdx = i
      }
    }

    const headers = (rows[headerRowIdx] ?? []).map((c) => String(c ?? '').trim())
    const colMap = detectarFilas(headers)

    if (Object.keys(colMap).length < 5) {
      return NextResponse.json({
        error: 'No se detectaron suficientes filas PRECONS 3. Asegúrese de que el Excel tenga columnas "Fila 1", "Fila 2", ... o "F1", "F2", ...',
        headersDetectados: headers,
      }, { status: 400 })
    }

    // Tomar la primera fila de datos
    const dataRow = rows[headerRowIdx + 1]
    if (!dataRow) {
      return NextResponse.json({ error: 'No hay fila de datos' }, { status: 400 })
    }

    // Extraer valores de las 19 filas
    const filas: Record<string, number | null> = {}
    for (let fila = 1; fila <= 19; fila++) {
      const colIdx = colMap[fila]
      if (colIdx !== undefined) {
        filas[`fila${fila}`] = parsearNumero(dataRow[colIdx])
      } else {
        filas[`fila${fila}`] = null
      }
    }

    // Guardar en BD (upsert)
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
      modelo = await db.modeloPrecons3.update({ where: { id: existente.id }, data })
    } else {
      modelo = await db.modeloPrecons3.create({ data })
    }

    return NextResponse.json({
      ok: true,
      filasDetectadas: Object.keys(colMap).length,
      filas,
      modelo,
    }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al importar'
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
