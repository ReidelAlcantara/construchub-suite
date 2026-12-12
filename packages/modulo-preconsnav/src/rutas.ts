/**
 * Rutas internas del módulo PreconsNav (F-D.3).
 *
 * Los componentes vienen de la época en que la app era TODO el sitio
 * (rutas absolutas /buscar, /data/…). Como módulo montable, quien lo
 * hospeda decide el prefijo: apps/preconsnav lo sirve en la raíz (base
 * vacía, URLs históricas intactas) y apps/plataforma lo monta bajo
 * /precons (NEXT_PUBLIC_PRECONS_BASE=/precons en su build).
 */
export const BASE_RUTAS = process.env.NEXT_PUBLIC_PRECONS_BASE ?? ""

/** Prefija una ruta interna del módulo con su base de montaje. */
export function rutaInterna(ruta: string): string {
  return `${BASE_RUTAS}${ruta}`
}
