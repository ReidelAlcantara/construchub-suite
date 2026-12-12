// F-D.3: la página es una CAPA FINA — el módulo vive en
// @suite/modulo-preconsnav (montable en la raíz de esta app o bajo
// /precons en apps/plataforma).
import type { Metadata } from "next";
import { Navegador } from "@suite/modulo-preconsnav";
import { PortadaCarga } from "@suite/modulo-preconsnav";

export const metadata: Metadata = { title: "Navegar" };

/** Navegador jerárquico (Sobre Grupo → Grupo → Sub Grupo → Renglones). */
export default function PaginaNavegar() {
  return (
    <PortadaCarga>
      <Navegador />
    </PortadaCarga>
  );
}
