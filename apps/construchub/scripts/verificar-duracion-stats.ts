// Prueba de verificación: funciones nuevas de domain/cronograma.ts (v1.23.0)
import {
  calcularFechaFinDesdeDuracion,
  diasDuracionPlazo,
  estadisticasCronograma,
  contarDiasHabiles,
} from '@suite/modulo-construchub/domain/cronograma'

const iso = (d: Date) => d.toISOString().slice(0, 10)
const d = (s: string) => new Date(`${s}T00:00:00Z`)

let fallos = 0
function check(nombre: string, cond: boolean, detalle?: string) {
  if (!cond) {
    fallos++
    console.log(`✗ ${nombre}${detalle ? ': ' + detalle : ''}`)
  } else {
    console.log(`✓ ${nombre}`)
  }
}

// 1) Duración 5 días hábiles (sábados hábiles) desde lunes 28 sep 2026:
//    mar 29(1), mié 30(2), jue 1(3), vie 2(4), sáb 3(5) → 2026-10-03
const f1 = calcularFechaFinDesdeDuracion(d('2026-09-28'), 5, 'sabados-habiles')
check('5 d háb. desde lun 28-sep = sáb 3-oct', iso(f1) === '2026-10-03', iso(f1))
check(
  'inversa: contarDiasHabiles(inicio, fin) = 5',
  contarDiasHabiles(d('2026-09-28'), f1, 'sabados-habiles') === 5,
  String(contarDiasHabiles(d('2026-09-28'), f1, 'sabados-habiles')),
)

// 2) 180 días calendario desde 2026-09-28 → 2027-03-27
const f2 = calcularFechaFinDesdeDuracion(d('2026-09-28'), 180, 'calendario')
check('180 d calendario desde 2026-09-28 = 2027-03-27', iso(f2) === '2027-03-27', iso(f2))

// 3) 6 días hábiles lunes-a-viernes desde lunes 28 sep 2026:
//    mar 29(1), mié 30(2), jue 1(3), vie 2(4), [sáb 3 y dom 4 no
//    cuentan], lun 5(5), mar 6(6) → 2026-10-06
const f3 = calcularFechaFinDesdeDuracion(d('2026-09-28'), 6, 'lunes-a-viernes')
check('6 d L-V desde lun 28-sep = mar 6-oct', iso(f3) === '2026-10-06', iso(f3))

// 4) diasDuracionPlazo (inversa con ISO)
check(
  'diasDuracionPlazo(2026-09-28 → 2026-10-03, sáb háb) = 5',
  diasDuracionPlazo('2026-09-28', '2026-10-03', 'sabados-habiles') === 5,
)

// 5) Estadísticas: plazo 28-sep → 10-oct(sábado) son 11 d hábiles
//    (29,30,1,2,3,5,6,7,8,9,10 — el domingo 4 no cuenta);
//    evaluado al 2026-09-30: 2 transcurridos, 9 restantes, 2/11
const stats = estadisticasCronograma(
  {
    fechaInicio: '2026-09-28',
    fechaFin: '2026-10-10',
    terminada: false,
    fechaFinReal: null,
  },
  d('2026-09-30'),
  'sabados-habiles',
)
check(
  'stats: totales=11, transcurridos=2, restantes=9, 2/11',
  stats !== null &&
    stats.diasTotales === 11 &&
    stats.diasTranscurridos === 2 &&
    stats.diasRestantes === 9 &&
    Math.round(stats.progreso * 1000) === 182, // 18.2%
  stats ? JSON.stringify(stats) : 'null',
)

// 6) Estadísticas con terminación real posterior al plazo: el
//    transcurrido se acota al total (la barra no pasa de 100%).
const stats2 = estadisticasCronograma(
  {
    fechaInicio: '2026-09-28',
    fechaFin: '2026-10-10',
    terminada: true,
    fechaFinReal: '2026-10-14',
  },
  d('2026-12-01'),
  'sabados-habiles',
)
check(
  'stats terminado tardío: transcurridos=11 (acotado), restantes=0, 100%',
  stats2 !== null &&
    stats2.diasTranscurridos === 11 &&
    stats2.diasRestantes === 0 &&
    stats2.progreso === 1,
  stats2 ? JSON.stringify(stats2) : 'null',
)

// 7) Sin plazo → null
check(
  'stats sin plazo = null',
  estadisticasCronograma({ fechaInicio: null, fechaFin: null, terminada: false, fechaFinReal: null }) === null,
)

console.log(fallos === 0 ? '\nTODO OK' : `\n${fallos} FALLOS`)
process.exit(fallos === 0 ? 0 : 1)
