// F-D.3: la página es una CAPA FINA — el módulo vive en
// @suite/modulo-preconsnav (montable en la raíz de esta app o bajo
// /precons en apps/plataforma).
import type { Metadata } from "next";
import { Buscador } from "@suite/modulo-preconsnav";
import { PortadaCarga } from "@suite/modulo-preconsnav";

export const metadata: Metadata = { title: "Buscar" };

/** Búsqueda global de renglones (código o descripción, offline). */
export default function PaginaBuscar() {
  return (
    <PortadaCarga>
      <Buscador />
    </PortadaCarga>
  );
}
