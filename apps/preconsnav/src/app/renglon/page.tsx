// F-D.3: capa fina — el módulo vive en @suite/modulo-preconsnav.
import { Suspense } from "react";
import type { Metadata } from "next";
import { FichaPorQuery, PortadaCarga } from "@suite/modulo-preconsnav";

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
