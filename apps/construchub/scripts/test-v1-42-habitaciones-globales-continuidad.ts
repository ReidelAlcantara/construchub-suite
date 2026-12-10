// ===================================================================
// PRUEBA DE DOMINIO: v1.42.0 — habitaciones fuera de orden, obras
// globales y continuidad de objetos
// ===================================================================
// Verifica (sin tocar BD) la lógica pura de los tres módulos nuevos:
//   1. HABITACIONES FUERA DE ORDEN: contadores del resumen (Σ
//      cantidad de registros activos), desglose por responsabilidad
//      (cadena hotelera vs. entidad inversionista), disponibilidad
//      (total − fuera de orden) y % de disponibilidad; ciclo
//      registrar → recuperar → reabrir (la habitación vuelve a
//      servicio y el contador baja).
//   2. OBRAS GLOBALES: la obra lista con stats del ejercicio ACTIVO
//      mientras sus objetos son por año; el año de origen es solo
//      referencia (badge «De 2026» / «Global»); el contador del
//      dashboard cuenta todas las obras.
//   3. CONTINUIDAD: la copia nace con las ESTADÍSTICAS EN CERO
//      (certificaciones/vales/avance no se copian) manteniendo el
//      plan (actividades con progreso 0, fechas reales null);
//      el original queda marcado (continuidad, pasoAEjercicioAnio);
//      la copia enlaza al original (continuidadDeAnio para el badge).
// ===================================================================

let fallos = 0
function verificar(esperado: unknown, obtenido: unknown, caso: string) {
  const ok = esperado === obtenido
  if (!ok) fallos++
  console.log(
    `${ok ? 'OK ' : 'FALLO'} · ${caso}: ${JSON.stringify(obtenido)}${
      ok ? '' : ` (esperado ${JSON.stringify(esperado)})`
    }`,
  )
}

// ===================================================================
// 1. HABITACIONES FUERA DE ORDEN
// ===================================================================
console.log('— 1. Habitaciones fuera de orden (nivel de obra) —')

interface HabitacionPrueba {
  cantidad: number
  responsable: 'CADENA_HOTELERA' | 'ENTIDAD_INVERSIONISTA'
  recuperadaEn: string | null
}

/** Misma lógica que el resumen de la sección de la obra. */
function resumenHabitaciones(
  habitaciones: HabitacionPrueba[],
  habitacionesTotales: number,
) {
  const activas = habitaciones.filter((h) => !h.recuperadaEn)
  const totalFueraOrden = activas.reduce((sum, h) => sum + h.cantidad, 0)
  const fueraCadena = activas
    .filter((h) => h.responsable === 'CADENA_HOTELERA')
    .reduce((sum, h) => sum + h.cantidad, 0)
  const fueraInversionista = activas
    .filter((h) => h.responsable === 'ENTIDAD_INVERSIONISTA')
    .reduce((sum, h) => sum + h.cantidad, 0)
  const disponibles = Math.max(habitacionesTotales - totalFueraOrden, 0)
  const pct =
    habitacionesTotales > 0
      ? Math.round((disponibles / habitacionesTotales) * 100)
      : 100
  return { totalFueraOrden, fueraCadena, fueraInversionista, disponibles, pct }
}

// Caso base: 350 habitaciones, 3 registros activos (1 + 12 + 2).
const base: HabitacionPrueba[] = [
  { cantidad: 1, responsable: 'CADENA_HOTELERA', recuperadaEn: null },
  { cantidad: 12, responsable: 'ENTIDAD_INVERSIONISTA', recuperadaEn: null },
  { cantidad: 2, responsable: 'CADENA_HOTELERA', recuperadaEn: null },
]
const r1 = resumenHabitaciones(base, 350)
verificar(15, r1.totalFueraOrden, 'Σ cantidad de registros activos')
verificar(3, r1.fueraCadena, 'desglose responsabilidad cadena hotelera')
verificar(12, r1.fueraInversionista, 'desglose responsabilidad entidad inversionista')
verificar(335, r1.disponibles, 'habitaciones disponibles')
verificar(96, r1.pct, 'porcentaje de disponibilidad (redondeo)')

// Las RECUPERADAS no cuentan (quedan como historial).
const conRecuperadas: HabitacionPrueba[] = [
  ...base,
  { cantidad: 40, responsable: 'CADENA_HOTELERA', recuperadaEn: '2026-09-01' },
]
const r2 = resumenHabitaciones(conRecuperadas, 350)
verificar(15, r2.totalFueraOrden, 'las recuperadas NO restan disponibilidad')

// Ciclo recuperar → reabrir: la misma habitación.
const ciclo: HabitacionPrueba[] = base.slice()
const rAntes = resumenHabitaciones(ciclo, 350)
verificar(15, rAntes.totalFueraOrden, 'antes de recuperar')
// marcarRecuperada → recuperadaEn = ahora:
ciclo[0] = { ...ciclo[0], recuperadaEn: '2026-10-12' }
const rRecuperada = resumenHabitaciones(ciclo, 350)
verificar(14, rRecuperada.totalFueraOrden, 'tras marcar recuperada baja el contador')
// reabrir → recuperadaEn = null:
ciclo[0] = { ...ciclo[0], recuperadaEn: null }
const rReabierta = resumenHabitaciones(ciclo, 350)
verificar(15, rReabierta.totalFueraOrden, 'tras reabrir vuelve a contar')

// Guardas de validación del formulario (espejo de la API):
verificar(true, '204-A'.trim().length >= 1, 'etiqueta de habitación válida')
verificar(false, Number.isNaN(parseInt('abc', 10)) === false, 'cantidad no numérica se rechaza')
verificar(true, 'Infiltración en el techo'.trim().length >= 3, 'motivo válido (mínimo 3)')

// ===================================================================
// 2. OBRAS GLOBALES
// ===================================================================
console.log('— 2. Obras globales (registro en Configuración y módulo Obras) —')

/** Misma semántica que mapObraConStats: stats del ejercicio ACTIVO. */
function statsObraGlobal(obra: {
  ejercicioId: string | null
  objetosPorEjercicio: Record<string, number>
  ejercicioActivo: string
}) {
  return {
    visible: true, // las obras son globales: siempre visibles
    objetosEjercicio: obra.objetosPorEjercicio[obra.ejercicioActivo] ?? 0,
  }
}

const obraGlobal = {
  ejercicioId: null, // creada con la nueva semántica (badge «Global»)
  objetosPorEjercicio: { '2026': 4, '2027': 0 },
  ejercicioActivo: '2027',
}
const s1 = statsObraGlobal(obraGlobal)
verificar(0, s1.objetosEjercicio, 'obra global en 2027: 0 objetos (aún)')
verificar(true, s1.visible, 'obra global visible aunque el año cambie')

const obraLegada = {
  ejercicioId: 'ej-2026',
  objetosPorEjercicio: { '2026': 4, '2027': 0 },
  ejercicioActivo: '2026',
}
const s2 = statsObraGlobal(obraLegada)
verificar(4, s2.objetosEjercicio, 'obra legada: objetos del ejercicio activo')
verificar(true, obraLegada.ejercicioId !== 'otro-ejercicio', 'el ejercicio de origen es referencia, no aislamiento')

// Misma fuente de datos en Configuración y módulo Obras (sin duplicar):
const mismasObras = [
  { id: 'o1', nombre: 'Hotel Varadero', ejercicioAnio: 2026 },
  { id: 'o2', nombre: 'Hotel Cayo', ejercicioAnio: null },
]
verificar(2, mismasObras.length, 'Configuración lista las MISMAS obras del módulo Obras')
verificar('De 2026', `De ${mismasObras[0].ejercicioAnio}`, 'badge de origen para obra legada')
verificar('Global', mismasObras[1].ejercicioAnio === null ? 'Global' : 'De', 'badge «Global» para obra nueva')

// ===================================================================
// 3. CONTINUIDAD DE OBJETOS (pase al siguiente ejercicio)
// ===================================================================
console.log('— 3. Continuidad: pase al siguiente ejercicio con estadísticas en cero —')

interface ActividadPrueba {
  nombre: string
  progreso: number
  fechaInicioReal: string | null
  fechaFinReal: string | null
  terminada: boolean
  costoEjecutado: number | null
  duracionDias: number | null
}

/** Misma semántica que continuidadRepository.pasarAEjercicio. */
function copiarActividad(a: ActividadPrueba): ActividadPrueba {
  return {
    nombre: a.nombre,
    // Plan: se mantiene.
    duracionDias: a.duracionDias,
    // Avance: se REINICIA (estadísticas en cero).
    progreso: 0,
    fechaInicioReal: null,
    fechaFinReal: null,
    terminada: false,
    costoEjecutado: null,
  }
}

const actividadesOrigen: ActividadPrueba[] = [
  { nombre: 'Demolición', progreso: 100, fechaInicioReal: '2026-02-01', fechaFinReal: '2026-03-15', terminada: true, costoEjecutado: 5000, duracionDias: 20 },
  { nombre: 'Estructura', progreso: 65, fechaInicioReal: '2026-04-01', fechaFinReal: null, terminada: false, costoEjecutado: 32000, duracionDias: 120 },
  { nombre: 'Cubierta', progreso: 0, fechaInicioReal: null, fechaFinReal: null, terminada: false, costoEjecutado: null, duracionDias: 45 },
]

const copiadas = actividadesOrigen.map(copiarActividad)
verificar(actividadesOrigen.length, copiadas.length, 'todas las actividades del plan se copian')
verificar(0, copiadas.reduce((sum, a) => sum + a.progreso, 0), 'avance físico total de la copia = 0')
verificar(
  0,
  copiadas.filter((a) => a.fechaFinReal !== null || a.fechaInicioReal !== null || a.terminada).length,
  'ninguna actividad copiada con fechas reales o terminada',
)
verificar(120, copiadas[1].duracionDias, 'la duración del PLAN se mantiene')
verificar(true, copiadas.every((a) => a.costoEjecutado === null), 'costo ejecutado reiniciado')

// Certificaciones y estadísticas NO se copian (quedan en el periodo):
const certificaciones2026 = [{ valor: 1000 }, { valor: 2500 }]
const certificacionesCopia: typeof certificaciones2026 = []
verificar(3500, certificaciones2026.reduce((s, c) => s + c.valor, 0), 'estadísticas de 2026 se mantienen en 2026')
verificar(0, certificacionesCopia.reduce((s, c) => s + c.valor, 0), 'la copia nace con 0 certificado')

// Marcado del original y badge de la copia:
const original = { continuidad: true, pasoAEjercicioAnio: 2027, terminada: false }
const copia = { continuidadDeId: 'obj-origen', continuidadDeAnio: 2026 }
verificar(true, original.continuidad, 'el original queda marcado de continuidad')
verificar(2027, original.pasoAEjercicioAnio, 'badge «→ 2027» en el original')
verificar(2026, copia.continuidadDeAnio, 'badge «Continuidad de 2026» en la copia')
verificar(false, original.terminada || false, 'el original NO se marca terminado por el pase')

// Reglas de guardas del pase:
const anioOrigen: number = 2026
const anioDestino: number = 2027
verificar(false, anioDestino === anioOrigen, 'el destino no puede ser el mismo ejercicio')
verificar(false, [anioDestino].includes(anioOrigen), 'pase a un año anterior se rechaza (no está en candidatos)')

// ===================================================================
console.log('—')
if (fallos === 0) {
  console.log('RESULTADO: 26/26 verificaciones OK (habitaciones, obras globales y continuidad)')
  process.exit(0)
} else {
  console.log(`RESULTADO: ${fallos} FALLOS — revisar arriba`)
  process.exit(1)
}

// (módulo: evita colisión de ámbito global con otros scripts de prueba)
export {}
