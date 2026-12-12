/**
 * Tarjeta — la superficie base — F-C.3.
 *
 * Envoltorio fino de las clases .ui-tarjeta de componentes.css: sin
 * lógica, solo elige la variante y mezcla la className que la app
 * traiga. Se puede usar igual sin React (las clases van solas).
 */
import type { HTMLAttributes } from "react";

export interface TarjetaProps extends HTMLAttributes<HTMLDivElement> {
  /** cristal (vidrio, default) · fuerte (overlays) · solida (formularios/tablas) */
  variante?: "cristal" | "fuerte" | "solida";
  /** lift al hover con borde encendido (tarjetas que se abren) */
  interactiva?: boolean;
  /** línea de luz superior del vidrio (el brillo) */
  brillo?: boolean;
}

export function Tarjeta({
  variante = "cristal",
  interactiva = false,
  brillo = false,
  className = "",
  ...resto
}: TarjetaProps) {
  const clases = [
    "ui-tarjeta",
    `ui-tarjeta--${variante}`,
    interactiva ? "ui-tarjeta--interactiva" : "",
    brillo ? "ui-brillo" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return <div className={clases} {...resto} />;
}
