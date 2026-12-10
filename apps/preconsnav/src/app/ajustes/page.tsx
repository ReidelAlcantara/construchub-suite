import type { Metadata } from "next";
import { Ajustes } from "@/components/ajustes";
import { PortadaCarga } from "@/components/portada-carga";

export const metadata: Metadata = { title: "Ajustes" };

/** Ajustes de la app: estado de la base, fuente de datos y acerca de. */
export default function PaginaAjustes() {
  return (
    <PortadaCarga>
      <Ajustes />
    </PortadaCarga>
  );
}
