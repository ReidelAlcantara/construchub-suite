// ===================================================================
// API ROUTE: /api/almacen/inventario/importar
// ===================================================================
// Importa items del inventario desde un archivo Excel (.xlsx, .xls).
//
// El importador es inteligente: busca las columnas por nombre en
// el header del Excel, sin importar el orden. Las columnas esperadas:
//   - REFERENCIA (o CODIGO, REF)
//   - DESCRIPCION (o DESC, NOMBRE)
//   - UM (o UNIDAD, UNIDAD DE MEDIDA)
//   - CANTIDAD (o CANT, QTY)
//   - DISP. (o DISPONIBLE, STOCK)
//   - COSTO MN (o COSTO, PRECIO)
//
// El Excel debe tener una fila de encabezados. Las filas vacías se
// omiten automáticamente.
// ===================================================================

import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { inventarioRepository } from '@gestion/data/repositories/almacen'
import { obtenerSesionActual } from '@gestion/infraestructura/auth/session'

// Normaliza un string: mayúsculas, sin acentos, sin puntos/espacios extra
function normalizar(s: string): string {
  return s
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Quitar acentos
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// Mapeo de nombres de columna posibles → campo del modelo
const MAPEO_COLUMNAS: Record<string, string[]> = {
  referencia: ['REFERENCIA', 'CODIGO', 'REF', 'COD', 'ID', 'SKU'],
  descripcion: ['DESCRIPCION', 'DESC', 'NOMBRE', 'DETALLE', 'PRODUCTO', 'ARTICULO'],
  um: ['UM', 'UNIDAD', 'UNIDAD DE MEDIDA', 'U MEDIDA', 'U/M'],
  cantidad: ['CANTIDAD', 'CANT', 'QTY', 'QUANTITY', 'TOTAL', 'EXISTENCIA'],
  disponible: ['DISP', 'DISPONIBLE', 'STOCK', 'DISPONIBILIDAD', 'EXIST'],
  costoMN: ['COSTO MN', 'COSTO', 'PRECIO', 'PRECIO UNITARIO', 'VALOR', 'COSTO UNITARIO'],
}

function buscarColumna(headers: string[], campo: string): number {
  const nombresPosibles = MAPEO_COLUMNAS[campo]
  if (!nombresPosibles) return -1

  // Normalizar todos los headers
  const headersNorm = headers.map(normalizar)

  for (const nombre of nombresPosibles) {
    const nombreNorm = normalizar(nombre)
    const idx = headersNorm.findIndex((h) => h === nombreNorm || h.includes(nombreNorm))
    if (idx !== -1) return idx
  }

  return -1
}

function parsearNumero(valor: unknown): number {
  if (typeof valor === 'number') return valor
  if (typeof valor === 'string') {
    // Limpiar: quitar comas, espacios, símbolos de moneda
    const limpio = valor.replace(/[,\s$€₱]/g, '').replace(/[^\d.-]/g, '')
    const num = parseFloat(limpio)
    return Number.isNaN(num) ? 0 : num
  }
  return 0
}

export async function POST(request: NextRequest) {
  try {
    const sesion = await obtenerSesionActual()
    if (!sesion || !sesion.ejercicioId) {
      return NextResponse.json({ error: 'Sin sesión o ejercicio' }, { status: 400 })
    }

    const formData = await request.formData()
    const archivo = formData.get('archivo') as File | null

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

    // Leer el archivo Excel
    const buffer = await archivo.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: 'array' })

    // Tomar la primera hoja
    const primeraHoja = workbook.SheetNames[0]
    if (!primeraHoja) {
      return NextResponse.json({ error: 'El archivo no tiene hojas' }, { status: 400 })
    }

    const sheet = workbook.Sheets[primeraHoja]
    // Convertir a array de arrays (header: 1 → primera fila = headers)
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as unknown[][]

    if (rows.length < 2) {
      return NextResponse.json(
        { error: 'El archivo debe tener al menos una fila de encabezados y una fila de datos' },
        { status: 400 },
      )
    }

    // === Detectar la fila de headers ===
    // Buscar la fila que tenga más coincidencias con las columnas esperadas
    let headerRowIdx = 0
    let mejorPuntaje = 0

    for (let i = 0; i < Math.min(5, rows.length); i++) {
      const fila = rows[i]
      if (!fila) continue
      const headersNorm = fila.map((c) => normalizar(String(c ?? '')))
      let puntaje = 0
      for (const campo of Object.keys(MAPEO_COLUMNAS)) {
        const nombresPosibles = MAPEO_COLUMNAS[campo]
        for (const nombre of nombresPosibles) {
          const nombreNorm = normalizar(nombre)
          if (headersNorm.some((h) => h === nombreNorm || h.includes(nombreNorm))) {
            puntaje++
            break
          }
        }
      }
      if (puntaje > mejorPuntaje) {
        mejorPuntaje = puntaje
        headerRowIdx = i
      }
    }

    // Si no encontró ninguna columna conocida, asumir que la primera fila es el header
    if (mejorPuntaje === 0) {
      headerRowIdx = 0
    }

    const headers = (rows[headerRowIdx] ?? []).map((c) => String(c ?? '').trim())

    // === Mapear columnas ===
    const colMap = {
      referencia: buscarColumna(headers, 'referencia'),
      descripcion: buscarColumna(headers, 'descripcion'),
      um: buscarColumna(headers, 'um'),
      cantidad: buscarColumna(headers, 'cantidad'),
      disponible: buscarColumna(headers, 'disponible'),
      costoMN: buscarColumna(headers, 'costoMN'),
    }

    // Verificar que al menos referencia y descripcion estén mapeadas
    if (colMap.referencia === -1 && colMap.descripcion === -1) {
      return NextResponse.json(
        {
          error: 'No se pudieron identificar las columnas. Asegúrese de que el Excel tenga encabezados como: REFERENCIA, DESCRIPCION, UM, CANTIDAD, DISP., COSTO MN',
          columnasDetectadas: headers,
        },
        { status: 400 },
      )
    }

    // === Procesar filas de datos (a partir de headerRowIdx + 1) ===
    const itemsParaImportar: Array<{
      referencia: string
      descripcion: string
      um: string
      cantidad: number
      disponible: number
      costoMN: number
    }> = []

    let filasOmitidas = 0

    for (let i = headerRowIdx + 1; i < rows.length; i++) {
      const fila = rows[i]
      if (!fila || fila.length === 0) continue

      const referencia = colMap.referencia !== -1 ? String(fila[colMap.referencia] ?? '').trim() : ''
      const descripcion = colMap.descripcion !== -1 ? String(fila[colMap.descripcion] ?? '').trim() : ''

      // Saltar filas vacías (sin referencia ni descripción)
      if (!referencia && !descripcion) {
        filasOmitidas++
        continue
      }

      const um = colMap.um !== -1 ? String(fila[colMap.um] ?? '').trim() : 'und'
      const cantidad = colMap.cantidad !== -1 ? parsearNumero(fila[colMap.cantidad]) : 0
      const disponible = colMap.disponible !== -1
        ? parsearNumero(fila[colMap.disponible])
        : cantidad // Si no hay columna DISP, usar CANTIDAD como disponible
      const costoMN = colMap.costoMN !== -1 ? parsearNumero(fila[colMap.costoMN]) : 0

      itemsParaImportar.push({
        referencia: referencia || `SIN-REF-${i}`,
        descripcion: descripcion || 'Sin descripción',
        um: um || 'und',
        cantidad,
        disponible,
        costoMN,
      })
    }

    if (itemsParaImportar.length === 0) {
      return NextResponse.json(
        { error: 'No se encontraron filas con datos para importar' },
        { status: 400 },
      )
    }

    // === Importar a la BD ===
    const resultado = await inventarioRepository.importarMasivo(
      sesion.ejercicioId,
      itemsParaImportar,
    )

    return NextResponse.json({
      ok: true,
      ...resultado,
      totalProcesados: itemsParaImportar.length,
      filasOmitidas,
      columnasMapeadas: {
        referencia: colMap.referencia !== -1 ? headers[colMap.referencia] : null,
        descripcion: colMap.descripcion !== -1 ? headers[colMap.descripcion] : null,
        um: colMap.um !== -1 ? headers[colMap.um] : null,
        cantidad: colMap.cantidad !== -1 ? headers[colMap.cantidad] : null,
        disponible: colMap.disponible !== -1 ? headers[colMap.disponible] : null,
        costoMN: colMap.costoMN !== -1 ? headers[colMap.costoMN] : null,
      },
    }, { status: 201 })
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error al importar'
    console.error('[API] Error al importar inventario:', mensaje)
    return NextResponse.json({ error: mensaje }, { status: 500 })
  }
}
