// ===================================================================
// TEST DEL DOMINIO: cronograma-actividades.ts (v1.28.0)
// ===================================================================
// Pruebas unitarias del motor: CPM, atrasos (días/semanas/meses),
// curva S, físico-financiero y parsers de importación.
// Ejecutar: npx tsx scripts/test-cronograma-actividades.ts
// (no requiere BD — dominio puro).
// ===================================================================

import {
  calcularRedCPM,
  calcularAtrasoActividad,
  construirInformeAtrasos,
  calcularCurvaS,
  calcularFisicoFinanciero,
  parsearFilasTexto,
  parsearFechaFlex,
  parsearNumeroFlex,
  parsearDuracionFlex,
  mapearColumnasExcel,
  filaDesdeExcel,
  sumarDiasContables,
  restarDiasContables,
  duracionPlan,
  validarActividadEnPlazo,
  calcularExtensionPlazo,
  compararLineaBase,
  construirParteAvance,
  validarFilaAvance,
  calcularPronostico,
  construirAlertas,
  consolidarCronogramas,
  type DatosActividad,
  type DatosDependencia,
  type EntradaLineaBase,
  type InfoAtrasoActividad,
  type InfoLineaBase,
} from '@suite/modulo-construchub/domain/cronograma-actividades'
import {
  expandirParos,
  diasParoEnRango,
  normalizarParosTecnicos,
  esDiaHabil,
  contarDiasHabiles,
  calcularFechaFinDesdeDuracion,
  calcularEstadoCronograma,
} from '@suite/modulo-construchub/domain/cronograma'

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
function igual<T>(a: T, b: T, mensaje: string) {
  ok(JSON.stringify(a) === JSON.stringify(b), `${mensaje} (esperado ${JSON.stringify(b)}, obtuvo ${JSON.stringify(a)})`)
}

const H = (iso: string) => new Date(`${iso}T00:00:00Z`)
const act = (parcial: Partial<DatosActividad> & { id: string; nombre: string }): DatosActividad => ({
  orden: 0,
  codigo: null,
  descripcion: null,
  fechaInicio: null,
  fechaFin: null,
  duracionDias: null,
  esHito: false,
  progreso: 0,
  fechaInicioReal: null,
  fechaFinReal: null,
  terminada: false,
  costoPlanificado: null,
  costoEjecutado: null,
  responsable: null,
  ...parcial,
})

console.log('\n=== 1. Aritmética de días contables (calendario) ===')
ok(sumarDiasContables(H('2026-01-05'), 10, MODALIDAD).toISOString().slice(0, 10) === '2026-01-15', 'sumar 10 días calendario')
ok(restarDiasContables(H('2026-01-15'), 10, MODALIDAD).toISOString().slice(0, 10) === '2026-01-05', 'restar 10 días calendario')
ok(sumarDiasContables(H('2026-01-05'), -3, MODALIDAD).toISOString().slice(0, 10) === '2026-01-02', 'sumar -3 días')

console.log('\n=== 2. Aritmética en sábados-habiles (saltar domingos) ===')
const SAB = 'sabados-habiles' as const
// 2026-01-03 es sábado; +1 contable → lunes 05 (domingo 04 no cuenta)
ok(sumarDiasContables(H('2026-01-03'), 1, SAB).toISOString().slice(0, 10) === '2026-01-05', 'sáb +1 salta el domingo')
// viernes 2026-01-02 + 2 → sábado 03 cuenta, domingo 04 no → lunes 05
ok(sumarDiasContables(H('2026-01-02'), 2, SAB).toISOString().slice(0, 10) === '2026-01-05', 'vie +2 = lun (sáb hábil, dom no)')

console.log('\n=== 3. Red CPM básica (A→B→C, calendario) ===')
const acts = [
  act({ id: 'A', nombre: 'Excavación', fechaInicio: '2026-01-05', fechaFin: '2026-01-09', costoPlanificado: 1000 }),
  act({ id: 'B', nombre: 'Cimentación', duracionDias: 10, costoPlanificado: 2000 }),
  act({ id: 'C', nombre: 'Estructura', duracionDias: 20, costoPlanificado: 7000 }),
  act({ id: 'M', nombre: 'Hito: estructura arriba', esHito: true, fechaInicio: '2026-02-05' }),
]
const deps: DatosDependencia[] = [
  { id: 'd1', predecesoraId: 'A', sucesoraId: 'B', tipo: 'FS', lagDias: 0 },
  { id: 'd2', predecesoraId: 'B', sucesoraId: 'C', tipo: 'FS', lagDias: 0 },
]
const red = calcularRedCPM(acts, deps, MODALIDAD, H('2026-01-05'))
igual(red.hayCiclos, false, 'sin ciclos')
ok(red.nodos['A']?.es?.toISOString().slice(0, 10) === '2026-01-05', 'A: ES = su fechaInicio')
ok(red.nodos['A']?.ef?.toISOString().slice(0, 10) === '2026-01-09', 'A: EF = 2026-01-09 (barra [05..09] = 5 días)')
ok(red.nodos['B']?.es?.toISOString().slice(0, 10) === '2026-01-10', 'B: ES = día contable siguiente a EF(A)')
ok(red.nodos['B']?.ef?.toISOString().slice(0, 10) === '2026-01-19', 'B: EF = ES+10d−1 = 2026-01-19')
ok(red.nodos['C']?.es?.toISOString().slice(0, 10) === '2026-01-20', 'C: ES = 2026-01-20')
ok(red.nodos['C']?.ef?.toISOString().slice(0, 10) === '2026-02-08', 'C: EF = 2026-02-08')
ok(red.finProyecto?.toISOString().slice(0, 10) === '2026-02-08', 'fin del proyecto = EF(C)')
ok((red.nodos['A']?.holguraTotal ?? -1) === 0, 'A crítica (holgura 0)')
ok((red.nodos['C']?.holguraTotal ?? -1) === 0, 'C crítica')
ok(red.nodos['A']?.critica === true, 'A marcada crítica')
ok(red.rutaCritica.includes('A') && red.rutaCritica.includes('B') && red.rutaCritica.includes('C'), 'ruta crítica A-B-C')
ok(red.nodos['M']?.duracion === 0, 'hito duración 0')

console.log('\n=== 4. CPM con holgura (rama paralela) ===')
const acts2 = [
  act({ id: 'A', nombre: 'Crítica', fechaInicio: '2026-01-05', duracionDias: 30 }),
  act({ id: 'X', nombre: 'Paralela corta', fechaInicio: '2026-01-05', duracionDias: 10 }),
  act({ id: 'F', nombre: 'Final', duracionDias: 5 }),
]
const deps2: DatosDependencia[] = [
  { id: 'd1', predecesoraId: 'A', sucesoraId: 'F', tipo: 'FS', lagDias: 0 },
  { id: 'd2', predecesoraId: 'X', sucesoraId: 'F', tipo: 'FS', lagDias: 0 },
]
const red2 = calcularRedCPM(acts2, deps2, MODALIDAD, H('2026-01-05'))
ok((red2.nodos['X']?.holguraTotal ?? -1) === 20, `X tiene holgura 20 (obtuvo ${red2.nodos['X']?.holguraTotal})`)
ok(red2.nodos['X']?.critica === false, 'X no crítica')
ok(red2.nodos['A']?.critica === true, 'A crítica')
ok(red2.nodos['F']?.critica === true, 'F crítica')

console.log('\n=== 5. CPM con lag y SS ===')
const acts3 = [
  act({ id: 'A', nombre: 'Larga', fechaInicio: '2026-01-05', duracionDias: 30 }),
  act({ id: 'B', nombre: 'Solape SS', duracionDias: 10 }),
]
const deps3: DatosDependencia[] = [
  { id: 'd1', predecesoraId: 'A', sucesoraId: 'B', tipo: 'SS', lagDias: 5 },
]
const red3 = calcularRedCPM(acts3, deps3, MODALIDAD, H('2026-01-05'))
ok(red3.nodos['B']?.es?.toISOString().slice(0, 10) === '2026-01-10', `SS+5: ES(B)=2026-01-10 (obtuvo ${red3.nodos['B']?.es?.toISOString().slice(0, 10)})`)

const deps3b: DatosDependencia[] = [
  { id: 'd1', predecesoraId: 'A', sucesoraId: 'B', tipo: 'FS', lagDias: 3 },
]
const red3b = calcularRedCPM(acts3, deps3b, MODALIDAD, H('2026-01-05'))
ok(red3b.nodos['B']?.es?.toISOString().slice(0, 10) === '2026-02-07', `FS+3: ES(B)=EF(A)+3=2026-02-07 (obtuvo ${red3b.nodos['B']?.es?.toISOString().slice(0, 10)})`)

console.log('\n=== 6. Detección de ciclos ===')
const depsCiclo: DatosDependencia[] = [
  { id: 'd1', predecesoraId: 'A', sucesoraId: 'B', tipo: 'FS', lagDias: 0 },
  { id: 'd2', predecesoraId: 'B', sucesoraId: 'C', tipo: 'FS', lagDias: 0 },
  { id: 'd3', predecesoraId: 'C', sucesoraId: 'A', tipo: 'FS', lagDias: 0 },
]
const redCiclo = calcularRedCPM(acts, depsCiclo, MODALIDAD, H('2026-01-05'))
ok(redCiclo.hayCiclos === true, 'ciclo detectado')
ok(redCiclo.ordenTopologico.length < acts2.length, 'orden topológico incompleto con ciclo')

console.log('\n=== 7. Atraso: vencida por días/semanas/meses ===')
const hoy = H('2026-03-31') // 31 mar 2026
const vencida = act({
  id: 'V', nombre: 'Muros', fechaInicio: '2026-01-05', fechaFin: '2026-02-10', progreso: 40,
})
const infoV = calcularAtrasoActividad(vencida, hoy, MODALIDAD)
ok(infoV.atrasada === true, 'vencida detectada')
ok(infoV.estado === 'vencida', 'estado vencida')
igual(infoV.desglose.dias, 49, 'atraso 49 días calendario')
ok(infoV.desglose.semanas !== null && infoV.desglose.semanas === 7, `semanas=7 (obtuvo ${infoV.desglose.semanas})`)
ok(infoV.desglose.meses === 1, `meses=1 (obtuvo ${infoV.desglose.meses})`)
ok(infoV.descripcion.includes('49'), 'descripción menciona 49 días')

console.log('\n=== 8. Atraso en sábados-hábiles (no cuenta domingos) ===')
// venció 2026-02-10 (mar), hoy 2026-02-16 (lun): días hábiles 11,12,13,14,16 = 5
const infoS = calcularAtrasoActividad(vencida, H('2026-02-16'), SAB)
igual(infoS.desglose.dias, 5, `atraso 5 días hábiles (obtuvo ${infoS.desglose.dias})`)

console.log('\n=== 9. Terminada con atraso / en plazo / adelanto ===')
const tAtraso = act({ id: 'T1', nombre: 'T', fechaInicio: '2026-01-05', fechaFin: '2026-01-20', terminada: true, fechaFinReal: '2026-01-25' })
const iT = calcularAtrasoActividad(tAtraso, hoy, MODALIDAD)
ok(iT.estado === 'terminada-atraso' && iT.desglose.dias === 5, `terminada con 5 días de atraso (obtuvo ${iT.estado}/${iT.desglose.dias})`)
const tOk = act({ id: 'T2', nombre: 'T', fechaInicio: '2026-01-05', fechaFin: '2026-01-20', terminada: true, fechaFinReal: '2026-01-20' })
ok(calcularAtrasoActividad(tOk, hoy, MODALIDAD).estado === 'terminada-en-plazo', 'terminada en plazo')
const tAdel = act({ id: 'T3', nombre: 'T', fechaInicio: '2026-01-05', fechaFin: '2026-01-20', terminada: true, fechaFinReal: '2026-01-15' })
const iA = calcularAtrasoActividad(tAdel, hoy, MODALIDAD)
ok(iA.estado === 'terminada-adelanto' && iA.adelantoDias === 5, 'terminada con 5 días de adelanto')

console.log('\n=== 10. En curso con avance atrasado (desviación %) ===')
// Inicio 2026-01-05, fin 2026-02-04 (31 días inclusivos), hoy 2026-01-20 (16 días inclusivos): 51.6% esperado, 20% real
const curso = act({ id: 'C1', nombre: 'Techos', fechaInicio: '2026-01-05', fechaFin: '2026-02-04', progreso: 20 })
const iC = calcularAtrasoActividad(curso, H('2026-01-20'), MODALIDAD)
ok(iC.estado === 'en-curso', 'estado en curso')
ok(iC.progresoEsperado !== null && Math.round(iC.progresoEsperado) === 52, `esperado ~52% (obtuvo ${Math.round(iC.progresoEsperado ?? -1)})`)
ok(iC.atrasada === true, 'atraso físico detectado (>10pp)')
ok((iC.diasAtrasoFisico ?? 0) >= 9 && (iC.diasAtrasoFisico ?? 0) <= 11, `≈10 días de atraso físico (obtuvo ${iC.diasAtrasoFisico})`)

console.log('\n=== 11. Informe de atrasos (marcadas) ===')
const informe = construirInformeAtrasos([
  { actividad: vencida, info: infoV },
  { actividad: tAtraso, info: iT },
  { actividad: tAdel, info: iA },
])
ok(informe.totalMarcadas === 3, 'total marcadas 3')
ok(informe.atrasadas === 2, 'atrasadas 2')
ok(informe.peorAtrasoDias === 49, 'peor atraso 49')
ok(informe.filas[0]?.actividad.id === 'V', 'ordenadas peor primero')
ok(informe.resumen.includes('2 están atrasadas'), 'resumen correcto')

console.log('\n=== 12. Curva S ===')
const actsCurva = [
  act({ id: 'A', nombre: 'A', fechaInicio: '2026-01-05', fechaFin: '2026-01-19', costoPlanificado: 1000, progreso: 100 }),
  act({ id: 'B', nombre: 'B', fechaInicio: '2026-01-20', fechaFin: '2026-02-03', costoPlanificado: 3000, progreso: 50 }),
]
const certs = [
  { fecha: '2026-01-31', valor: 800 },
  { fecha: '2026-02-15', valor: 1200 },
]
const curva = calcularCurvaS(actsCurva, H('2026-02-03'), MODALIDAD, 'mes', certs)
ok(curva.conCostos === true, 'con costos')
ok(curva.pvTotal === 4000, `PV total 4000 (obtuvo ${curva.pvTotal})`)
ok(curva.evHoy === 2500, `EV a hoy 2500 (obtuvo ${curva.evHoy})`)
ok(curva.spi !== null && Math.abs(curva.spi - 0.625) < 0.01, `SPI=0.625 (obtuvo ${curva.spi})`)
ok(curva.certificadoHoy === 2000, `certificado acumulado 2000 (obtuvo ${curva.certificadoHoy})`)
ok(curva.puntos.length >= 2, 'puntos por mes')
const curvaSem = calcularCurvaS(actsCurva, H('2026-02-03'), MODALIDAD, 'semana', certs)
ok(curvaSem.puntos.length > curva.puntos.length, 'más puntos en semanas que meses')

console.log('\n=== 13. Físico-financiero ===')
const ff = calcularFisicoFinanciero(actsCurva, certs, H('2026-02-03'), MODALIDAD)
ok(ff.filas.length >= 2, `filas por mes (obtuvo ${ff.filas.length})`)
ok(ff.presupuestoTotal === 4000, 'presupuesto 4000')
ok(ff.certificadoTotal === 2000, 'certificado 2000')
ok(ff.fisicoEjecutadoPct === 62.5, `% físico 62.5 (obtuvo ${ff.fisicoEjecutadoPct})`)
ok(ff.financieroEjecutadoPct === 50, `% financiero 50 (obtuvo ${ff.financieroEjecutadoPct})`)
const enero = ff.filas.find((f) => f.clave === '2026-01')
ok(enero !== undefined && enero.planFisicoPct === 85, `enero plan 85% (obtuvo ${enero?.planFisicoPct})`)
ok(enero !== undefined && enero.certificado === 800, `enero certificado 800 (obtuvo ${enero?.certificado})`)

console.log('\n=== 14. Parser de fechas/números ===')
igual(parsearFechaFlex('2026-01-15'), '2026-01-15', 'ISO')
igual(parsearFechaFlex('15/01/2026'), '2026-01-15', 'DD/MM/YYYY')
igual(parsearFechaFlex('15-01-26'), '2026-01-15', 'DD-MM-YY')
igual(parsearFechaFlex('15.1.2026'), '2026-01-15', 'DD.M.YYYY')
igual(parsearFechaFlex(45658), '2025-01-01', 'serial Excel 45658 = 2025-01-01')
igual(parsearFechaFlex(45699), '2025-02-11', 'serial Excel 45699 = 2025-02-11')
igual(parsearFechaFlex('Enero 2026'), '2026-01-01', 'mes nombre')
igual(parsearFechaFlex('no fecha'), null, 'basura → null')
igual(parsearNumeroFlex('1.234,56'), 1234.56, 'número cubano')
igual(parsearNumeroFlex('$1,234.56'), 1234.56, 'número americano con $')
igual(parsearDuracionFlex('15 días'), 15, 'duración días')
igual(parsearDuracionFlex('3 semanas', 'sabados-habiles'), 18, '3 semanas = 18 días sáb-háb')

console.log('\n=== 15. Parser de texto (imagen asistida) ===')
const texto = [
  'A-1 | Excavación y movimiento de tierra | 05/01/2026 | 20/01/2026 |  |  | 50%',
  'A-2 Cimentación y zapatas 21/01/2026 45d 120000',
  'M-1 Hito: fundación terminada 05/03/2026',
].join('\n')
const filas = parsearFilasTexto(texto, MODALIDAD)
ok(filas.length === 3, `3 filas (obtuvo ${filas.length})`)
ok(filas[0]?.nombre === 'Excavación y movimiento de tierra', `fila 1 nombre (obtuvo "${filas[0]?.nombre}")`)
igual(filas[0]?.fechaInicio, '2026-01-05', 'fila 1 inicio')
igual(filas[0]?.fechaFin, '2026-01-20', 'fila 1 fin')
ok(filas[0]?.codigo === 'A-1', 'fila 1 código')
igual(filas[0]?.progreso, 50, 'fila 1 %')
ok(filas[1]?.nombre === 'Cimentación y zapatas', `fila 2 nombre (obtuvo "${filas[1]?.nombre}")`)
igual(filas[1]?.duracionDias, 45, 'fila 2 duración')
igual(filas[1]?.costoPlanificado, 120000, 'fila 2 costo')
igual(filas[2]?.fechaInicio, '2026-03-05', 'fila 3 hito fecha')

console.log('\n=== 16. Mapeo de columnas Excel ===')
const mapa = mapearColumnasExcel(['No.', 'Descripción de la actividad', 'Inicio', 'Fin', 'Duración (días)', 'Costo CUP', 'Ejecutor', 'Avance %'])
ok(mapa.valido, 'mapa válido')
ok(mapa.nombre === 1, `nombre col 1 (obtuvo ${mapa.nombre})`)
ok(mapa.codigo === 0, `código col 0 (obtuvo ${mapa.codigo})`)
ok(mapa.inicio === 2 && mapa.fin === 3 && mapa.duracion === 4 && mapa.costo === 5 && mapa.responsable === 6 && mapa.progreso === 7, 'todas las columnas detectadas')
const filaEx = filaDesdeExcel(['A-1', 'Zanjas', '05/01/2026', '20/01/2026', 15, '1.234,56', 'Brigada 3', '25%'], mapa, MODALIDAD)
ok(filaEx.nombre === 'Zanjas', 'excel fila nombre')
igual(filaEx.fechaInicio, '2026-01-05', 'excel fila inicio')
igual(filaEx.costoPlanificado, 1234.56, 'excel fila costo')
igual(filaEx.duracionDias, 15, 'excel fila duración')
igual(filaEx.progreso, 25, 'excel fila %')

console.log('\n=== 17. Duración del plan desde fechas (modalidad) ===')
ok(duracionPlan(act({ id: 'x', nombre: 'x', fechaInicio: '2026-01-05', fechaFin: '2026-01-19' }), MODALIDAD) === 15, '15 días calendario inclusivos')
ok(duracionPlan(act({ id: 'x', nombre: 'x', fechaInicio: '2026-01-05', fechaFin: '2026-01-19' }), SAB) === 13, '13 días con domingo no contable')

console.log('\n=== 18. Vínculo con el plazo del objeto (validarActividadEnPlazo) ===')
const PLAZO = { inicio: '2026-01-05', fin: '2026-12-20' }
const vDentro = validarActividadEnPlazo(
  { fechaInicio: '2026-02-01', fechaFin: '2026-03-15', fechaInicioReal: '2026-02-03', fechaFinReal: '2026-03-10' },
  PLAZO,
)
ok(vDentro.ok, 'fechas dentro del plazo: ok')
ok(vDentro.rangoTexto === '5/1/2026 → 20/12/2026', `rango legible (obtuvo "${vDentro.rangoTexto}")`)

const vAntes = validarActividadEnPlazo({ fechaInicio: '2025-12-30' }, PLAZO)
ok(!vAntes.ok && vAntes.errores.length === 1, 'inicio anterior al plazo: rechazado')
ok(vAntes.errores[0]?.includes('ANTERIOR'), `mensaje ANTERIOR (obtuvo "${vAntes.errores[0]}")`)

const vDespues = validarActividadEnPlazo({ fechaFin: '2027-01-15' }, PLAZO)
ok(!vDespues.ok && vDespues.errores[0]?.includes('POSTERIOR'), 'fin posterior al plazo: rechazado')

const vReal = validarActividadEnPlazo({ fechaFinReal: '2027-02-01' }, PLAZO)
ok(!vReal.ok && vReal.errores[0]?.includes('fin real'), 'fin real fuera del plazo: rechazado')

const vBordes = validarActividadEnPlazo({ fechaInicio: '2026-01-05', fechaFin: '2026-12-20' }, PLAZO)
ok(vBordes.ok, 'los bordes del plazo cuentan como dentro (inclusivo)')

const vSinPlazo = validarActividadEnPlazo({ fechaInicio: '1999-01-01' }, { inicio: null, fin: null })
ok(vSinPlazo.ok && vSinPlazo.rangoTexto === null, 'objeto sin plazo: sin restricción')

const vVarias = validarActividadEnPlazo(
  { fechaInicio: '2025-12-01', fechaFin: '2027-05-05' },
  PLAZO,
)
ok(!vVarias.ok && vVarias.errores.length === 2, `dos errores cuando inicio y fin salen (obtuvo ${vVarias.errores.length})`)

console.log('\n=== 19. Extensión del plazo desde el cronograma (calcularExtensionPlazo) ===')
const extDentro = calcularExtensionPlazo(
  [{ fechaInicio: '2026-02-01', fechaFin: '2026-03-15' }],
  PLAZO,
)
ok(extDentro === null, 'fechas dentro del plazo: nada que extender')

const extSinPlazo = calcularExtensionPlazo([{ fechaInicio: '1999-01-01' }], { inicio: null, fin: null })
ok(extSinPlazo === null, 'objeto sin plazo: sin propuesta')

const extVacio = calcularExtensionPlazo([], PLAZO)
ok(extVacio === null, 'sin fechas: sin propuesta')

// Cronograma importado más largo: fin después del plazo.
const extFin = calcularExtensionPlazo(
  [
    { fechaInicio: '2026-02-01', fechaFin: '2026-03-15' },
    { fechaInicio: '2026-11-01', fechaFin: '2027-03-20' },
  ],
  PLAZO,
)
ok(extFin !== null, 'fin posterior al plazo: hay propuesta')
if (extFin) {
  ok(extFin.ampliaFin === true && extFin.ampliaInicio === false, 'solo amplia el fin')
  ok(extFin.nuevoInicio.getTime() === H('2026-01-05').getTime(), 'inicio se mantiene (no estrecha)')
  ok(extFin.nuevoFin.getTime() === H('2027-03-20').getTime(), 'fin = fecha más tardía')
  ok(extFin.rangoPropuesto === '5/1/2026 → 20/3/2027', `rango propuesto legible (obtuvo "${extFin.rangoPropuesto}")`)
  ok(extFin.rangoActual === '5/1/2026 → 20/12/2026', `rango actual legible (obtuvo "${extFin.rangoActual}")`)
}

// Actividad que empieza antes del plazo: se adelanta el inicio.
const extInicio = calcularExtensionPlazo(
  [{ fechaInicio: '2025-11-10', fechaFin: '2026-02-01' }],
  PLAZO,
)
ok(extInicio !== null && extInicio.ampliaInicio === true && extInicio.ampliaFin === false, 'solo amplia el inicio')
ok(extInicio?.nuevoInicio.getTime() === H('2025-11-10').getTime(), 'nuevo inicio = fecha más temprana')
ok(extInicio?.nuevoFin.getTime() === H('2026-12-20').getTime(), 'fin se mantiene (no estrecha)')

// Ambos lados + fechas reales cuentan.
const extAmbos = calcularExtensionPlazo(
  [{ fechaInicio: '2025-10-01', fechaFinReal: '2027-06-15' }],
  PLAZO,
)
ok(extAmbos !== null && extAmbos.ampliaInicio && extAmbos.ampliaFin, 'amplia por ambos lados')
ok(extAmbos?.nuevoInicio.getTime() === H('2025-10-01').getTime(), 'inicio = min de TODAS las fechas')
ok(extAmbos?.nuevoFin.getTime() === H('2027-06-15').getTime(), 'fin = max de TODAS las fechas (incluye la real)')

// Nunca estrecha: aunque todas las fechas queden a media ventana, no propone nada.
const extMedia = calcularExtensionPlazo(
  [{ fechaInicio: '2026-03-01', fechaFin: '2026-04-01' }],
  PLAZO,
)
ok(extMedia === null, 'nunca propone estrechar el plazo')

console.log('\n=== 20. Paros técnicos: motor de días contables (v1.31.0) ===')
// Paro de una semana completa (calendario): 2026-02-02..08.
const PARO1 = expandirParos([{ inicio: '2026-02-02', fin: '2026-02-08', motivo: 'Falta de cemento' }])
ok(PARO1.size === 7, `paro de 7 días expande 7 (obtuvo ${PARO1.size})`)
ok(PARO1.has('2026-02-05'), 'el set contiene los días del rango')
ok(!PARO1.has('2026-02-09'), 'el set no contiene el día siguiente')
// Paro de UN día (sin fin).
const PARO2 = expandirParos([{ inicio: '2026-02-15', fin: null, motivo: 'Apagón' }])
ok(PARO2.size === 1 && PARO2.has('2026-02-15'), 'paro sin fin = un solo día')
// Rango invertido se tolera.
const PARO3 = expandirParos([{ inicio: '2026-03-10', fin: '2026-03-08', motivo: null }])
ok(PARO3.size === 3, `rango invertido se reordena (obtuvo ${PARO3.size})`)

// esDiaHabil: el paro no es contable NINGUNA modalidad (incluso calendario).
ok(esDiaHabil(H('2026-02-05'), 'calendario') === true, 'sin paros, calendario: contable')
ok(esDiaHabil(H('2026-02-05'), 'calendario', PARO1) === false, 'calendario + paro: NO contable')
ok(esDiaHabil(H('2026-02-05'), 'sabados-habiles', PARO1) === false, 'sáb-hábiles + paro: NO contable')
ok(esDiaHabil(H('2026-02-09'), 'calendario', PARO1) === true, 'fuera del paro sigue contable')

// contarDiasHabiles con paros en CALENDARIO (deja de usar el atajo aritmético).
igual(contarDiasHabiles(H('2026-02-01'), H('2026-02-10'), 'calendario'), 9, 'sin paros: 9 días calendario')
igual(contarDiasHabiles(H('2026-02-01'), H('2026-02-10'), 'calendario', PARO1), 2, 'con paro de 7: 2 días')
igual(contarDiasHabiles(H('2026-02-01'), H('2026-02-10'), 'sabados-habiles', PARO1), 2, 'sáb-háb con paro: 2 (feb 2026 sin domingos solapados)')

// calcularFechaFinDesdeDuración salta los paros.
ok(
  calcularFechaFinDesdeDuracion(H('2026-02-01'), 5, 'calendario', PARO1).toISOString().slice(0, 10) === '2026-02-13',
  '5 días desde 1/2 con paro 2-8/2 → 13/2 (salta el paro)',
)
ok(
  calcularFechaFinDesdeDuracion(H('2026-02-01'), 5, 'calendario').toISOString().slice(0, 10) === '2026-02-06',
  'sin paros la misma duración → 6/2 (invariante intacta)',
)

// diasParoEnRango cuenta dentro de una ventana.
igual(diasParoEnRango(PARO1, H('2026-02-05'), H('2026-02-15')), 4, 'días de paro en [5..15]/2 = 4')

// normalizarParosTecnicos: validación de la entrada.
const norm = normalizarParosTecnicos([
  { inicio: '2026-02-02', fin: '2026-02-08', motivo: '  Ciclón  ' },
  { inicio: 'basura' },
  { inicio: '2026-03-05', fin: '2026-03-01' },
])
ok(norm.paros.length === 1, `una entrada válida sobrevive (obtuvo ${norm.paros.length})`)
ok(norm.paros[0]?.motivo === 'Ciclón', 'el motivo se recorta')
igual(norm.errores.length, 2, 'dos entradas inválidas reportadas')
const normVacio = normalizarParosTecnicos([])
ok(normVacio.paros.length === 0 && normVacio.errores.length === 0, 'lista vacía: limpia')

console.log('\n=== 21. Paros técnicos: atraso honesto (v1.31.0) ===')
// Objeto con plazo hasta 2026-02-10, "hoy" 2026-03-31 (49 días calendario
// de atraso). Con un paro del 11/2 al 10/3 (28 días DENTRO del atraso):
// el atraso honesto son 49 − 28 = 21.
const PARO_FEBRERO = expandirParos([{ inicio: '2026-02-11', fin: '2026-03-10', motivo: 'Falta de cemento' }])
const objetoAtrasado = { fechaInicio: '2026-01-05', fechaFin: '2026-02-10', terminada: false, fechaFinReal: null }
const estadoSinParos = calcularEstadoCronograma(objetoAtrasado, H('2026-03-31'), 'objeto', 'calendario')
const estadoConParos = calcularEstadoCronograma(objetoAtrasado, H('2026-03-31'), 'objeto', 'calendario', PARO_FEBRERO)
ok(estadoSinParos.estado === 'atrasada' && estadoSinParos.dias === 49, `sin paros: 49 días (obtuvo ${estadoSinParos.dias})`)
ok(estadoConParos.estado === 'atrasada' && estadoConParos.dias === 21, `con paro 11/2→10/3: 21 días (obtuvo ${estadoConParos.dias})`)
ok(estadoConParos.descripcion.includes('paro técnico'), 'la descripción explica el atraso honesto')

// Atraso de ACTIVIDAD con paros (misma vencida de la sección 7).
const infoV2 = calcularAtrasoActividad(vencida, hoy, MODALIDAD, null, PARO_FEBRERO)
igual(infoV2.desglose.dias, 21, `vencida 49 → con paro dentro del atraso: 21 días (obtuvo ${infoV2.desglose.dias})`)

// Red CPM: la sucesora salta los días de paro (A NO se acorta: el paro
// es posterior a su barra; B empieza tras el paro).
const redParo = calcularRedCPM(acts, deps, MODALIDAD, H('2026-01-05'), expandirParos([{ inicio: '2026-01-10', fin: '2026-01-14', motivo: 'rotura' }]))
ok(redParo.nodos['A']?.ef?.toISOString().slice(0, 10) === '2026-01-09', `A: EF intacto 9/1 (el paro 10-14/1 es posterior a su barra; obtuvo ${redParo.nodos['A']?.ef?.toISOString().slice(0, 10)})`)
ok(redParo.nodos['B']?.es?.toISOString().slice(0, 10) === '2026-01-15', `B: ES = día contable tras el paro (obtuvo ${redParo.nodos['B']?.es?.toISOString().slice(0, 10)})`)
ok(redParo.nodos['B']?.ef?.toISOString().slice(0, 10) === '2026-01-24', `B: EF = 24/1 (obtuvo ${redParo.nodos['B']?.ef?.toISOString().slice(0, 10)})`)

console.log('\n=== 22. Línea base: comparación (v1.31.0) ===')
const base: EntradaLineaBase[] = [
  { actividadId: 'A', codigo: 'A-1', nombre: 'Excavación', orden: 0, fechaInicio: '2026-01-05', fechaFin: '2026-01-09', duracionDias: null, esHito: false, costoPlanificado: 1000 },
  { actividadId: 'B', codigo: 'A-2', nombre: 'Cimentación', orden: 1, fechaInicio: '2026-01-10', fechaFin: '2026-01-19', duracionDias: 10, esHito: false, costoPlanificado: 2000 },
  { actividadId: 'Z', codigo: 'Z', nombre: 'Vieja', orden: 2, fechaInicio: '2026-02-01', fechaFin: '2026-02-05', duracionDias: null, esHito: false, costoPlanificado: null },
]
// Plan ACTUAL: A igual; B corrida 10 días; C es nueva; Z eliminada.
const actsLb = [
  act({ id: 'A', nombre: 'Excavación', fechaInicio: '2026-01-05', fechaFin: '2026-01-09' }),
  act({ id: 'B', nombre: 'Cimentación', fechaInicio: '2026-01-20', fechaFin: '2026-01-29', duracionDias: 10 }),
  act({ id: 'C', nombre: 'Estructura', duracionDias: 20 }),
]
const lb = compararLineaBase(actsLb, base, MODALIDAD)
igual(lb.totalBase, 3, 'total en la base 3')
igual(lb.totalActual, 3, 'total actual 3')
igual(lb.corridas, 1, 'B corrida')
igual(lb.nuevas, 1, 'C nueva')
igual(lb.eliminadas, 1, 'Z eliminada')
const filaB = lb.filas.find((f) => f.actividadId === 'B')
ok(filaB?.estado === 'corrida', 'fila B corrida')
igual(filaB?.desfaseFinDias, 10, `B desfase fin +10 (obtuvo ${filaB?.desfaseFinDias})`)
igual(filaB?.desfaseInicioDias, 10, 'B desfase inicio +10')
const filaA = lb.filas.find((f) => f.actividadId === 'A')
ok(filaA?.estado === 'igual', 'fila A igual')
igual(filaA?.desfaseFinDias, 0, 'A sin desfase')
const filaZ = lb.filas.find((f) => f.actividadId === 'Z')
ok(filaZ?.estado === 'eliminada' && filaZ.enActual === false, 'fila Z eliminada')
// Fin de la base 2026-02-05 (Z) vs fin actual (C por la red: 2026-02-08… B fin 29/1 + C 20d).
ok(lb.finBase?.toISOString().slice(0, 10) === '2026-02-05', `fin base 5/2 (obtuvo ${lb.finBase?.toISOString().slice(0, 10)})`)
ok(lb.resumen.includes('1 actividad corrida'), `el resumen menciona la corrida (obtuvo "${lb.resumen}")`)
// Base vacía.
const lbVacia = compararLineaBase(actsLb, [], MODALIDAD)
ok(lbVacia.resumen.includes('Sin línea base'), 'base vacía: resumen claro')
ok(lbVacia.nuevas === 3, 'sin base: todas nuevas')

console.log('\n=== 23. Parte de avance (v1.32.0) ===')
{
  const hoy = H('2026-01-15')
  const actsP = [
    act({ id: 'T', nombre: 'Terminada', fechaInicio: '2026-01-01', fechaFin: '2026-01-05', terminada: true, fechaFinReal: '2026-01-06', progreso: 100, orden: 0 }),
    act({ id: 'H', nombre: 'Hito', esHito: true, fechaInicio: '2026-01-10', orden: 1 }),
    act({ id: 'SP', nombre: 'Sin plan', orden: 2 }),
    act({ id: 'V', nombre: 'Vencida', fechaInicio: '2026-01-01', fechaFin: '2026-01-05', progreso: 30, orden: 3 }),
    act({ id: 'C', nombre: 'En curso', fechaInicio: '2026-01-10', fechaFin: '2026-01-25', progreso: 20, fechaInicioReal: '2026-01-10', orden: 4 }),
    act({ id: 'P', nombre: 'Pendiente', fechaInicio: '2026-01-20', fechaFin: '2026-01-30', orden: 5 }),
  ]
  const infosP: Record<string, InfoAtrasoActividad> = {}
  for (const a of actsP) infosP[a.id] = calcularAtrasoActividad(a, hoy, MODALIDAD)
  const parte = construirParteAvance(actsP, infosP)
  igual(parte.filas.length, 3, '3 filas vivas con plan')
  igual(parte.terminadas, 1, '1 terminada excluida')
  igual(parte.excluidas, 2, 'hito y sin plan excluidas')
  ok(parte.filas[0]?.actividad.id === 'V', 'la vencida va primera (necesita atención)')
  igual(parte.necesitanAtencion, 2, 'dos necesitan atención (la vencida y la de avance atrasado)')
  ok(parte.resumen.includes('3 actividades por actualizar'), `resumen con el total (obtuvo "${parte.resumen}")`)
  const filaC = parte.filas.find((f) => f.actividad.id === 'C')
  ok(filaC != null && !filaC.faltaInicioReal, 'C no pide inicio real (ya lo tiene)')
  // Plan de C: 10→25 (16 días), hoy 15 → transcurridos 6 → 6/16 = 37.5 %
  ok(filaC != null && filaC.esperado !== null && Math.abs(filaC.esperado - 37.5) < 0.01, `esperado de C ≈ 37.5 % (obtuvo ${filaC?.esperado})`)
  const filaV = parte.filas.find((f) => f.actividad.id === 'V')
  ok(filaV != null && filaV.faltaInicioReal, 'V pide inicio real (avance sin fecha de inicio)')
  // Sin vivas: resumen claro.
  const parte2 = construirParteAvance([actsP[0] as DatosActividad], { T: infosP['T'] as InfoAtrasoActividad })
  ok(parte2.filas.length === 0 && parte2.resumen.includes('terminadas'), 'sin vivas: mensaje de todas terminadas')

  // validarFilaAvance: semántica de una fila.
  const base10 = act({ id: 'B10', nombre: 'Base', fechaInicio: '2026-01-01', fechaFin: '2026-01-20', progreso: 10 })
  igual(
    validarFilaAvance({ id: 'B10', progreso: 120 }, base10),
    'El avance debe estar entre 0 y 100 %.',
    'progreso fuera de rango',
  )
  igual(
    validarFilaAvance({ id: 'B10', fechaInicioReal: '2026-01-10', fechaFinReal: '2026-01-05' }, base10),
    'La fecha real de fin es anterior a la de inicio.',
    'fin real anterior al inicio real',
  )
  igual(
    validarFilaAvance({ id: 'B10', terminada: true }, base10),
    'Al marcar terminada, indique la fecha real de terminación.',
    'terminada sin fecha real',
  )
  ok(
    validarFilaAvance({ id: 'B10', terminada: true, fechaFinReal: '2026-01-18' }, base10) === null,
    'terminada con fecha: OK',
  )
  ok(validarFilaAvance({ id: 'B10' }, base10) === null, 'cambio vacío: OK')
  // La fecha real FINAL combina cambio + estado actual.
  const conInicio = act({ id: 'B11', nombre: 'Con inicio', fechaInicio: '2026-01-01', fechaFin: '2026-01-20', progreso: 10, fechaInicioReal: '2026-01-08' })
  igual(
    validarFilaAvance({ id: 'B11', fechaFinReal: '2026-01-06' }, conInicio),
    'La fecha real de fin es anterior a la de inicio.',
    'fin del cambio anterior al inicio YA guardado',
  )
}

console.log('\n=== 24. Pronóstico de terminación y alertas (v1.33.0) ===')
{
  const hoy = H('2026-01-14')

  // — Ritmo real: 50 % en 10 días contables ejecutados → 5 %/día.
  const a1 = act({ id: 'A', nombre: 'Cimentación', fechaInicio: '2026-01-05', fechaFin: '2026-01-14', progreso: 50, fechaInicioReal: '2026-01-05' })
  const red1 = calcularRedCPM([a1], [], MODALIDAD, hoy)
  const pr1 = calcularPronostico([a1], red1, hoy, MODALIDAD)
  const p1 = pr1.proyecciones[0]
  ok(p1?.base === 'ritmo', 'base ritmo real')
  ok(p1?.ritmoPctDia !== null && Math.abs(p1.ritmoPctDia - 5) < 0.01, `ritmo 5 %/día (obtuvo ${p1?.ritmoPctDia})`)
  ok(p1?.finPronostico?.toISOString().slice(0, 10) === '2026-01-24', `fin pronosticado 2026-01-24 (obtuvo ${p1?.finPronostico?.toISOString().slice(0, 10)})`)
  igual(p1?.desfaseDias ?? -1, 10, 'se alarga +10 días vs plan')
  ok(pr1.finPronostico?.toISOString().slice(0, 10) === '2026-01-24', 'fin global = el de la única actividad')
  igual(pr1.desvioPlanDias ?? -1, 10, 'desvío global vs plan +10')
  igual(pr1.conRitmo, 1, 'una proyección apoyada en ritmo real')
  ok(pr1.resumen.includes('terminaría'), 'resumen con la proyección')

  // — Desplazada: debía comenzar y no hay ejecución registrada.
  const a2 = act({ id: 'B', nombre: 'Estructura', fechaInicio: '2026-01-05', fechaFin: '2026-01-09' })
  const red2 = calcularRedCPM([a2], [], MODALIDAD, hoy)
  const pr2 = calcularPronostico([a2], red2, hoy, MODALIDAD)
  const p2 = pr2.proyecciones[0]
  ok(p2?.base === 'desplazada', 'base desplazada (sin comenzar)')
  ok(p2?.finPronostico?.toISOString().slice(0, 10) === '2026-01-18', `fin desplazada 2026-01-18 (obtuvo ${p2?.finPronostico?.toISOString().slice(0, 10)})`)
  igual(p2?.desfaseDias ?? -1, 9, 'se alarga +9 días vs plan')

  // — Plan vigente: comienza en el futuro → el plan manda.
  const a3 = act({ id: 'C', nombre: 'Acabados', fechaInicio: '2026-03-02', fechaFin: '2026-03-06' })
  const red3 = calcularRedCPM([a3], [], MODALIDAD, hoy)
  const pr3 = calcularPronostico([a3], red3, hoy, MODALIDAD)
  const p3 = pr3.proyecciones[0]
  ok(p3?.base === 'plan', 'base plan (comienza en el futuro)')
  ok(p3?.finPronostico?.getTime() === p3?.finPlan?.getTime(), 'fin pronosticado = fin del plan')
  igual(pr3.desvioPlanDias ?? -1, 0, 'sin desvío contra el plan')
  ok(pr3.resumen.includes('propio plan'), 'resumen: sin ejecución, el plan manda')

  // — Terminada tarde y al 100 % sin cerrar.
  const a4 = act({ id: 'D', nombre: 'Cubierta', fechaInicio: '2026-01-01', fechaFin: '2026-01-09', terminada: true, fechaFinReal: '2026-01-20', progreso: 100 })
  const a5 = act({ id: 'E', nombre: 'Pisos', fechaInicio: '2026-01-01', fechaFin: '2026-01-09', progreso: 100 })

  // — Global contra el PLAZO del objeto.
  const acts = [a1, a2, a3, a4, a5]
  const redG = calcularRedCPM(acts, [], MODALIDAD, hoy)
  const prG = calcularPronostico(acts, redG, hoy, MODALIDAD, undefined, {
    inicio: '2026-01-05',
    fin: '2026-01-14',
  })
  ok(prG.finPronostico?.toISOString().slice(0, 10) === '2026-03-06', 'fin global = el plan de la futura (03-06)')
  ok((prG.desvioPlazoDias ?? 0) > 0, 'se pasa del plazo (futuras incluidas)')
  ok(prG.resumen.includes('DESPUÉS'), 'resumen: fuera del plazo')
  const pr2b = calcularPronostico([a1, a4], calcularRedCPM([a1, a4], [], MODALIDAD, hoy), hoy, MODALIDAD, undefined, {
    inicio: '2026-01-05',
    fin: '2026-01-20',
  })
  igual(pr2b.desvioPlazoDias ?? -1, 4, 'desvío contra plazo 01-20: +4 días')
  const pr2c = calcularPronostico([a1, a4], calcularRedCPM([a1, a4], [], MODALIDAD, hoy), hoy, MODALIDAD, undefined, {
    inicio: '2026-01-05',
    fin: '2026-01-24',
  })
  igual(pr2c.desvioPlazoDias ?? -1, 0, 'plazo holgado: desvío 0')

  // — Con PAROS: el ritmo no cuenta los días de paro.
  const PAROS = expandirParos([{ inicio: '2026-01-12', fin: '2026-01-13', motivo: 'Ciclón' }])
  const prP = calcularPronostico([a1], red1, hoy, MODALIDAD, PAROS)
  const pP = prP.proyecciones[0]
  ok(pP?.ritmoPctDia !== null && Math.abs(pP.ritmoPctDia - 6.25) < 0.01, `con 2 días de paro el ritmo sube a 6.25 %/día (obtuvo ${pP?.ritmoPctDia})`)
  ok(pP?.finPronostico?.toISOString().slice(0, 10) === '2026-01-22', `fin con paros 2026-01-22 (obtuvo ${pP?.finPronostico?.toISOString().slice(0, 10)})`)

  // — ALERTAS sobre el mismo escenario.
  const infosG: Record<string, InfoAtrasoActividad> = {}
  for (const a of acts) infosG[a.id] = calcularAtrasoActividad(a, hoy, MODALIDAD, redG.nodos[a.id])
  const al = construirAlertas({ actividades: acts, infos: infosG, red: redG, pronostico: prG, comparacionBase: null })
  ok(al[0]?.severidad === 'danger', 'orden: las críticas primero')
  ok(al.some((x) => x.actividadId === 'A' && x.severidad === 'danger'), 'A: en curso crítica con avance atrasado → danger')
  ok(al.some((x) => x.actividadId === 'B' && x.titulo.includes('Sin comenzar')), 'B: sin comenzar → alerta con acción')
  ok(al.some((x) => x.actividadId === 'B' && x.accion === 'editar-actividad'), 'B: acción sugerida = editar actividad')
  ok(al.some((x) => x.actividadId === 'E' && x.severidad === 'info' && x.titulo.includes('100 %')), 'E: al 100 % sin cerrar → info')
  ok(al.some((x) => x.key === 'global:pronostico-plazo' && x.severidad === 'danger'), 'global: pronóstico fuera del plazo')
  ok(!al.some((x) => x.actividadId === 'C'), 'C (futura): sin alertas')
  ok(!al.some((x) => x.actividadId === 'D'), 'D (terminada): sin alertas')

  // Cronograma sano: cero alertas.
  const alLimpio = construirAlertas({
    actividades: [a3],
    infos: { C: infosG['C'] as InfoAtrasoActividad },
    red: redG,
    pronostico: pr3,
    comparacionBase: null,
  })
  igual(alLimpio.length, 0, 'cronograma sano: cero alertas')

  // Desfase contra la línea base → warning global.
  const alBase = construirAlertas({
    actividades: [a3],
    infos: { C: infosG['C'] as InfoAtrasoActividad },
    red: redG,
    pronostico: pr3,
    comparacionBase: { desfaseFinProyectoDias: 7 } as unknown as InfoLineaBase,
  })
  ok(alBase.some((x) => x.key === 'global:desfase-base' && x.severidad === 'warning'), 'desfase vs línea base → warning')
}

console.log('\n=== 25. Consolidación multi-objeto — radar de obra (v1.34.0) ===')
{
  const hoy = H('2026-01-14')

  // Objeto A «Albañilería» — CRÍTICO: única actividad crítica en curso
  // con avance atrasado y pronóstico que se sale del plazo (+10 días).
  const a1 = act({ id: 'A1', nombre: 'Cimentación', fechaInicio: '2026-01-05', fechaFin: '2026-01-14', progreso: 50, fechaInicioReal: '2026-01-05' })

  // Objeto B «Hidrosanitaria» — ATENCIÓN: cadena crítica larga y sana,
  // una vencida NO crítica (warning) y una que debía comenzar y no arrancó.
  // (B2/B3 usan duración sin fechaFin explícito: sin fecha fijada, la
  // holgura la da la red → NO críticas → sus alertas son warning.)
  const b1 = act({ id: 'B1', nombre: 'Redes hidráulicas', fechaInicio: '2026-01-05', fechaFin: '2026-06-30', progreso: 30, fechaInicioReal: '2026-01-05' })
  const b2 = act({ id: 'B2', nombre: 'Conexión domiciliaria', fechaInicio: '2025-12-01', duracionDias: 38, progreso: 50, fechaInicioReal: '2025-12-01' })
  const b3 = act({ id: 'B3', nombre: 'Prueba hidráulica', fechaInicio: '2026-01-10', duracionDias: 16, progreso: 0 })

  // Objeto D «Carpintería» — OK: todo comienza en el futuro.
  const d1 = act({ id: 'D1', nombre: 'Puertas y ventanas', fechaInicio: '2026-03-02', fechaFin: '2026-03-06' })

  const c = consolidarCronogramas({
    objetos: [
      { objetoId: 'objA', nombre: 'Albañilería', actividades: [a1], plazo: { inicio: '2026-01-05', fin: '2026-01-14' } },
      { objetoId: 'objB', nombre: 'Hidrosanitaria', actividades: [b1, b2, b3] },
      { objetoId: 'objC', nombre: 'Piscina', actividades: [] },
      { objetoId: 'objD', nombre: 'Carpintería', actividades: [d1] },
    ],
    modalidad: MODALIDAD,
    hoy,
  })

  const cA = c.objetos[0]
  const cB = c.objetos[1]
  const cC = c.objetos[2]
  const cD = c.objetos[3]

  igual(c.objetos.length, 4, 'un resumen por objeto (incluido el sin-plan)')
  ok(cA?.estado === 'critico', 'A: crítico (ruta crítica atrasada + pronóstico fuera del plazo)')
  igual(cA?.alertasDanger, 2, 'A: 2 alertas danger (crítica atrasada + global del plazo)')
  igual(cA?.alertasWarning, 0, 'A: sin warnings')
  igual(cA?.atrasadas, 1, 'A: 1 atrasada')
  igual(cA?.criticasAtrasadas, 1, 'A: la atrasada es de la ruta crítica')
  igual(cA?.sinComenzarVencidas, 0, 'A: ninguna sin comenzar')
  ok(cA?.titulosAlertas.some((t) => t.includes('RUTA CRÍTICA')), 'A: título de la crítica entre las alertas')
  ok(cA?.titulosAlertas.some((t) => t.includes('Pronóstico')), 'A: el pronóstico fuera del plazo también avisa')
  ok(cA?.desvioPlazoDias === 10, `A: desvío contra el plazo +10 días (obtuvo ${cA?.desvioPlazoDias})`)
  ok(cA?.inicioPlan?.toISOString().slice(0, 10) === '2026-01-05', 'A: inicio del plan 2026-01-05')
  ok(cA?.finPronostico?.toISOString().slice(0, 10) === '2026-01-24', 'A: fin pronosticado 2026-01-24')
  ok(cA?.finPlazo?.toISOString().slice(0, 10) === '2026-01-14', 'A: fin del plazo 2026-01-14')
  igual(cA?.avanceFisico, 50, 'A: avance físico 50 %')

  ok(cB?.estado === 'atencion', 'B: atención (warnings, sin danger)')
  igual(cB?.alertasWarning, 2, 'B: vencida no crítica + sin comenzar')
  igual(cB?.sinComenzarVencidas, 1, 'B: 1 sin comenzar (la prueba hidráulica)')
  ok(cB?.desvioPlazoDias === null, 'B: sin plazo → sin desvío')
  igual(cB?.totalActividades, 3, 'B: 3 actividades')
  igual(cB?.terminadas, 0, 'B: ninguna terminada')

  ok(cC?.estado === 'sin-plan', 'C: sin plan (0 actividades)')
  igual(cC?.totalActividades, 0, 'C: 0 actividades')
  ok(cC?.avanceFisico === null, 'C: sin avance medible')
  ok(cC?.finPronostico === null, 'C: sin fin pronosticado')

  ok(cD?.estado === 'ok', 'D: todo en orden (comienza en el futuro)')
  igual(cD?.alertasDanger + (cD?.alertasWarning ?? 0), 0, 'D: cero alertas')
  ok(cD?.finPronostico?.toISOString().slice(0, 10) === '2026-03-06', 'D: fin pronosticado = fin del plan')

  // Agregados de la obra.
  igual(c.conPlan, 3, 'obra: 3 objetos con actividades')
  igual(c.objetosCriticos, 1, 'obra: 1 crítico')
  igual(c.objetosAtencion, 1, 'obra: 1 en atención')
  igual(c.totalAtrasadas, 3, 'obra: 3 atrasadas (A1 en curso + B2 vencida + B3 atraso físico)')
  igual(c.totalCriticasAtrasadas, 1, 'obra: 1 crítica atrasada')
  ok(c.finPronostico?.toISOString().slice(0, 10) === '2026-03-06', 'obra: fin pronosticado = el más lejano (03-06)')
  ok(c.inicioPlan?.toISOString().slice(0, 10) === '2025-12-01', 'obra: inicio del plan = el más antiguo (B2, 12-01)')
  ok(c.desvioPlazoDias === 10, `obra: mayor desvío contra plazo 10 (obtuvo ${c.desvioPlazoDias})`)
  igual(c.avanceFisico, 26, 'obra: avance físico global (50+30+50+0+0)/5 = 26 %')
  ok(c.resumen.includes('Albañilería') && c.resumen.includes('en riesgo'), 'obra: el resumen señala al crítico')

  // Obra sana: cero alertas → resumen en orden.
  const sana = consolidarCronogramas({
    objetos: [{ objetoId: 'objD', nombre: 'Carpintería', actividades: [d1] }],
    modalidad: MODALIDAD,
    hoy,
  })
  igual(sana.objetosCriticos, 0, 'sana: sin críticos')
  ok(sana.desvioPlazoDias === null, 'sana: sin desvío (nadie tiene plazo)')
  ok(sana.resumen.includes('van en orden'), 'sana: resumen en orden')

  // Obra vacía.
  const vacia = consolidarCronogramas({ objetos: [], modalidad: MODALIDAD, hoy })
  igual(vacia.conPlan, 0, 'vacía: sin objetos con plan')
  ok(vacia.resumen.includes('Ningún objeto'), 'vacía: resumen lo dice')
}

console.log(`\n${fallos === 0 ? '✅ TODAS LAS PRUEBAS PASARON' : `❌ ${fallos} FALLOS`}\n`)
process.exit(fallos === 0 ? 0 : 1)
