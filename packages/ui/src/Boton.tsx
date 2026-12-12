/**
 * Boton — la acción — F-C.3.
 *
 * Envoltorio fino de .ui-boton. `type` es "button" POR DEFECTO (nunca
 * submit: los <form> deciden cuál botón envía — regla aprendida de los
 * botones de filtro dentro de formularios en las apps).
 */
import type { ButtonHTMLAttributes } from "react";

export interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primaria (gradiente neón) · superficie · fantasma · peligro */
  variante?: "primaria" | "superficie" | "fantasma" | "peligro";
  tamano?: "sm" | "md" | "lg";
}

export function Boton({
  variante = "primaria",
  tamano = "md",
  type = "button",
  className = "",
  ...resto
}: BotonProps) {
  const clases = [
    "ui-boton",
    `ui-boton--${variante}`,
    `ui-boton--${tamano}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return <button type={type} className={clases} {...resto} />;
}
