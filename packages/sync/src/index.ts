/**
 * @suite/sync — F-C.2 del plan de fusión.
 *
 * Motor de sincronización unificado con dos modos, ambos ya probados en
 * producción y aquí generalizados, agnósticos del almacenamiento y del
 * transporte (las apps inyectan puertos):
 *
 *   1. CATÁLOGO (diff-pull, patrón de PreconsNav): `verificarYAplicar`
 *      consulta los cambios versionados y los aplica en una transacción.
 *      Nunca lanza; cinco estados (sin-base, al-dia, actualizada,
 *      sin-conexion, invalida).
 *
 *   2. TRANSACCIONAL (cola LWW, patrón de Control de Obra): `pushCola`
 *      envía la cola de ops idempotentes (recuperación de trabadas, purga
 *      de muertas, lote acotado, orden por jerarquía FK) y `fusionarCambios`
 *      fusiona el pull por rev con tombstones.
 *
 * Además: estado observable (`crearEstadoSync`) y disparadores
 * automáticos (`iniciarAutoSync`) con guards de plataforma.
 *
 * Uso:
 *   import { pushCola, fusionarCambios } from "@suite/sync";
 *   const balance = await pushCola(miDexieAdapter, miFetchAdapter);
 */
export * from "./tipos";
export * from "./orden";
export * from "./catalogo";
export * from "./cola";
export * from "./fusion";
export * from "./estado";
export * from "./auto";
