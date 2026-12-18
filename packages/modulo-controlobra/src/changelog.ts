/**
 * ============================================================================
 * CHANGELOG DE LA APLICACIÓN — fuente de verdad de versiones y novedades
 * ============================================================================
 * Al publicar cada versión nueva (ver regla en AGENTS.md §6.9):
 *   1. Bump de APP_VERSION (semántico: MAJOR.MINOR.PATCH).
 *   2. Añadir la entrada al inicio de CHANGELOG con "novedades" de 1-3 líneas
 *      por ítem y "detalles" opcionales. La primera entrada visible al usuario
 *      lleva "titulo" personalizado.
 *   3. Commit/push/deploy. Al abrir la app, los usuarios verán el diálogo
 *      "Novedades de la versión X" automáticamente (una sola vez por versión,
 *      persistido en localStorage).
 * ============================================================================
 */

export const APP_VERSION = '1.7.0'

export interface EntradaChangelog {
  version: string
  fecha: string // ISO corto, p.ej. '2026-12-04'
  titulo: string
  /** Mensajes cortos y amigables (máx ~80 caracteres cada uno) */
  novedades: string[]
  /** Detalle opcional por novedad (párrafo explicativo) */
  detalles?: string[]
}

/**
 * Historial de versiones, la más reciente PRIMERO.
 * Las versiones antiguas mantienen el mismo formato: el diálogo puede
 * mostrar "todo lo nuevo desde tu última versión vista".
 */
export const CHANGELOG: EntradaChangelog[] = [
{
    version: '1.7.0',
    fecha: '2026-12-18',
    titulo: 'Botón «Panel» para volver a la suite',
    novedades: [
      'Nueva insignia «Panel» en la barra superior cuando la app vive dentro de ConstrucHub Suite: regresa al panel principal de la suite en un clic, con la sesión de plataforma intacta.',
      'El botón solo aparece montado en el shell: el despliegue propio de Control de Obra no tiene panel de ninguna suite y queda exactamente igual que antes.',
      'No sale en el reporte imprimible de la obra (marcado .no-print, igual que el resto de la toolbar).',
    ],
    detalles: [
      'La marca usa el mismo cristal del resto de la barra y se ubica junto al chip de la versión; en pantallas pequeñas solo enseña el icono.',
    ],
  },
{
    version: '1.6.0',
    fecha: '2026-12-17',
    titulo: 'Revisión completa de lo certificado: actividades sin contrato a la vista',
    novedades: [
      'La pestaña Certificaciones gana el desglose completo de cada certificación: contratadas, excedidas, sin contrato y suministros, con cantidades, precios e importes.',
      'Nuevo consolidado de actividades certificadas SIN contrato de toda la obra: qué código, cuánto y en qué certificaciones apareció, ordenado por mayor riesgo.',
      'Al importar una certificación, las actividades no presupuestadas se muestran en tabla completa con su valor total, y quedan avisadas en el resumen final.',
      'El Excel de la obra incluye la hoja «No contratadas» con el consolidado (solo si la obra tiene el problema).',
    ],
    detalles: [
      'Los datos ya se guardaban desde siempre (líneas con partidaId=null); lo que faltaba era la vista. El desglose agrupa por código de actividad — la misma unidad de control del motor — para que los conteos coincidan con el análisis de excesos y el exceso nunca se cuente doble.',
      'El MiniStat «No presupuestadas» muestra ahora también el valor en CUP, y el desglose señala si el exceso empezó en certificaciones anteriores (toda la línea actual es exceso).',
    ],
  },
{
    version: '1.5.0',
    fecha: '2026-12-17',
    titulo: 'Comparativa de mano de obra contra PreconsNav',
    novedades: [
      'Al importar un presupuesto, la app compara el precio de mano de obra de cada renglón contra la base oficial PreconsNav.',
      'Si el precio excede 5 veces el oficial, verás la advertencia con el multiplicador exacto (ej. «×8,15 — excede 5×»).',
      'Hasta 5 veces se marca como correcto y la app te notifica igual: queda constancia de la verificación.',
      'Nueva comparativa en la pestaña Partidas con el botón «Comparar mano de obra».',
    ],
    detalles: [
      'La comparativa usa el componente de mano de obra (mo) del renglón oficial vigente de la base PreconsNav que sirve el shell; se recalcula siempre contra la base vigente, igual que la validación de precios FD-3.',
      'Los renglones cuyo código no está en la base (o el oficial no desglosa mano de obra) quedan marcados «sin cotejo posible» en el resumen.',
    ],
  },
  {
    version: '1.4.1',
    fecha: '2026-12-10',
    titulo: 'Seguridad de la sincronización',
    novedades: [
      'La sincronización con el servidor viaja ahora protegida con una credencial de servicio exclusiva de la app.',
    ],
    detalles: [
      'Medida F-0.1 del plan de fusión (construchub-suite): los endpoints /api/sync/* exigen la cabecera x-sync-secret y quedan inhabilitados (503) hasta que SYNC_SERVICE_SECRET esté configurada en Vercel. La mitigación definitiva es la sesión de plataforma (F-D.1).',
    ],
  },
  {
    version: '1.4.0',
    fecha: '2026-12-08',
    titulo: 'Exportación de la hoja de resumen, alertas al límite y gráficos',
    novedades: [
      'Exporta la hoja de resumen de la obra en Excel (5 hojas: resumen, saldos, alertas, certificaciones y normativa) desde el botón «Exportar Excel».',
      'Nueva «Hoja de resumen» imprimible en papel o PDF: pulsa «Imprimir / PDF» y elige «Guardar como PDF».',
      'Alerta temprana: la app marca en ámbar las actividades al límite del techo (≥90% ejecutado sin exceder) en el resumen, las partidas y las estadísticas.',
      'Estadísticas con gráfico nuevo: barras por certificación y línea de certificado acumulado, además de tabla con las actividades al límite.',
      'Las tablas de partidas ganan el filtro «Solo al límite» y el estado «Al límite» alineado al umbral del 90%.',
    ],
    detalles: [
      'El Excel exporta cifras y cantidades con formato (moneda #.##0,00, cantidades y porcentajes) y autofiltro en la hoja de saldos; el nombre del archivo es «Hoja de resumen - Obra - fecha.xlsx».',
      'La vista imprimible usa tema papel y al imprimir se ocultan los botones: solo queda el informe (datos, presupuesto, control de techos, saldos, certificaciones y normativa con sus totales).',
      'El umbral «al límite» es 90% de ejecución con volumen certificado > 0; las excedidas siguen reportándose aparte en rojo.',
    ],
  },
  {
    version: '1.3.0',
    fecha: '2026-12-08',
    titulo: 'Configuración con catálogos, control retroactivo y estadísticas',
    novedades: [
      'Nuevo módulo de Configuración: gestiona constructores, objetos de obra, ubicaciones e inversionistas y se despliegan como listas al registrar o editar una obra.',
      'La app aprende sola: cualquier valor nuevo que escribas en un formulario entra al catálogo para la próxima obra.',
      'Las certificaciones presentadas antes de un suplemento ahora se verifican y descuentan contra ese suplemento, aunque haya llegado después.',
      'Los suministros muestran su código PRECONS de 10 dígitos y se despliegan anidados bajo su renglón, bien diferenciados de los códigos de actividades.',
      'Nueva pestaña Estadísticas: evolución de certificaciones, ejecución por etapa, mayores saldos y concentración del presupuesto.',
      'El importador detecta el tipo de documento automáticamente y avisa si el constructor del archivo no coincide con el de la obra.',
    ],
    detalles: [
      'El techo de cada código RC es la suma de contrato + TODOS los suplementos vivos sin importar el orden de llegada: al importar o eliminar un suplemento (o la tabla normativa), las certificaciones existentes se reverifican contra el presupuesto vigente y su análisis se re-congela.',
      'Excel lee los códigos de suministro como números y pierde los ceros a la izquierda: se normalizan a 10 dígitos; los nombres de material (con letras) se conservan tal cual.',
      'Las tablas de partidas y normativa ganan totales, porcentajes y desglose renglones/suministros; los catálogos se sincronizan entre dispositivos.',
    ],
  },
  {
    version: '1.2.1',
    fecha: '2026-12-04',
    titulo: 'Reparación de la sincronización al eliminar obras',
    novedades: [
      'Al eliminar una obra, la cola de sincronización ya no se queda trabada con operaciones pendientes para siempre.',
      'Las operaciones dañadas se limpian solas: la app reintenta un máximo de 5 veces y depura las que ya no tienen remedio.',
      'Ahora al eliminar una obra, la sincronización sale inmediatamente, sin esperar al ciclo de 60 segundos.',
      'Las líneas de certificación por fin sincronizan entre dispositivos (tenían un error que las impedía).',
    ],
    detalles: [
      'El borrado de una obra ahora llega al servidor ordenado: primero los hijos y luego la obra, evitando el error de integridad que dejaba 90+ operaciones reintentando sin fin.',
      'Si una operación pierde su obra de origen (porque fue eliminada), el servidor la descarta limpiamente en lugar de fallar en cada intento.',
      'El contador de pendientes del indicador de sincronización solo cuenta operaciones que de verdad se pueden reenviar.',
    ],
  },
  {
    version: '1.2.0',
    fecha: '2026-12-04',
    titulo: 'Control de saldos con suministros, tabla normativa y edición',
    novedades: [
      'Los saldos ahora cuadran con tus certificaciones: el valor incluye renglones y suministros (materiales).',
      'Nueva tabla normativa: importa la hoja resumen del constructor (conceptos 1-23) y controla el tope del Precio del Servicio.',
      'Botones de editar y eliminar en obras, suplementos y certificaciones.',
      'Cada certificación muestra el desglose: valor total, renglones y suministros.',
    ],
    detalles: [
      'Antes el certificado acumulado solo sumaba los renglones constructivos; ahora suma también los suministros, igual que el presupuesto, y el saldo por certificar es el real.',
      'Al importar una certificación, la app compara el acumulado contra el concepto 17 «Precio del Servicio de Construcción» de la tabla resumen y alerta si está pasado.',
      'Eliminar un suplemento devuelve sus volúmenes al presupuesto; eliminar una certificación devuelve los saldos. La obra completa se elimina escribiendo ELIMINAR de confirmación.',
    ],
  },
  {
    version: '1.1.0',
    fecha: '2026-12-03',
    titulo: 'Saldos con suministros, tabla normativa y edición de datos',
    novedades: [
      'Soporte del dialecto de certificaciones PRECONS III y primera certificación real descontada.',
      'Tabla de partidas con estado por actividad (saldo, al tope, excedida).',
      'Sincronización offline-first con Neon: varios dispositivos comparten la misma data.',
    ],
  },
  {
    version: '1.0.0',
    fecha: '2026-12-02',
    titulo: 'Primera versión de Control de Obra',
    novedades: [
      'Registro de obras e importación de presupuestos PRECONS III (contrato y suplementos).',
      'Descuento automático de certificaciones y detección de excesos por actividad.',
      'Funciona offline (PWA) e instalable en Windows, Android e iOS.',
    ],
  },
]

/* ------------------------------------------------------------------ */
/* Helpers de comparación de versiones (puros, testeables)             */
/* ------------------------------------------------------------------ */

/** Parsea "1.2.0" → [1, 2, 0] (sufijos -beta ignorados numéricamente) */
export function parseVersion(v: string): number[] {
  const m = v.trim().replace(/-.*$/, '').split('.')
  return [0, 1, 2].map((i) => parseInt(m[i] || '0', 10) || 0)
}

/** true si a > b (comparación semántica por partes) */
export function esVersionMayor(a: string, b: string): boolean {
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i]
  }
  return false
}

/** Todas las entradas posteriores a `desde` (inclusive la actual si es nueva) */
export function novedadesDesde(desde: string | null): EntradaChangelog[] {
  if (!desde) return CHANGELOG.slice(0, 1) // primera vez: solo la más reciente
  return CHANGELOG.filter((e) => esVersionMayor(e.version, desde))
}

/* ------------------------------------------------------------------ */
/* Persistencia local (qué versión ya vio el usuario)                  */
/* ------------------------------------------------------------------ */

const LS_KEY = 'control-obra:version-vista'

export function versionVista(): string | null {
  try {
    return localStorage.getItem(LS_KEY)
  } catch {
    return null
  }
}

export function marcarVersionVista(v: string = APP_VERSION): void {
  try {
    localStorage.setItem(LS_KEY, v)
  } catch {
    /* modo privado / storage lleno: el diálogo simplemente volverá a salir */
  }
}

/** true si hay novedades que el usuario aún no ha visto */
export function hayNovedades(): boolean {
  const vista = versionVista()
  if (!vista) return true
  return esVersionMayor(APP_VERSION, vista)
}
