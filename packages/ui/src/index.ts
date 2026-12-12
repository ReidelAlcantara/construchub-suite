/**
 * @suite/ui — F-C.3 del plan de fusión.
 *
 * Tokens de diseño glass/neón (claro/oscuro) y componentes base
 * compartidos. El lenguaje unificado de las tres apps:
 *
 *   · CSS: import "@suite/ui/estilos.css" (tokens + clases) o por
 *     archivo suelto. Las clases (.ui-tarjeta, .ui-boton, .ui-insignia,
 *     .ui-glass…) se pueden usar SIN React, como en las hojas actuales.
 *   · React: <Tarjeta>, <Boton>, <Insignia>, <Kbd> — envoltorios finos
 *     de esas clases (peer react ^19).
 *   · Re-marcar la suite: la app redefine --ui-marca / --ui-acento (y
 *     sus -texto / -suave) con su color de marca — control-obra su
 *     azul constructivo, preconsnav su verde — y TODO el sistema
 *     (glass, elevación con glow, insignias) sigue el nuevo tono.
 *
 * El tema oscuro se activa con la clase .dark en <html> (misma
 * convención que las tres apps usan hoy).
 */
export { Tarjeta } from "./Tarjeta";
export type { TarjetaProps } from "./Tarjeta";
export { Boton } from "./Boton";
export type { BotonProps } from "./Boton";
export { Insignia, Kbd } from "./Insignia";
export type { InsigniaProps } from "./Insignia";
