import type { Metadata } from "next";
import { FichaRenglon } from "@/components/ficha-renglon";
import { PortadaCarga } from "@/components/portada-carga";

export const metadata: Metadata = { title: "Renglón" };

/** Ficha detallada de un renglón por código: /renglon/230101 */
export default async function PaginaRenglon({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params; // Next 15+: params es Promise
  return (
    <PortadaCarga>
      <FichaRenglon codigo={codigo} />
    </PortadaCarga>
  );
}
