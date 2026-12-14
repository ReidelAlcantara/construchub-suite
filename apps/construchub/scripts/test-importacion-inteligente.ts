// ===================================================================
// TEST DEL DOMINIO: importacion-inteligente.ts (v1.30.0)
// ===================================================================
// Pruebas del motor de importación inteligente: detección de hoja,
// cabecera (con títulos y doble fila), mapeo por sinónimos y por
// contenido, formato por meses, día-primero/mes-primero, filas de
// totales/grupos, completado de fechas y limpieza de texto OCR.
// Ejecutar: npx tsx scripts/test-importacion-inteligente.ts
// (no requiere BD — dominio puro).
// ===================================================================

import {
  analizarHoja,
  puntuarHojas,
  mejorarTextoOCR,
  parsearMesCabecera,
  type CampoColumna,
} from '@suite/modulo-construchub/domain/importacion-inteligente'
import { parsearFechaFlex, parsearFilasTexto } from '@suite/modulo-construchub/domain/cronograma-actividades'

const MODALIDAD = 'calendario' as const // pruebas deterministas

let fallos = 0
function ok(cond: boolean, mensaje: string) {
  if (!cond) {
    fallos++
    console.error(`  ✗ FALLO: ${mensaje}`)
  } else {
    console.log(`  ✓ ${mensaje}`)
  }
}

/** Acceso seguro a mapa.indice de campo. */
const col = (a: ReturnType<typeof analizarHoja>, campo: CampoColumna): number | null =>
  (a.mapa as unknown as Record<string, number | null>)[campo] ?? null

console.log('\n=== 1. Cabecera con filas de título encima ===')
{
  const matriz = [
    ['CRONOGRAMA DE EJECUCIÓN — OBRA: HOTEL PLAYA', null, null, null],
    ['Entidad: UEB Constructora del Este', null, null, null],
    ['No.', 'Descripción de la actividad', 'Inicio', 'Fin', 'Duración (días)', 'Costo CUP'],
    ['A-1', 'Excavación y movimiento de tierra', '05/01/2026', '20/01/2026', 12, 50000],
    ['A-2', 'Cimentación y zapatas', '21/01/2026', '15/02/2026', 20, 120000],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.titulo !== null && a.titulo.includes('CRONOGRAMA'), 'detecta el título del documento')
  ok(a.indiceEncabezado === 2, 'cabecera en la fila 3 (índice 2)')
  ok(col(a, 'nombre') === 1, 'nombre → columna 2')
  ok(col(a, 'inicio') === 2 && col(a, 'fin') === 3, 'inicio/fin detectados')
  ok(col(a, 'duracion') === 4 && col(a, 'costo') === 5, 'duración y costo detectados')
  ok(a.filas.length === 2, '2 filas de actividades')
  ok(a.filas[0]?.fechaInicio === '2026-01-05', 'fecha inicio parseada')
  ok(a.filas[1]?.fechaFin === '2026-02-15', 'fecha fin parseada')
  ok(a.confianza === 'alta', 'confianza alta')
}

console.log('\n=== 2. Cabecera partida en dos filas ===')
{
  const matriz = [
    ['Código', 'Actividad', 'Fecha', 'Fecha', 'Duración', 'Costo'],
    [null, null, 'inicio', 'fin', '(días)', '(CUP)'],
    ['A-1', 'Excavación', '05/01/2026', '20/01/2026', 12, 50000],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.indiceEncabezado === 0, 'cabecera fusionada desde la fila 1')
  ok(a.encabezados[2] === 'Fecha inicio', 'fusiona «Fecha» + «inicio»')
  ok(col(a, 'inicio') === 2 && col(a, 'fin') === 3, 'inicio/fin por cabecera fusionada')
  ok(a.filas.length === 1 && a.filas[0]?.fechaFin === '2026-01-20', 'fila parseada')
}

console.log('\n=== 3. Sinónimos y errores de tipeo en cabeceras ===')
{
  const matriz = [
    ['Code', 'Task Description', 'Start Date', 'Finish', 'Duration', 'Budget', 'Responsible', 'Progress'],
    ['1', 'Site clearing', '2026-02-01', '2026-02-10', 8, 2500, 'ACME', '40%'],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(col(a, 'nombre') === 1, 'task description → nombre')
  ok(col(a, 'inicio') === 2 && col(a, 'fin') === 3, 'start/finish en inglés')
  ok(col(a, 'costo') === 5 && col(a, 'responsable') === 6, 'budget/responsible')
  ok(a.filas[0]?.progreso === 40, 'progreso 40%')
}
{
  const matriz = [
    ['Nro', 'Descrpicion de la actividad', 'Fcha inicio', 'Fecha fn', 'Dias'],
    ['1', 'Demolición', '03/01/2026', '13/01/2026', 10],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(col(a, 'nombre') === 1, '«Descrpicion» con error de tipeo → nombre (Levenshtein)')
  ok(col(a, 'inicio') === 2, '«Fcha inicio» → inicio')
  ok(col(a, 'fin') === 3, '«Fecha fn» → fin')
}

console.log('\n=== 4. Mapeo por CONTENIDO cuando la cabecera no ayuda ===')
{
  const matriz = [
    ['Columna 1', 'Columna 2', 'Columna 3', 'Columna 4', 'Columna 5'],
    ['A-1', 'Movimiento de tierra y relleno compactado', '12/01/2026', '30/01/2026', '45,8%'],
    ['A-2', 'Hormigonado de zapatas y cepas', '31/01/2026', '20/02/2026', '12,5%'],
    ['A-3', 'Replanteo y nivelación del terreno', '05/02/2026', '10/02/2026', '8,9%'],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(col(a, 'nombre') === 1, 'nombre por contenido (textos largos)')
  ok(col(a, 'inicio') === 2 && col(a, 'fin') === 3, 'fechas por contenido')
  ok(col(a, 'progreso') === 4, 'porcentajes por contenido')
  ok(a.filas[0]?.progreso === 45.8, '45,8 % → 45.8')
}
{
  // Fracciones numéricas (celdas con formato % leídas en crudo).
  const matriz = [
    ['X', 'Y', 'Z', 'W'],
    ['Revoque de muros', '05/03/2026', '25/03/2026', 0.35],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.progreso === 35, '0.35 (fracción) → 35 %')
}

console.log('\n=== 5. Día-primero vs mes-primero (inferencia del archivo) ===')
{
  const matriz = [
    ['No', 'Actividad', 'Inicio', 'Fin'],
    ['1', 'Trabajo A', '25/01/2026', '05/02/2026'], // 25 solo puede ser día → día-primero
    ['2', 'Trabajo B', '03/02/2026', '14/02/2026'],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.diasPrimero, 'archivo día-primero (Cuba)')
  ok(a.filas[0]?.fechaInicio === '2026-01-25', '25/01 → 25 de enero')
}
{
  const matriz = [
    ['No', 'Actividad', 'Start', 'End'],
    ['1', 'Task A', '01/25/2026', '02/05/2026'], // 25 en posición de mes → americano
    ['2', 'Task B', '02/03/2026', '02/14/2026'],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(!a.diasPrimero, 'archivo mes-primero (americano)')
  ok(a.filas[0]?.fechaInicio === '2026-01-25', '01/25 → 25 de enero')
  ok(a.filas[1]?.fechaFin === '2026-02-14', '02/14 → 14 de febrero')
}
{
  ok(parsearFechaFlex('03/04/2026', true) === '2026-04-03', 'día-primero: 03/04 → 3 de abril')
  ok(parsearFechaFlex('03/04/2026', false) === '2026-03-04', 'mes-primero: 03/04 → 4 de marzo')
  ok(parsearFechaFlex('25/01/2026', false) === '2026-01-25', 'autocorrige 25/01 aunque sea mes-primero')
}

console.log('\n=== 6. Filas de totales y encabezados de grupo ===')
{
  const matriz = [
    ['No', 'Actividad', 'Inicio', 'Fin', 'Costo'],
    ['1', 'CIMENTACIÓN', null, null, null], // grupo (mayúsculas, sin datos)
    ['1.1', 'Excavación cepas', '05/01/2026', '20/01/2026', 50000],
    ['1.2', 'Hormigón zapatas', '21/01/2026', '10/02/2026', 80000],
    ['', 'TOTAL GENERAL', null, null, 130000], // totales
  ]
  const a = analizarHoja(matriz, MODALIDAD, { omitirResumen: true })
  ok(a.filas.length === 2, 'solo las 2 actividades reales')
  ok(a.omitidas.length === 2, '2 filas omitidas')
  ok(a.omitidas.some((o) => o.motivo === 'fila de totales'), 'TOTAL detectado')
  ok(a.omitidas.some((o) => o.motivo.includes('encabezado de grupo')), 'grupo detectado')
}
{
  // Con omitirResumen: false, las filas se conservan con advertencia.
  const matriz = [
    ['No', 'Actividad', 'Inicio', 'Fin'],
    ['1', 'TOTAL', '05/01/2026', '20/01/2026'],
  ]
  const a = analizarHoja(matriz, MODALIDAD, { omitirResumen: false })
  ok(a.filas.length === 1, 'con omitirResumen=false la fila se conserva')
}

console.log('\n=== 7. Completado de fechas y duración ===')
{
  const matriz = [
    ['Actividad', 'Inicio', 'Duración', 'Costo'],
    ['Colocación de vigas', '2026-03-02', 10, 9000], // fin calculable
    ['Pintura final', '2026-03-16', null, 4000], // ni fin ni duración
    ['Techado', null, 8, 7000], // sin inicio: queda igual
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.fechaFin === '2026-03-11', 'inicio + dur → fin (calendario: 2+10-1=11)')
  ok((a.filas[0]?.advertencia ?? '').includes('fin calculada'), 'nota de fin calculado')
  ok(a.filas[1]?.fechaFin === null && a.filas[1]?.duracionDias === null, 'sin datos no inventa')
  ok(a.filas[2]?.fechaInicio === null, 'sin inicio no inventa')
}
{
  // fin + duración → inicio.
  const matriz = [
    ['Actividad', 'Fin', 'Duración'],
    ['Prueba de estanqueidad', '2026-05-20', 6],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.fechaInicio === '2026-05-15', 'fin − dur → inicio (20-6+1=15)')
}
{
  // duración derivada de fechas.
  const matriz = [
    ['Actividad', 'Inicio', 'Fin'],
    ['Albañilería', '2026-04-01', '2026-04-10'],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.duracionDias === 10, 'fin − inicio → duración inclusiva (10)')
}

console.log('\n=== 8. Formato por MESES (físico-financiero transpuesto) ===')
{
  const matriz = [
    ['Actividad', 'Ene-26', 'Feb-26', 'Mar-26', 'Total'],
    ['Movimiento de tierra', 25000, 15000, null, 40000],
    ['Cimentación', null, 30000, 20000, 50000],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.columnasMes.length === 3, '3 columnas de mes detectadas')
  ok(a.filas[0]?.fechaInicio === '2026-01-01' && a.filas[0]?.fechaFin === '2026-02-28', 'fechas del primer/último mes')
  ok(a.filas[1]?.fechaInicio === '2026-02-01' && a.filas[1]?.fechaFin === '2026-03-31', 'segunda fila por meses')
  ok(a.filas[0]?.costoPlanificado === 40000, 'costo desde la columna Total (cabecera)')
  ok(a.filas[1]?.costoPlanificado === 50000, 'costo fila 2')
}
{
  // Sin columna Total: el costo se suma de los meses.
  const matriz = [
    ['Actividad', 'Ene 2026', 'Feb 2026', 'Mar 2026'],
    ['Carpintería', 30000, 20000, 10000],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.costoPlanificado === 60000, 'suma de importes mensuales')
}
{
  // Valores ≤ 100 con decimales → porcientos, NO costo.
  const matriz = [
    ['Actividad', 'Ene-26', 'Feb-26', 'Mar-26'],
    ['Instalaciones sanitarias', 25.0, 50.5, 24.5],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.costoPlanificado === null, 'porcientos mensuales: no inventa costo')
}
{
  // Meses sin año → año actual; y marca «X» cuenta como plan.
  const matriz = [
    ['Actividad', 'Ene', 'Feb', 'Mar'],
    ['Limpieza final', 'X', null, null],
  ]
  const anio = new Date().getUTCFullYear()
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.columnasMes.length === 3, 'meses sin año aceptados')
  ok(a.filas[0]?.fechaInicio === `${anio}-01-01`, 'año inferido del actual')
  ok(a.filas[0]?.fechaFin === `${anio}-01-31`, 'marca X → ese mes cuenta')
}

console.log('\n=== 9. Encabezados de mes: variantes ===')
{
  ok(parsearMesCabecera('Ene 26')?.mes === 1, 'Ene 26 → mes 1')
  ok(parsearMesCabecera('enero 2026')?.mes === 1 && parsearMesCabecera('enero 2026')?.anio === 2026, 'enero 2026')
  ok(parsearMesCabecera('2026-04')?.mes === 4, '2026-04')
  ok(parsearMesCabecera('04/26')?.anio === 2026, '04/26 → abril 2026')
  ok(parsearMesCabecera('Septiembre')?.mes === 9, 'Septiembre sin año')
  ok(parsearMesCabecera('Jan-27')?.anio === 2027, 'Jan-27 (inglés)')
  ok(parsearMesCabecera('Costo') === null, '«Costo» no es un mes')
}

console.log('\n=== 10. Puntuación de hojas del libro ===')
{
  const hojas = [
    {
      nombre: 'Portada',
      matriz: [
        ['CONSTRUCHUB', null, null],
        ['Informe de obra', null, null],
        ['Elaborado por: R. Alcantara', null, null],
      ],
    },
    {
      nombre: 'Cronograma',
      matriz: [
        ['No', 'Actividad', 'Inicio', 'Fin', 'Costo'],
        ['1', 'Excavación', '05/01/2026', '20/01/2026', 50000],
        ['2', 'Cimentación', '21/01/2026', '15/02/2026', 120000],
      ],
    },
    {
      nombre: 'Hoja vacía',
      matriz: [[null, null], [null]],
    },
  ]
  const ranking = puntuarHojas(hojas)
  ok(ranking[0]?.nombre === 'Cronograma', 'elige la hoja «Cronograma»')
  ok((ranking[0]?.puntaje ?? 0) > (ranking[1]?.puntaje ?? 0), 'portada puntúa menos')
  ok(ranking[ranking.length - 1]?.nombre === 'Hoja vacía', 'hoja vacía al final')
}

console.log('\n=== 11. Limpieza de texto OCR ===')
{
  const crudo = [
    'CRONOGRAMA DE EJECUCIÓN',
    'No. Actividad Inicio Fin Duración Costo',
    'A-1 | Excavación | 05/01 /2026 | 20/01/2026 | 50 %',
    'A-2 Cimentación 2l/0l/2026 45d 12O000',
    '----------------------------------------',
    'M-1 Hito: fundación terminada O5/03/2026',
  ].join('\n')
  const limpio = mejorarTextoOCR(crudo)
  const lineas = limpio.split('\n')
  ok(lineas.some((l) => l.includes('05/01/2026')), 'fecha partida «05/01 /2026» unida')
  ok(lineas.some((l) => l.includes('50%')), '«50 %» junto')
  ok(lineas.some((l) => l.includes('21/01/2026')), 'OCR 2l/0l → 21/01')
  ok(lineas.some((l) => l.includes('120000')), 'OCR 12O000 → 120000')
  ok(lineas.some((l) => l.includes('05/03/2026')), 'OCR O5/03 → 05/03')
  ok(!lineas.some((l) => /^[-]+$/.test(l.trim())), 'línea de marco eliminada')
  ok(!lineas.some((l) => l.includes('CRONOGRAMA')), 'título en mayúsculas eliminado')
  ok(!lineas.some((l) => /Actividad\s+Inicio/.test(l)), 'línea de cabecera de tabla eliminada')
  // Y el texto limpio se entiende con el parser de filas:
  const filas = parsearFilasTexto(limpio)
  ok(filas.length === 3, 'parser entiende las 3 filas del OCR')
  ok(filas[0]?.fechaInicio === '2026-01-05' && filas[0]?.fechaFin === '2026-01-20', 'fila 1 con fechas')
  ok(filas[1]?.duracionDias === 45 && filas[1]?.costoPlanificado === 120000, 'fila 2 dur + costo')
  ok(filas[2]?.esHito === true, 'hito detectado')
}

console.log('\n=== 12. Hitos desde Excel ===')
{
  const matriz = [
    ['Actividad', 'Inicio', 'Duración'],
    ['Hito: entrega de documentación', '2026-06-01', 0],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.esHito === true, 'duración 0 → hito')
  ok(a.filas[0]?.duracionDias === 0, 'hito con duración 0')
}

console.log('\n=== 13. Ajustes manuales respetados ===')
{
  const matriz = [
    ['Actividad', 'Comienzo', 'Culminación'],
    ['Estructura', '05/01/2026', '20/01/2026'],
  ]
  const a1 = analizarHoja(matriz, MODALIDAD)
  ok(col(a1, 'inicio') === 1, 'auto: comienzo → inicio')
  const a2 = analizarHoja(matriz, MODALIDAD, { ajustes: { inicio: 2, fin: 1 } })
  ok(col(a2, 'inicio') === 2 && col(a2, 'fin') === 1, 'ajuste manual pisa al automático')
  ok(
    a2.filas[0]?.fechaInicio === '2026-01-05' && a2.filas[0]?.fechaFin === '2026-01-20',
    'fila re-parseada con el ajuste (fechas reordenadas al invertirse)',
  )
  ok((a2.filas[0]?.advertencia ?? '').includes('invertidas'), 'avisa del reorden de fechas')
  const a3 = analizarHoja(matriz, MODALIDAD, { ajustes: { costo: 1 } })
  ok(col(a3, 'costo') === 1, 'ajuste manual puede forzar costo')
  ok(a3.filas[0]?.costoPlanificado === null, 'fecha como costo → null (no inventa)')
}

console.log('\n=== 14. Fechas como objetos Date (cellDates de SheetJS) ===')
{
  const matriz = [
    ['Actividad', 'Inicio', 'Fin'],
    ['Cubierta', new Date(Date.UTC(2026, 0, 10)), new Date(Date.UTC(2026, 1, 20))],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.fechaInicio === '2026-01-10', 'Date → ISO')
  ok(a.filas[0]?.duracionDias === 42, 'duración inclusiva de Date a Date (42)')
}

console.log('\n=== 15. Números cubanos y fechas invertidas ===')
{
  const matriz = [
    ['Actividad', 'Inicio', 'Fin', 'Costo'],
    ['Carpintería', '20/01/2026', '05/01/2026', '1.234,56'],
  ]
  const a = analizarHoja(matriz, MODALIDAD)
  ok(a.filas[0]?.fechaInicio === '2026-01-05', 'fechas invertidas reordenadas')
  ok(a.filas[0]?.fechaFin === '2026-01-20', 'fin correcto tras reordenar')
  ok(a.filas[0]?.costoPlanificado === 1234.56, 'formato cubano 1.234,56')
}

console.log(`\n${fallos === 0 ? '✔ TODAS LAS PRUEBAS PASARON' : `✗ ${fallos} FALLOS`}\n`)
process.exit(fallos === 0 ? 0 : 1)
