// F-D.3: la página es una CAPA FINA — el módulo vive en
// @suite/modulo-preconsnav (montable en la raíz de esta app o bajo
// /precons en apps/plataforma).
import type { Metadata } from "next";
import { Novedades, PortadaCarga, leerChangelog } from "@suite/modulo-preconsnav";

export const metadata: Metadata = { title: "Novedades" };

/** Changelog de la app (lineamiento 4: changelog enlazado desde la aplicación).
 *  El MD se lee en el servidor y se pasa al componente cliente por props. */
export default function PaginaNovedades() {
  return (
    <PortadaCarga>
      <Novedades changelog={leerChangelog()} />
    </PortadaCarga>
  );
}
