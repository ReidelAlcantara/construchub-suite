/**
 * Reglas de los códigos PRECONS III — F-C.1.
 *
 * La codificación oficial es posicional y por prefijo:
 *   2 dígitos   → Sobre Grupo (01…)
 *   3 dígitos   → Grupo, hereda los 2 primeros (011…)
 *   4 dígitos   → Sub Grupo, hereda los 3 primeros (0111…)
 *   5-7 dígitos → Renglón, hereda los 4 primeros (011111, 426083…)
 *
 * Un código de N dígitos SIEMPRE pertenece al nivel N-2 con el resto del
 * código como prefijo del padre. Estas funciones capturan esa regla sin
 * tocar la base: sirven para validar entradas y para derivar rutas.
 */

/** Nivel jerárquico de un código, por su longitud. */
export type NivelCodigo = "sobreGrupo" | "grupo" | "subGrupo" | "renglon";

/** ¿De qué nivel es este código? null si no es un código posible. */
export function nivelDeCodigo(codigo: string): NivelCodigo | null {
  if (!/^\d+$/.test(codigo)) return null;
  switch (codigo.length) {
    case 2:
      return "sobreGrupo";
    case 3:
      return "grupo";
    case 4:
      return "subGrupo";
    case 5:
    case 6:
    case 7:
      return "renglon";
    default:
      return null;
  }
}

/** Código del padre directo, o null para los Sobre Grupos (nivel raíz). */
export function codigoPadre(codigo: string): string | null {
  const nivel = nivelDeCodigo(codigo);
  if (!nivel || nivel === "sobreGrupo") return null;
  const largo = nivel === "renglon" ? 4 : nivel === "subGrupo" ? 3 : 2;
  return codigo.slice(0, largo);
}

/** ¿El código hijo hereda correctamente el prefijo del padre? */
export function heredaPrefijo(codigoHijo: string, codigoDelPadre: string): boolean {
  return codigoHijo.startsWith(codigoDelPadre);
}

/** ¿Es un código sintácticamente posible (solo dígitos, longitud 2-7)? */
export function esCodigoPosible(codigo: string): boolean {
  return nivelDeCodigo(codigo) !== null;
}

/** Cadena completa de ancestros, de raíz a inmediato: 011111 → [01, 011, 0111]. */
export function cadenaDeCodigos(codigo: string): string[] {
  const cadena: string[] = [];
  let actual = codigoPadre(codigo);
  while (actual) {
    cadena.unshift(actual);
    actual = codigoPadre(actual);
  }
  return cadena;
}
