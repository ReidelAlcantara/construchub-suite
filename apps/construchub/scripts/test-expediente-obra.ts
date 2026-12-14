// ===================================================================
// TEST DEL DOMINIO: expediente-obra.ts (v1.35.0)
// ===================================================================
// Pruebas unitarias del motor del expediente de obra: conformación
// por fases (checklist y porcentaje), reglas de la licitación de
// constructores (una oferta aceptada, mínimo 3), evaluación de
// dictámenes técnicos (negativos → aprobatorio), folios consecutivos
// del libro de obra y catálogo de tipos de documento.
// Ejecutar: npx tsx scripts/test-expediente-obra.ts
// (no requiere BD — dominio puro).
// ===================================================================

import {
  calcularConformacionExpediente,
  validarCambioEstadoOferta,
  evaluarOfertas,
  evaluarDictamenes,
  calcularFolioSiguiente,
  compararOfertas,
  tabularComparacionOfertas,
  CATALOGO_TIPOS_DOCUMENTO,
  FASES_EXPEDIENTE,
  MARCO_LEGAL_LIBRO_OBRA,
  etiquetaTipoDocumento,
  faseDeTipoDocumento,
  etiquetaEstadoOferta,
  etiquetaRolRepresentante,
  etiquetaResultado,
  MIN_CONSTRUCTORES_OFERTA,
  type EntradaConformacion,
  type OfertaComparable,
  type OfertaTabulable,
} from '@suite/modulo-construchub/domain/expediente-obra'
import type { EstadoOferta, ResultadoDocumento, TipoDocumentoExpediente } from '@suite/modulo-construchub/domain/types'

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
  ok(a === b, `${mensaje} (esperado ${JSON.stringify(b)}, obtenido ${JSON.stringify(a)})`)
}

const entradaVacia: EntradaConformacion = {
  ofertas: [],
  comunicaciones: { aceptacion: false, negaciones: 0 },
  contratoFirmado: false,
  dictamenes: [],
  representantes: { inversionista: false, constructor: false },
  actaInicioRegistrada: false,
  anotacionesLibroObra: 0,
  certificaciones: 0,
  actasRevisionCertificacion: 0,
  actasTrabajosOcultos: 0,
  actasParalizacion: 0,
  actaTerminacionObra: false,
  actaEntregaExplotador: false,
}

console.log('=== TESTS: Expediente de Obra (v1.35.0) ===\n')

// -------------------------------------------------------------------
console.log('--- Catálogo y fases ---')

ok(FASES_EXPEDIENTE.length === 5, 'hay 5 fases del proceso inversionista')
igual(FASES_EXPEDIENTE[0].clave, 'SELECCION_CONTRATISTA', 'Fase 1 = selección del contratista')
igual(FASES_EXPEDIENTE[4].clave, 'TERMINACION_ENTREGA', 'Fase 5 = terminación y entrega')
ok(
  FASES_EXPEDIENTE.every((f) => f.numero === FASES_EXPEDIENTE.indexOf(f) + 1),
  'las fases están numeradas 1..5 consecutivamente',
)
ok(
  FASES_EXPEDIENTE.every((f) => f.legalRef.length > 0),
  'cada fase declara su marco normativo cubano',
)

const tiposCatalogo = Object.keys(CATALOGO_TIPOS_DOCUMENTO) as TipoDocumentoExpediente[]
ok(tiposCatalogo.length === 23, `el catálogo cubre los 23 tipos (hay ${tiposCatalogo.length})`)
ok(
  tiposCatalogo.every((t) => CATALOGO_TIPOS_DOCUMENTO[t].etiqueta.length > 0),
  'todo tipo tiene etiqueta legible',
)

// Tipos de la conformación presentes
for (const tipo of [
  'COMUNICACION_ACEPTACION_OFERTA',
  'COMUNICACION_NEGACION_OFERTA',
  'DICTAMEN_TECNICO',
  'ACTA_TRABAJOS_OCULTOS',
  'ACTA_PARALIZACION',
  'ACTA_REVISION_CERTIFICACION',
  'ACTA_TERMINACION_OBRA',
  'ACTA_ENTREGA_EXPLOTADOR',
] as TipoDocumentoExpediente[]) {
  ok(!!CATALOGO_TIPOS_DOCUMENTO[tipo], `el tipo ${tipo} existe en el catálogo`)
}

ok(CATALOGO_TIPOS_DOCUMENTO['DICTAMEN_TECNICO'].evaluativo, 'el dictamen técnico es evaluativo')
ok(
  CATALOGO_TIPOS_DOCUMENTO['ACTA_REVISION_CERTIFICACION'].evaluativo,
  'el acta de revisión de certificación es evaluativa',
)
ok(
  !CATALOGO_TIPOS_DOCUMENTO['PLANO'].evaluativo,
  'el plano no es evaluativo',
)
igual(
  faseDeTipoDocumento('DICTAMEN_TECNICO'),
  'CONTRATACION',
  'el dictamen técnico pertenece a la fase Contratación',
)
igual(
  faseDeTipoDocumento('ACTA_ENTREGA_EXPLOTADOR'),
  'TERMINACION_ENTREGA',
  'el acta de entrega pertenece a la fase Terminación',
)
igual(
  faseDeTipoDocumento('TIPO_DESCONOCIDO' as TipoDocumentoExpediente),
  'EJECUCION',
  'un tipo desconocido cae en la fase Ejecución (fallback)',
)

// -------------------------------------------------------------------
console.log('\n--- Etiquetas ---')

igual(etiquetaTipoDocumento('ACTA_TRABAJOS_OCULTOS'), 'Acta de trabajos ocultos', 'etiqueta de acta de trabajos ocultos')
igual(etiquetaResultado('APROBATORIO'), 'Aprobatorio', 'etiqueta de resultado aprobatorio')
igual(etiquetaResultado('NEGATIVO'), 'Negativo', 'etiqueta de resultado negativo')
igual(etiquetaResultado(null), 'N/A', 'etiqueta de resultado nulo')
igual(etiquetaEstadoOferta('ACEPTADA'), 'Aceptada', 'etiqueta de oferta aceptada')
igual(etiquetaEstadoOferta('NEGATIVA'), 'Negativa', 'etiqueta de oferta negativa')
igual(etiquetaEstadoOferta('EN_EVALUACION'), 'En evaluación', 'etiqueta de oferta en evaluación')
igual(etiquetaRolRepresentante('INVERSIONISTA'), 'Inversionista', 'etiqueta de rol inversionista')
igual(etiquetaRolRepresentante('CONSTRUCTOR'), 'Constructor', 'etiqueta de rol constructor')

// -------------------------------------------------------------------
console.log('\n--- Reglas de la licitación (solicitudes de oferta) ---')

igual(MIN_CONSTRUCTORES_OFERTA, 3, 'el mínimo de constructores es 3')

const vacia = evaluarOfertas([])
igual(vacia.estado, 'PENDIENTE', 'sin ofertas → PENDIENTE')
igual(vacia.cantidad, 0, 'sin ofertas → cantidad 0')

const una = evaluarOfertas([{ id: 'a', estado: 'EN_EVALUACION' }])
igual(una.estado, 'PARCIAL', 'una oferta en evaluación → PARCIAL')

const completa = evaluarOfertas([
  { id: 'a', estado: 'ACEPTADA' },
  { id: 'b', estado: 'NEGATIVA' },
  { id: 'c', estado: 'NEGATIVA' },
])
igual(completa.estado, 'COMPLETO', '3 ofertas (1 aceptada + 2 negativas) → COMPLETO')
igual(completa.aceptadas, 1, 'cuenta 1 aceptada')
igual(completa.negativas, 2, 'cuenta 2 negativas')

const sinAceptada = evaluarOfertas([
  { id: 'a', estado: 'NEGATIVA' },
  { id: 'b', estado: 'NEGATIVA' },
  { id: 'c', estado: 'NEGATIVA' },
])
igual(sinAceptada.estado, 'PARCIAL', '3 negativas sin aceptada → PARCIAL')
ok(sinAceptada.detalle.includes('sin oferta aceptada'), 'el detalle advierte la falta de aceptada')

const dosSolo = evaluarOfertas([
  { id: 'a', estado: 'ACEPTADA' },
  { id: 'b', estado: 'NEGATIVA' },
])
igual(dosSolo.estado, 'PARCIAL', 'solo 2 constructores → PARCIAL (no llega al mínimo)')

// Regla: solo UNA aceptada
ok(
  validarCambioEstadoOferta(
    [
      { id: 'a', estado: 'ACEPTADA' },
      { id: 'b', estado: 'NEGATIVA' },
    ],
    'b',
    'ACEPTADA',
  ).ok === false,
  'no se puede aceptar una segunda oferta si ya hay una aceptada',
)
ok(
  validarCambioEstadoOferta(
    [
      { id: 'a', estado: 'ACEPTADA' },
      { id: 'b', estado: 'NEGATIVA' },
    ],
    'a',
    'NEGATIVA',
  ).ok === true,
  'se puede retirar la aceptación (marcar la aceptada como negativa)',
)
ok(
  validarCambioEstadoOferta([{ id: 'a', estado: 'EN_EVALUACION' }], 'a', 'ACEPTADA').ok === true,
  'se puede aceptar cuando no hay otra aceptada',
)

// -------------------------------------------------------------------
console.log('\n--- Dictámenes técnicos ---')

const sinDictamenes = evaluarDictamenes([])
igual(sinDictamenes.estado, 'PENDIENTE', 'sin dictámenes → PENDIENTE')

const soloNegativos = evaluarDictamenes([
  { resultado: 'NEGATIVO' },
  { resultado: 'NEGATIVO' },
])
igual(soloNegativos.estado, 'PARCIAL', 'solo negativos → PARCIAL')
ok(
  soloNegativos.detalle.includes('sin solventar'),
  'el detalle advierte problemas sin solventar',
)

const conAprobatorio = evaluarDictamenes([
  { resultado: 'NEGATIVO' },
  { resultado: 'NEGATIVO' },
  { resultado: 'APROBATORIO' },
])
igual(conAprobatorio.estado, 'COMPLETO', 'negativos + aprobatorio → COMPLETO')
igual(conAprobatorio.negativos, 2, 'cuenta los negativos del ciclo')
igual(conAprobatorio.aprobatorios, 1, 'cuenta el aprobatorio')

// -------------------------------------------------------------------
console.log('\n--- Libro de obra (folios) ---')

ok(MARCO_LEGAL_LIBRO_OBRA.resolucion.includes('742'), 'el marco legal cita la Resolución 742')
ok(MARCO_LEGAL_LIBRO_OBRA.gaceta.includes('GOC-2000-850'), 'el marco legal cita la Gaceta')
igual(calcularFolioSiguiente([]), 1, 'primera anotación → folio 1')
igual(calcularFolioSiguiente([1, 2, 3]), 4, 'folios 1..3 → siguiente 4')
igual(calcularFolioSiguiente([1, 2, 7]), 8, 'con hueco, siguiente = máx + 1 (8)')

// -------------------------------------------------------------------
console.log('\n--- Conformación del expediente ---')

const confVacia = calcularConformacionExpediente(entradaVacia)
igual(confVacia.porcentaje, 0, 'expediente vacío → 0% de conformación')
igual(confVacia.obligatoriosTotal, 10, 'hay 10 requisitos obligatorios')
igual(confVacia.fases.length, 5, 'la conformación evalúa las 5 fases')
ok(
  confVacia.fases.every((f) => f.estado === 'PENDIENTE'),
  'todas las fases pendientes en el expediente vacío',
)
ok(
  confVacia.pendientes.length === confVacia.obligatoriosTotal,
  'todos los obligatorios están pendientes en el vacío',
)

// Fase 1 completa: 3 ofertas (1 aceptada) + comunicaciones
// (v1.36.0: la solicitud de servicio ya no es un requisito aparte)
const fase1 = calcularConformacionExpediente({
  ...entradaVacia,
  ofertas: [
    { id: 'a', estado: 'ACEPTADA' },
    { id: 'b', estado: 'NEGATIVA' },
    { id: 'c', estado: 'NEGATIVA' },
  ],
  comunicaciones: { aceptacion: true, negaciones: 2 },
})
const f1 = fase1.fases.find((f) => f.clave === 'SELECCION_CONTRATISTA')
igual(f1?.estado, 'COMPLETO', 'Fase 1 completa con licitación + comunicaciones')
igual(f1?.pendientesObligatorios, 0, 'Fase 1 sin pendientes obligatorios')
igual(fase1.porcentaje, 20, '2 de 10 obligatorios → 20%')

// Fase 2: contrato + dictamen aprobatorio (tras 2 negativos)
const fase2 = calcularConformacionExpediente({
  ...entradaVacia,
  contratoFirmado: true,
  dictamenes: [
    { resultado: 'NEGATIVO' as ResultadoDocumento },
    { resultado: 'NEGATIVO' as ResultadoDocumento },
    { resultado: 'APROBATORIO' as ResultadoDocumento },
  ],
})
const f2 = fase2.fases.find((f) => f.clave === 'CONTRATACION')
igual(f2?.estado, 'COMPLETO', 'Fase 2 completa con contrato + dictamen aprobatorio')
const reqDict = f2?.requisitos.find((r) => r.clave === 'DICTAMENES_TECNICOS')
igual(reqDict?.estado, 'COMPLETO', 'requisito de dictámenes COMPLETO con el aprobatorio')

// Fase 2 solo con negativos → parcial con detalle del problema
const fase2n = calcularConformacionExpediente({
  ...entradaVacia,
  contratoFirmado: true,
  dictamenes: [{ resultado: 'NEGATIVO' as ResultadoDocumento }],
})
const reqDictN = fase2n.fases
  .find((f) => f.clave === 'CONTRATACION')
  ?.requisitos.find((r) => r.clave === 'DICTAMENES_TECNICOS')
igual(reqDictN?.estado, 'PARCIAL', 'dictámenes solo negativos → requisito PARCIAL')

// Fase 3: un solo representante → parcial
const fase3 = calcularConformacionExpediente({
  ...entradaVacia,
  representantes: { inversionista: true, constructor: false },
})
const reqReps = fase3.fases
  .find((f) => f.clave === 'DESIGNACION_INICIO')
  ?.requisitos.find((r) => r.clave === 'REPRESENTANTES')
igual(reqReps?.estado, 'PARCIAL', 'un solo representante → requisito PARCIAL')
ok((reqReps?.detalle ?? '').includes('constructor'), 'el detalle marca el rol faltante')

// Fase 5 completa
const fase5 = calcularConformacionExpediente({
  ...entradaVacia,
  actaTerminacionObra: true,
  actaEntregaExplotador: true,
})
const f5 = fase5.fases.find((f) => f.clave === 'TERMINACION_ENTREGA')
igual(f5?.estado, 'COMPLETO', 'Fase 5 completa con ambas actas')

// Expediente 100%
const todo: EntradaConformacion = {
  ofertas: [
    { id: 'a', estado: 'ACEPTADA' },
    { id: 'b', estado: 'NEGATIVA' },
    { id: 'c', estado: 'NEGATIVA' },
  ],
  comunicaciones: { aceptacion: true, negaciones: 2 },
  contratoFirmado: true,
  dictamenes: [{ resultado: 'APROBATORIO' }],
  representantes: { inversionista: true, constructor: true },
  actaInicioRegistrada: true,
  anotacionesLibroObra: 5,
  certificaciones: 4,
  actasRevisionCertificacion: 2,
  actasTrabajosOcultos: 1,
  actasParalizacion: 1,
  actaTerminacionObra: true,
  actaEntregaExplotador: true,
}
const confTotal = calcularConformacionExpediente(todo)
igual(confTotal.porcentaje, 100, 'expediente completo → 100%')
igual(confTotal.pendientes.length, 0, 'sin pendientes obligatorios')
ok(
  confTotal.fases.every((f) => f.estado === 'COMPLETO'),
  'todas las fases COMPLETAS',
)

// Los complementarios no cuentan en el porcentaje
const sinComplementarios = calcularConformacionExpediente({
  ...todo,
  actasRevisionCertificacion: 0,
  actasTrabajosOcultos: 0,
  actasParalizacion: 0,
})
igual(
  sinComplementarios.porcentaje,
  100,
  'los requisitos no obligatorios no afectan el porcentaje',
)

// -------------------------------------------------------------------
console.log('\n--- v1.37.0: Comparación de ofertas (lado a lado) ---')

// Licitación clásica: 3 constructores con valores y plazos distintos
const licitacion: OfertaComparable[] = [
  { id: 'o1', estado: 'EN_EVALUACION', valorOfertado: 1_200_000, plazoOfertado: 240 },
  { id: 'o2', estado: 'EN_EVALUACION', valorOfertado: 1_000_000, plazoOfertado: 180 },
  { id: 'o3', estado: 'EN_EVALUACION', valorOfertado: 1_500_000, plazoOfertado: 300 },
]
const cmp = compararOfertas(licitacion)
igual(cmp.valorMinimo, 1_000_000, 'valor mínimo de la licitación')
igual(cmp.valorMaximo, 1_500_000, 'valor máximo de la licitación')
igual(cmp.ahorroPotencial, 500_000, 'ahorro potencial = más cara − más económica')
igual(cmp.ahorroPotencialPct, 33, 'ahorro potencial 33% sobre la más cara')
igual(cmp.plazoMinimo, 180, 'plazo mínimo de la licitación')
igual(cmp.plazoMaximo, 300, 'plazo máximo de la licitación')
igual(cmp.cantidadConValor, 3, 'tres ofertas compiten en precio')
igual(cmp.cantidadConPlazo, 3, 'tres ofertas compiten en plazo')

ok(cmp.porId['o2'].esMejorValor, 'o2 tiene el MEJOR PRECIO')
ok(cmp.porId['o2'].esMejorPlazo, 'o2 tiene el MENOR PLAZO')
ok(!cmp.porId['o1'].esMejorValor, 'o1 no es el mejor precio')
igual(cmp.porId['o1'].deltaValor, 200_000, 'o1 cuesta 200k más que la mejor')
igual(cmp.porId['o1'].deltaValorPct, 20, 'o1 está +20% sobre la mejor')
igual(cmp.porId['o1'].deltaPlazo, 60, 'o1 tarda 60 días más que el menor plazo')
igual(cmp.porId['o2'].deltaValor, null, 'la mejor oferta no lleva delta')
igual(cmp.porId['o3'].deltaPlazo, 120, 'o3 tarda 120 días más')

// Ofertas con campos faltantes: no participan en ese ranking
const parcial: OfertaComparable[] = [
  { id: 'p1', estado: 'EN_EVALUACION', valorOfertado: 800_000, plazoOfertado: null },
  { id: 'p2', estado: 'EN_EVALUACION', valorOfertado: null, plazoOfertado: 90 },
]
const cmpParcial = compararOfertas(parcial)
ok(cmpParcial.porId['p1'].esMejorValor, 'p1 mejor precio (única con valor)')
igual(cmpParcial.porId['p1'].deltaPlazo, null, 'p1 sin plazo → sin delta de plazo')
ok(cmpParcial.porId['p2'].esMejorPlazo, 'p2 menor plazo (única con plazo)')
igual(cmpParcial.porId['p2'].deltaValor, null, 'p2 sin valor → sin delta de precio')
igual(cmpParcial.cantidadConValor, 1, 'solo 1 oferta en ranking de precio')
igual(cmpParcial.cantidadConPlazo, 1, 'solo 1 oferta en ranking de plazo')

// Vacío y sin datos comparables
const cmpVacio = compararOfertas([])
igual(cmpVacio.valorMinimo, null, 'sin ofertas → valor mínimo null')
igual(cmpVacio.ahorroPotencial, null, 'sin ofertas → sin ahorro potencial')
const sinDatos = compararOfertas([
  { id: 's1', estado: 'EN_EVALUACION', valorOfertado: null, plazoOfertado: null },
])
igual(sinDatos.valorMinimo, null, 'oferta sin datos → sin valor mínimo')
ok(!sinDatos.porId['s1'].esMejorValor, 'oferta sin datos no es mejor precio')

// Empates: ambas comparten el mejor precio
const empate = compararOfertas([
  { id: 'e1', estado: 'EN_EVALUACION', valorOfertado: 500_000, plazoOfertado: 100 },
  { id: 'e2', estado: 'EN_EVALUACION', valorOfertado: 500_000, plazoOfertado: 120 },
])
ok(empate.porId['e1'].esMejorValor, 'empate: e1 mejor precio')
ok(empate.porId['e2'].esMejorValor, 'empate: e2 también mejor precio')
igual(empate.ahorroPotencial, 0, 'empate → ahorro potencial 0')

// -------------------------------------------------------------------
console.log('\n--- v1.38.0: tabulación de la comparación (exportar a Excel) ---')

// Licitación clásica de 3 constructores con la aceptada en 2º lugar
const licitacionTab: OfertaTabulable[] = [
  {
    id: 't1',
    estado: 'NEGATIVA',
    constructorNombre: 'Constructor Almeda',
    constructorNit: 'NIT-001',
    fechaSolicitud: '2026-01-10T00:00:00.000Z',
    fechaOferta: '2026-01-20T00:00:00.000Z',
    valorOfertado: 1_200_000,
    plazoOfertado: 180,
    observaciones: 'Incluye acero importado',
  },
  {
    id: 't2',
    estado: 'ACEPTADA',
    constructorNombre: 'Constructor Caribe',
    constructorNit: 'NIT-002',
    fechaSolicitud: '2026-01-10T00:00:00.000Z',
    fechaOferta: '2026-01-22T00:00:00.000Z',
    valorOfertado: 1_000_000,
    plazoOfertado: 120,
    observaciones: null,
  },
  {
    id: 't3',
    estado: 'EN_EVALUACION',
    constructorNombre: 'Constructor Oriente',
    constructorNit: null,
    valorOfertado: 1_500_000,
    plazoOfertado: 240,
  },
]
const tabla = tabularComparacionOfertas(licitacionTab)

igual(tabla.filas.length, 3, 'una fila por constructor invitado')
igual(tabla.filas[0].constructor, 'Constructor Almeda', 'conserva el orden de registro (fila 1)')
igual(tabla.filas[1].constructor, 'Constructor Caribe', 'conserva el orden de registro (fila 2)')
igual(tabla.filas[0].nit, 'NIT-001', 'el NIT viaja en la fila')
igual(tabla.filas[0].estado, 'Negativa', 'estado traducido a etiqueta legible')
igual(tabla.filas[1].estado, 'Aceptada', 'estado aceptada traducido')
igual(tabla.filas[1].valorOfertado, 1_000_000, 'valor ofertado en la fila')
igual(tabla.filas[0].deltaValor, 200_000, 'delta de precio frente al mejor')
igual(tabla.filas[0].deltaValorPct, 20, 'delta porcentual frente al mejor')
igual(tabla.filas[0].deltaPlazo, 60, 'delta de plazo frente al menor')
ok(tabla.filas[1].mejorPrecio, 'la aceptada marca mejor precio')
ok(tabla.filas[1].menorPlazo, 'la aceptada marca menor plazo')
ok(!tabla.filas[2].mejorPrecio, 'la tercera no es mejor precio')
igual(tabla.filas[0].observaciones, 'Incluye acero importado', 'observaciones en la fila')
igual(tabla.filas[1].fechaSolicitud, '2026-01-10T00:00:00.000Z', 'fecha de solicitud intacta (ISO)')
igual(tabla.filas[2].fechaSolicitud, null, 'campo ausente → null (no undefined)')
igual(tabla.filas[2].nit, null, 'NIT ausente → null')

// Resumen de la licitación
const resumenMap = new Map(tabla.resumen.map((r) => [r.etiqueta, r.valor]))
igual(resumenMap.get('Constructores invitados'), 3, 'resumen: 3 constructores')
igual(resumenMap.get('Ofertas aceptadas'), 1, 'resumen: 1 aceptada')
igual(resumenMap.get('Menor valor ofertado (CUP)'), 1_000_000, 'resumen: menor valor')
igual(resumenMap.get('Mayor valor ofertado (CUP)'), 1_500_000, 'resumen: mayor valor')
igual(resumenMap.get('Ahorro potencial (CUP)'), 500_000, 'resumen: ahorro potencial')
igual(resumenMap.get('Ahorro potencial (%)'), 33, 'resumen: ahorro en %')
igual(resumenMap.get('Menor plazo ofertado (días)'), 120, 'resumen: menor plazo')
igual(resumenMap.get('Mayor plazo ofertado (días)'), 240, 'resumen: mayor plazo')
igual(resumenMap.get('Ofertas que comparan en precio'), 3, 'resumen: 3 con valor')
igual(tabla.resumen.length, 10, 'resumen: 10 indicadores')

// Casos límite
const tablaVacia = tabularComparacionOfertas([])
igual(tablaVacia.filas.length, 0, 'sin ofertas → sin filas')
const resumenVacio = new Map(tablaVacia.resumen.map((r) => [r.etiqueta, r.valor]))
igual(resumenVacio.get('Menor valor ofertado (CUP)'), null, 'sin ofertas → sin menor valor')

const parcialTab = tabularComparacionOfertas([
  {
    id: 'x1',
    estado: 'EN_EVALUACION',
    constructorNombre: 'Sin Datos SA',
    valorOfertado: null,
    plazoOfertado: null,
  },
])
igual(parcialTab.filas[0].valorOfertado, null, 'oferta sin valor → fila con null')
igual(parcialTab.filas[0].mejorPrecio, false, 'oferta sin valor no marca mejor precio')
igual(parcialTab.filas[0].deltaValor, null, 'oferta sin valor → sin delta')

// -------------------------------------------------------------------
console.log('\n--- Estados de oferta y sesiones de tipos ---')

const estadosOferta: EstadoOferta[] = ['EN_EVALUACION', 'ACEPTADA', 'NEGATIVA']
ok(estadosOferta.length === 3, 'hay 3 estados de oferta definidos')
const resultados: ResultadoDocumento[] = ['N_A', 'APROBATORIO', 'NEGATIVO']
ok(resultados.length === 3, 'hay 3 resultados de documento definidos')

// -------------------------------------------------------------------
console.log('\n=== RESUMEN ===')
if (fallos === 0) {
  console.log('✓ TODOS LOS TESTS PASARON')
  process.exit(0)
} else {
  console.error(`✗ ${fallos} test(s) fallaron`)
  process.exit(1)
}
