import type { Metadata } from "next";
import { PortadaCarga } from "@/components/portada-carga";
import { Novedades } from "@/components/novedades";
import { leerChangelog } from "@/lib/changelog";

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
