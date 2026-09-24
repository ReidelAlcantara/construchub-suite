// ===================================================================
// EXPORTACIÓN EXCEL REUTILIZABLE
// ===================================================================
// Helper genérico para exportar listados a Excel (.xlsx) usando la
// librería xlsx (SheetJS). Se ejecuta 100% en el cliente (browser)
// por lo que no requiere endpoint ni servidor.
//
// Uso típico:
//   exportarExcel({
//     nombreArchivo: 'certificaciones-2026',
//     hojas: [{
//       nombre: 'Certificaciones',
//       filas: data,
//       columnas: [
//         { header: 'Fecha', key: 'fecha' },
//         { header: 'Monto', key: 'monto', format: 'currency' },
//       ],
//     }],
//   })
// ===================================================================

import * as XLSX from 'xlsx'

export interface ColumnaExcel<T> {
  header: string
  key: keyof T & (string | number)
  /** Formato especial para esta columna. */
  format?: 'currency' | 'number' | 'date' | 'text'
  /** Ancho de columna en caracteres. Default: auto. */
  width?: number
}

export interface HojaExcel<T> {
  nombre: string
  filas: T[]
  columnas: ColumnaExcel<T>[]
}

export interface ExportarExcelOptions<T> {
  nombreArchivo: string
  hojas: HojaExcel<T>[]
}

/**
 * Exporta una o varias hojas a un archivo .xlsx.
 * Se descarga automáticamente en el navegador.
 */
export function exportarExcel<T extends Record<string, any>>(
  options: ExportarExcelOptions<T>,
): void {
  const wb = XLSX.utils.book_new()

  for (const hoja of options.hojas) {
    // Construir AOA (array of arrays) para tener control sobre columnas
    const header = hoja.columnas.map((c) => c.header)
    const rows = hoja.filas.map((fila) =>
      hoja.columnas.map((col) => {
        const valor = fila[col.key]
        if (valor === null || valor === undefined) return ''
        if (col.format === 'date' && typeof valor === 'string') {
          // Convertir ISO a fecha legible
          try {
            const d = new Date(valor)
            return d.toLocaleDateString('es-CU')
          } catch {
            return valor
          }
        }
        return valor
      }),
    )
    const aoa = [header, ...rows]
    const ws = XLSX.utils.aoa_to_sheet(aoa)

    // Aplicar anchos de columna si están definidos
    const colWidths = hoja.columnas.map((c) => ({
      wch: c.width ?? Math.max(c.header.length + 2, 12),
    }))
    ;(ws as any)['!cols'] = colWidths

    // Nombre de hoja (máx 31 chars, sin caracteres especiales)
    const nombreSeguro = hoja.nombre
      .replace(/[\\/?*[\]:]/g, '')
      .slice(0, 31)
    XLSX.utils.book_append_sheet(wb, ws, nombreSeguro)
  }

  // Generar archivo y descargar
  const fecha = new Date().toISOString().slice(0, 10)
  const nombreCompleto = `${options.nombreArchivo}-${fecha}.xlsx`
  XLSX.writeFile(wb, nombreCompleto)
}

/**
 * Helper simple para exportar una sola hoja.
 */
export function exportarExcelSimple<T extends Record<string, any>>(
  nombreArchivo: string,
  nombreHoja: string,
  filas: T[],
  columnas: ColumnaExcel<T>[],
): void {
  exportarExcel({
    nombreArchivo,
    hojas: [{ nombre: nombreHoja, filas, columnas }],
  })
}
