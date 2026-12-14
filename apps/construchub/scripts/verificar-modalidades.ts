// Verificación rápida de la lógica de modalidades del cronograma (v1.21.0)
// Ejecutar: npx tsx scripts/verificar-modalidades.ts (desde la raíz del repo web)
import {
  calcularEstadoCronograma,
  contarDiasHabiles,
  esDiaHabil,
  MODALIDAD_DIAS_POR_DEFECTO,
  MODALIDADES_DIAS_PLAZO,
  normalizarModalidad,
  progresoCronograma,
  siguienteDiaHabil,
} from '@suite/modulo-construchub/domain/cronograma'

const D = (s: string) => new Date(s) // interpreta como UTC medianoche con "2026-01-05T00:00:00Z"

let fallos = 0
function verificar(nombre: string, cond: boolean, detalle = '') {
  if (cond) console.log(`  ✓ ${nombre}`)
  else {
    fallos++
    console.error(`  ✗ ${nombre} ${detalle}`)
  }
}

console.log('== Modalidades ==')
verificar('catálogo tiene 3 modalidades', MODALIDADES_DIAS_PLAZO.length === 3)
verificar('por defecto = sábados hábiles', MODALIDAD_DIAS_POR_DEFECTO === 'sabados-habiles')
verificar('normalizar inválido → por defecto', normalizarModalidad('blah') === 'sabados-habiles')
verificar('normalizar válido se respeta', normalizarModalidad('calendario') === 'calendario')
verificar('normalizar null → por defecto', normalizarModalidad(null) === 'sabados-habiles')

console.log('== esDiaHabil (sábado 10 ene 2026, domingo 11 ene 2026, lunes 12 ene 2026) ==')
const sab = D('2026-01-10T00:00:00Z'), dom = D('2026-01-11T00:00:00Z'), lun = D('2026-01-12T00:00:00Z')
verificar('sábado hábil en sabados-habiles', esDiaHabil(sab, 'sabados-habiles'))
verificar('sábado NO hábil en lunes-a-viernes', !esDiaHabil(sab, 'lunes-a-viernes'))
verificar('sábado hábil en calendario', esDiaHabil(sab, 'calendario'))
verificar('domingo NO hábil en sabados-habiles', !esDiaHabil(dom, 'sabados-habiles'))
verificar('domingo hábil en calendario', esDiaHabil(dom, 'calendario'))
verificar('lunes hábil en todas', esDiaHabil(lun, 'sabados-habiles') && esDiaHabil(lun, 'lunes-a-viernes') && esDiaHabil(lun, 'calendario'))

console.log('== Feriados ==')
verificar('1 de mayo NO hábil (sabados-habiles)', !esDiaHabil(D('2026-05-01T00:00:00Z'), 'sabados-habiles'))
verificar('Viernes Santo 3 abr 2026 NO hábil', !esDiaHabil(D('2026-04-03T00:00:00Z'), 'sabados-habiles'))
verificar('26 de julio NO hábil', !esDiaHabil(D('2026-07-26T00:00:00Z'), 'lunes-a-viernes'))

console.log('== contarDiasHabiles (5→12 enero 2026: S-D-L-M-M-J-V-S) ==')
const a = D('2026-01-05T00:00:00Z'), b = D('2026-01-12T00:00:00Z')
verificar('calendario = 7 días', contarDiasHabiles(a, b, 'calendario') === 7, `→ ${contarDiasHabiles(a, b, 'calendario')}`)
verificar('sabados-habiles = 6 (excluye solo domingo 11)', contarDiasHabiles(a, b, 'sabados-habiles') === 6, `→ ${contarDiasHabiles(a, b, 'sabados-habiles')}`)
verificar('lunes-a-viernes = 5 (excluye sáb 10 y dom 11)', contarDiasHabiles(a, b, 'lunes-a-viernes') === 5, `→ ${contarDiasHabiles(a, b, 'lunes-a-viernes')}`)

console.log('== siguienteDiaHabil ==')
const sab2 = D('2026-01-10T00:00:00Z')
verificar('sábado en sabados-habiles → el mismo sábado', siguienteDiaHabil(sab2, 'sabados-habiles').getTime() === sab2.getTime())
verificar('domingo en sabados-habiles → lunes 12', siguienteDiaHabil(D('2026-01-11T00:00:00Z'), 'sabados-habiles').getTime() === D('2026-01-12T00:00:00Z').getTime())
verificar('sábado en lunes-a-viernes → lunes 12', siguienteDiaHabil(sab2, 'lunes-a-viernes').getTime() === D('2026-01-12T00:00:00Z').getTime())
verificar('calendario → la misma fecha', siguienteDiaHabil(D('2026-01-11T00:00:00Z'), 'calendario').getTime() === D('2026-01-11T00:00:00Z').getTime())

console.log('== calcularEstadoCronograma ==')
// Plazo viernes 9 ene; terminado sábado 10 ene.
const datos = { fechaInicio: '2026-01-05', fechaFin: '2026-01-09', terminada: true, fechaFinReal: '2026-01-10' }
const infoSab = calcularEstadoCronograma(datos, D('2026-01-20T00:00:00Z'), 'objeto', 'sabados-habiles')
const infoLV = calcularEstadoCronograma(datos, D('2026-01-20T00:00:00Z'), 'objeto', 'lunes-a-viernes')
verificar('sábados-habiles: terminó 1 día hábil de atraso (el sábado cuenta)', infoSab.estado === 'terminada-atraso' && infoSab.dias === 1, `→ ${infoSab.estado} ${infoSab.dias}`)
verificar('lunes-a-viernes: sin atraso consumido (sábado no cuenta)', infoLV.estado === 'terminada-en-plazo', `→ ${infoLV.estado} ${infoLV.dias}`)
verificar('sábados-habiles: la descripción menciona "1 día hábil"', infoSab.descripcion.includes('1 día hábil'))

// No terminado, plazo venció: del viernes 9 al martes 13 (hoy).
const datos2 = { fechaInicio: '2026-01-05', fechaFin: '2026-01-09', terminada: false, fechaFinReal: null }
const info2Sab = calcularEstadoCronograma(datos2, D('2026-01-13T00:00:00Z'), 'objeto', 'sabados-habiles')
const info2Cal = calcularEstadoCronograma(datos2, D('2026-01-13T00:00:00Z'), 'objeto', 'calendario')
verificar('sabados-habiles: atrasado 3 días (sáb + lun + mar)', info2Sab.estado === 'atrasada' && info2Sab.dias === 3, `→ ${info2Sab.dias}`)
verificar('calendario: atrasado 4 días (sáb+dom+lun+mar)', info2Cal.estado === 'atrasada' && info2Cal.dias === 4, `→ ${info2Cal.dias}`)
verificar('calendario: la descripción menciona "4 días calendario"', info2Cal.descripcion.includes('4 días calendario'))
verificar('sabados-habiles: la descripción menciona "3 días hábiles"', info2Sab.descripcion.includes('3 días hábiles'))

// En término: hoy 5 ene, plazo 9 ene → 4 días en calendario, 4 hábiles (sin fines de semana en el rango)
const datos3 = { fechaInicio: '2026-01-05', fechaFin: '2026-01-09', terminada: false, fechaFinReal: null }
const info3 = calcularEstadoCronograma(datos3, D('2026-01-05T00:00:00Z'), 'objeto', 'sabados-habiles')
verificar('en término, 4 días hábiles restantes', info3.estado === 'en-termino' && info3.dias === 4, `→ ${info3.dias}`)

console.log('== progresoCronograma ==')
const p = progresoCronograma({ fechaInicio: '2026-01-05', fechaFin: '2026-01-12', terminada: false, fechaFinReal: null }, D('2026-01-08T00:00:00Z'), 'calendario')
verificar('calendario 3/7 ≈ 0.43', Math.abs((p ?? 0) - 3 / 7) < 1e-9, `→ ${p}`)

console.log(fallos === 0 ? '\nTODAS LAS VERIFICACIONES PASARON' : `\n${fallos} FALLOS`)
process.exit(fallos === 0 ? 0 : 1)
