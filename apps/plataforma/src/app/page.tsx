// ===================================================================
// RUTA: / — la suite
// ===================================================================
// La portada del shell es el PANEL (el conmutador de módulos). Sin
// sesión, el guard del panel manda a /ingresar — la raíz ya no vuelca
// al visitante directo dentro de un módulo (bug de producción reportado
// en F-D.5(a): entrar a la raíz saltaba a /precons sin más). Los
// módulos públicos siguen accesibles por su ruta (/precons).
// ===================================================================
import { redirect } from "next/navigation";

export default function PaginaInicio() {
  redirect("/panel");
}
