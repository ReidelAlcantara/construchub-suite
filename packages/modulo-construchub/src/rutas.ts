// ===================================================================
// RUTAS DEL MÓDULO — base de montaje (patrón rutaInterna de F-D.3/F-D.4)
// ===================================================================
// ConstrucHub se sirve en su raíz (apps/construchub: base vacía, URLs
// históricas intactas) o montado bajo /gestion en el shell
// (apps/plataforma, F-D.5(c): NEXT_PUBLIC_GESTION_BASE='/gestion',
// horneada por next.config). TODO enlace interno, navegación y
// llamada a la API (/api/**) del módulo se prefija por aquí.
// ===================================================================

/** Base de montaje del módulo ('' en la app raíz; '/gestion' en el shell). */
export const BASE_RUTAS = process.env.NEXT_PUBLIC_GESTION_BASE ?? ''

/** Prefija una ruta interna con la base de montaje del módulo. */
export function rutaInterna(to: string): string {
  return `${BASE_RUTAS}${to}`
}
