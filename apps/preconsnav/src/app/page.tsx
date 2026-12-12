// F-D.3: la página es una CAPA FINA — el módulo vive en
// @suite/modulo-preconsnav (montable en la raíz de esta app o bajo
// /precons en apps/plataforma).
import { Bienvenida } from "@suite/modulo-preconsnav";

/** Página de entrada: pantalla de bienvenida con efectos de carga de la base. */
export default function PaginaInicio() {
  return <Bienvenida />;
}
