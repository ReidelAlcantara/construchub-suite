import type { Metadata } from "next";
import { Navegador } from "@/components/navegador";
import { PortadaCarga } from "@/components/portada-carga";

export const metadata: Metadata = { title: "Navegar" };

/** Navegador jerárquico (Sobre Grupo → Grupo → Sub Grupo → Renglones). */
export default function PaginaNavegar() {
  return (
    <PortadaCarga>
      <Navegador />
    </PortadaCarga>
  );
}
