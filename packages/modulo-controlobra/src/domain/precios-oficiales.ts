/**
 * FD-3 · Precios oficiales del PRECONS para la validación (F-E.2)
 *
 * «Validan los precios de presupuestos importados contra el renglón
 * oficial, marcando desviaciones como precio modificado»: el módulo
 * pide al shell el lote de precios oficiales vigentes de los códigos
 * importados (/obra/api/precons/precios — sesión del inversionista o
 * secreto de servicio) y compara contra el precio unitario importado.
 *
 * El marcado se calcula en vista (siempre contra la base vigente):
 * si el PRECONS publica precios nuevos, la validación es la actual.
 */
import { BASE_RUTAS } from '../rutas'

/** Un precio oficial puntual (el contrato de la ruta del shell). */
export interface PrecioOficial {
  codigo: string
  descripcion: string
  unidad: string | null
  precio: number
  /** Componente de mano de obra del renglón oficial (FD-3b: comparativa MO) */
  mo?: number | null
  versionBase: number
}

/** Resultado de una validación de precios. */
export interface ValidacionPrecios {
  versionBaseVigente: number | null
  /** codigo → precio oficial */
  precios: Map<string, PrecioOficial>
}

const TOLERANCIA = 0.01

/**
 * Carga el lote de precios oficiales de una lista de códigos RC.
 * Devuelve null si el flujo no está disponible (bandera apagada o base
 * sin catálogo PRECONS) — la vista muestra «sin validar».
 */
export async function cargarPreciosOficiales(
  codigos: string[],
): Promise<ValidacionPrecios | null> {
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
    const precios = new Map(dato.precios.map((p) => [p.codigo, p]))
    return { precios, versionBaseVigente: dato.versionBaseVigente }
  } catch {
    return null
  }
}

/** ¿El precio importado se desvía del oficial (precio modificado)? */
export function esPrecioModificado(
  codigo: string,
  precioImportado: number,
  precios: Map<string, PrecioOficial>,
): boolean {
  const oficial = precios.get(codigo)
  if (!oficial) return false
  return Math.abs(precioImportado - oficial.precio) > TOLERANCIA
}

/** Diferencia importado − oficial (para el detalle del marcado). */
export function desviacionPrecio(
  codigo: string,
  precioImportado: number,
  precios: Map<string, PrecioOficial>,
): number | null {
  const oficial = precios.get(codigo)
  if (!oficial) return null
  return Math.round((precioImportado - oficial.precio) * 10000) / 10000
}
