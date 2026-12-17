/**
 * FD-3b · Comparativa del precio de MANO DE OBRA contra PreconsNav
 * ============================================================================
 * Regla del propietario (2026-12-17): al importar un presupuesto, la app
 * compara el precio de mano de obra de cada renglón importado contra el
 * componente de mano de obra oficial de la base PreconsNav:
 *
 *   · Si el precio importado NO debe exceder 5 veces el oficial. Si
 *     sobrepasa 5×, ADVERTIR indicando por cuánto está multiplicado.
 *   · Hasta 5× está correcto, pero IGUAL notificar (queda constancia).
 *
 * La comparativa usa el MISMO lote de precios oficiales de FD-3
 * (/obra/api/precons/precios), que ahora expone también el componente
 * «mo» del renglón oficial. Igual que la validación de precios, se
 * calcula siempre contra la base vigente: si PreconsNav publica
 * precios nuevos, la comparativa es la actual.
 *
 * Nota de dominio: el Excel de presupuesto trae el precio unitario
 * TOTAL del renglón (Costo Unit), sin desglose. La comparativa coteja
 * ese precio importado contra el componente MO oficial (mo), que es el
 * precio de la mano de obra del renglón en la base.
 * ============================================================================
 */
import { BASE_RUTAS } from '../rutas'
import type { PrecioOficial } from './precios-oficiales'

/** Multiplicador máximo admitido (inclusive) del precio oficial de MO. */
export const FACTOR_MAXIMO_MANO_OBRA = 5

/** Nivel de resultado de la comparativa por renglón. */
export type NivelComparativaMO = 'correcto' | 'alerta' | 'sin_match' | 'sin_dato_oficial'

/** Resultado de la comparativa para un renglón importado. */
export interface ResultadoComparativaMO {
  codigo: string
  descripcion: string
  /** Precio unitario importado del renglón (CUP) */
  precioImportado: number
  /** Componente de mano de obra oficial del PRECONS (CUP); null si no hay */
  moOficial: number | null
  versionBase: number | null
  /** multiplicador exacto precioImportado / moOficial (null si no calculable) */
  multiplicador: number | null
  /** multiplicador redondeado a 2 decimales, formato es-CU (coma decimal) */
  multiplicadorTxt: string | null
  nivel: NivelComparativaMO
  /** Texto listo para el panel/badge/notificación */
  mensaje: string
}

/** Resumen de la comparativa de todo el documento importado. */
export interface ResumenComparativaMO {
  versionBaseVigente: number | null
  total: number
  /** renglones con match y mo oficial disponible */
  conComparativa: number
  excedidas: number
  dentroDeRango: number
  sinCotejo: number
  /** true si hay al menos un renglón por encima de 5× */
  tieneExcedidas: boolean
  renglones: ResultadoComparativaMO[]
}

/** Un renglón importado, tal como sale del parser (o de una Partida). */
export interface RenglonImportadoMO {
  codigo: string
  descripcion: string
  precioUnitario: number
}

/**
 * Carga los precios oficiales (con el componente MO) de una lista de
 * códigos RC. Reutiliza el endpoint FD-3 del shell: devuelve null si el
 * flujo no está disponible (bandera apagada, base sin catálogo PRECONS
 * o shell sin sesión) — la vista muestra «sin comparativa».
 */
export async function cargarPreciosOficialesMO(
  codigos: string[],
): Promise<{ precios: Map<string, PrecioOficial>; versionBaseVigente: number | null } | null> {
  const limpios = [...new Set(codigos.map((c) => c.trim()).filter(Boolean))]
  if (limpios.length === 0) return { precios: new Map(), versionBaseVigente: null }
  try {
    const res = await fetch(
      `${BASE_RUTAS}/api/precons/precios?codigos=${encodeURIComponent(limpios.join(','))}`,
      { cache: 'no-store' },
    )
    if (!res.ok) return null
    const dato = (await res.json()) as {
      precios: PrecioOficial[]
      versionBaseVigente: number | null
    }
    return {
      precios: new Map(dato.precios.map((p) => [p.codigo, p])),
      versionBaseVigente: dato.versionBaseVigente,
    }
  } catch {
    return null
  }
}

/** Formatea el multiplicador a 2 decimales con coma decimal (es-CU). */
function multiplicadorATexto(m: number): string {
  return m.toFixed(2).replace('.', ',')
}

/**
 * Comparativa de un renglón importado contra el componente MO oficial.
 * Puramente sincrónica: el llamador trae el lote de precios (FD-3).
 */
export function compararRenglonMO(
  r: RenglonImportadoMO,
  precios: Map<string, PrecioOficial>,
): ResultadoComparativaMO {
  const oficial = precios.get(r.codigo.trim())
  const base = {
    codigo: r.codigo,
    descripcion: r.descripcion,
    precioImportado: r.precioUnitario,
    moOficial: null as number | null,
    versionBase: oficial?.versionBase ?? null,
    multiplicador: null as number | null,
    multiplicadorTxt: null as string | null,
  }

  // El código no está en la base PreconsNav
  if (!oficial) {
    return {
      ...base,
      nivel: 'sin_match',
      mensaje: `El código ${r.codigo} no existe en la base PreconsNav: no se pudo comparar la mano de obra.`,
    }
  }
  // El renglón oficial no desglosa el componente de mano de obra
  if (oficial.mo == null) {
    return {
      ...base,
      nivel: 'sin_dato_oficial',
      mensaje: `El renglón ${r.codigo} existe en PreconsNav pero no desglosa mano de obra: sin comparativa.`,
    }
  }
  if (oficial.mo <= 0) {
    return {
      ...base,
      nivel: 'sin_dato_oficial',
      mensaje: `El renglón ${r.codigo} tiene mano de obra oficial en cero: sin comparativa.`,
    }
  }

  const multiplicador = r.precioUnitario / oficial.mo
  const multiplicadorTxt = multiplicadorATexto(multiplicador)
  const comun = {
    ...base,
    moOficial: oficial.mo,
    multiplicador,
    multiplicadorTxt,
  }

  if (multiplicador > FACTOR_MAXIMO_MANO_OBRA) {
    return {
      ...comun,
      nivel: 'alerta',
      mensaje:
        `El precio de mano de obra (${r.precioUnitario.toFixed(2)} CUP) EXCEDE 5 veces el oficial de PreconsNav ` +
        `(${oficial.mo.toFixed(2)} CUP): va multiplicado por ${multiplicadorTxt}.`,
    }
  }
  return {
    ...comun,
    nivel: 'correcto',
    mensaje:
      `Mano de obra correcta: ${r.precioUnitario.toFixed(2)} CUP equivale a ${multiplicadorTxt} veces ` +
      `la mano de obra oficial de PreconsNav (${oficial.mo.toFixed(2)} CUP).`,
  }
}

/**
 * Comparativa completa de un documento importado (o de una lista de
 * partidas) contra el componente MO oficial de PreconsNav.
 */
export function compararManoObra(
  renglones: RenglonImportadoMO[],
  precios: Map<string, PrecioOficial>,
  versionBaseVigente: number | null,
): ResumenComparativaMO {
  const resultados = renglones.map((r) => compararRenglonMO(r, precios))
  const excedidas = resultados.filter((x) => x.nivel === 'alerta').length
  const dentroDeRango = resultados.filter((x) => x.nivel === 'correcto').length
  const sinCotejo = resultados.filter(
    (x) => x.nivel === 'sin_match' || x.nivel === 'sin_dato_oficial',
  ).length
  return {
    versionBaseVigente,
    total: resultados.length,
    conComparativa: dentroDeRango + excedidas,
    excedidas,
    dentroDeRango,
    sinCotejo,
    tieneExcedidas: excedidas > 0,
    renglones: resultados,
  }
}

/**
 * Notificación de la comparativa para el resumen post-importación:
 * SIEMPRE informa (regla del propietario) — advertencia fuerte cuando
 * hay renglones excedidos y confirmación cuando todo está en rango.
 */
export function mensajeResumenMO(res: ResumenComparativaMO): string {
  const version = res.versionBaseVigente ? ` (base PreconsNav v${res.versionBaseVigente})` : ''
  if (res.total === 0) return ''
  if (res.tieneExcedidas) {
    const peores = res.renglones
      .filter((x) => x.nivel === 'alerta')
      .sort((a, b) => (b.multiplicador ?? 0) - (a.multiplicador ?? 0))
      .slice(0, 3)
    const detallePeores = peores
      .map((p) => `${p.codigo} ×${p.multiplicadorTxt}`)
      .join(', ')
    return (
      `⚠ ADVERTENCIA de mano de obra: ${res.excedidas} de ${res.total} renglones exceden 5 veces ` +
      `el precio oficial de PreconsNav${version}. Peores casos: ${detallePeores}.`
    )
  }
  if (res.conComparativa > 0) {
    return (
      `✓ Mano de obra verificada contra PreconsNav${version}: ${res.dentroDeRango} renglones dentro ` +
      `del límite de 5 veces el precio oficial` +
      (res.sinCotejo > 0 ? ` y ${res.sinCotejo} sin cotejo posible.` : '.')
    )
  }
  return `Sin comparativa de mano de obra posible: ningún renglón está en la base PreconsNav${version}.`
}
