import type { Metadata } from "next";
import { Buscador } from "@/components/buscador";
import { PortadaCarga } from "@/components/portada-carga";

export const metadata: Metadata = { title: "Buscar" };

/** Búsqueda global de renglones (código o descripción, offline). */
export default function PaginaBuscar() {
  return (
    <PortadaCarga>
      <Buscador />
    </PortadaCarga>
  );
}
