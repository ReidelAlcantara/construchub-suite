import type { Metadata } from "next";
import { Suspense } from "react";
import { FichaRenglon } from "@/components/ficha-renglon";
import { FichaPorQuery } from "@/components/ficha-por-query";
import { PortadaCarga } from "@/components/portada-carga";

export const metadata: Metadata = { title: "Renglón" };

/** Ficha detallada de un renglón: /renglon?codigo=230101 */
export default function PaginaRenglon() {
  return (
    <PortadaCarga>
      {/* useSearchParams exige frontera de Suspense en el render estático */}
      <Suspense fallback={null}>
        <FichaPorQuery />
      </Suspense>
    </PortadaCarga>
  );
}
