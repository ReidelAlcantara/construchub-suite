// ===================================================================
// RUTAS DEL MÓDULO — base de montaje (patrón rutaInterna de F-D.3)
// ===================================================================
// Control de Obra se sirve en su raíz (apps/control-obra: base vacía,
// URLs históricas intactas) o montado bajo /obra en el shell
// (apps/plataforma: NEXT_PUBLIC_OBRA_BASE='/obra', horneada por
// next.config). TODO enlace interno y la API de sync se prefijan por
// aquí — la navegación de las vistas ya pasaba por UN solo hook
// (useNavegacion de F-D.2), así que el prefijo entra sin tocarlas.
// ===================================================================

/** Base de montaje del módulo ('' en la app raíz; '/obra' en el shell). */
export const BASE_RUTAS = process.env.NEXT_PUBLIC_OBRA_BASE ?? ''

/** Prefija una ruta interna con la base de montaje del módulo. */
export function rutaInterna(to: string): string {
  return `${BASE_RUTAS}${to}`
}
