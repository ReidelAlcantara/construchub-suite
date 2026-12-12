/**
 * Insignia — chips de estado / etiquetas cortas — F-C.3.
 *
 * Envoltorio fino de .ui-insignia. El tono alerta usa texto neutro en
 * claro por contraste (ver regla 4 de tokens.css); en oscuro brilla.
 */
import type { HTMLAttributes } from "react";

export interface InsigniaProps extends HTMLAttributes<HTMLSpanElement> {
  tono?: "marca" | "exito" | "alerta" | "peligro" | "neutro";
}

export function Insignia({
  tono = "neutro",
  className = "",
  ...resto
}: InsigniaProps) {
  const clases = ["ui-insignia", `ui-insignia--${tono}`, className]
    .filter(Boolean)
    .join(" ");
  return <span className={clases} {...resto} />;
}

export type KbdProps = HTMLAttributes<HTMLElement>;

/** Kbd — la pieza de código/tecla dentro de texto. */
export function Kbd({ className = "", ...resto }: KbdProps) {
  return <kbd className={`ui-kbd ${className}`.trim()} {...resto} />;
}
