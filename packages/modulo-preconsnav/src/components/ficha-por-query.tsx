"use client";

/**
 * Ficha del renglón leída del query param (?codigo=…).
 * Se usa /renglon?codigo=230101 en lugar de la ruta dinámica /renglon/230101
 * porque el build de escritorio (Tauri) exporta el sitio estáticamente
 * (`output: export`) y las rutas dinámicas no existen ahí. En la web, un
 * rewrite en next.config.mjs mantiene vivas las URLs antiguas.
 */
import { useSearchParams } from "next/navigation";
import { FichaRenglon } from "./ficha-renglon";

export function FichaPorQuery() {
  const params = useSearchParams();
  const codigo = params.get("codigo") ?? "";
  return <FichaRenglon codigo={codigo} />;
}
