// F-D.3: la página es una CAPA FINA — el módulo vive en
// @suite/modulo-preconsnav (montable en la raíz de esta app o bajo
// /precons en apps/plataforma).
import type { Metadata } from "next";
import { Ajustes, PortadaCarga } from "@suite/modulo-preconsnav";

export const metadata: Metadata = { title: "Ajustes" };

/** Ajustes de la app: estado de la base, fuente de datos y acerca de. */
export default function PaginaAjustes() {
  return (
    <PortadaCarga>
      <Ajustes />
    </PortadaCarga>
  );
}
