/**
 * @suite/precons-datos — F-C.1 del plan de fusión.
 *
 * Tipos y acceso de lectura a la jerarquía PRECONS III (2→3→4→5-7
 * dígitos, 16 847 renglones) con semántica de versionBase y tombstones.
 * Base de FD-3 (validación de precios importados), FD-4 (renglones
 * oficiales sin digitar) y FD-11 (escenarios de precios).
 *
 * Uso:
 *   import { cargarBase, buscarRenglones, difDesde } from "@suite/precons-datos";
 *   const base = cargarBase(baseEmpaquetada);   // valida e indexa
 *   buscarRenglones(base, "hormigon fundido"); // → renglones con ruta
 *   difDesde(baseServidor, 39);                // → el diff de /api/sync
 */
export * from "./tipos";
export * from "./codigos";
export * from "./base";
export * from "./consulta";
export * from "./version";
