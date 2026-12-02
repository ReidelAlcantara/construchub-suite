"use client";

/**
 * Envoltorio de páginas: muestra la pantalla de carga mientras la base local
 * se prepara (primera visita) y bloquea el acceso si hubo error, con reintento.
 */
import { useBase } from "./proveedor-base";

export function PortadaCarga({ children }: { children: React.ReactNode }) {
  const { estado, mensajeError, reintentar } = useBase();

  if (estado === "cargando") {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-4">
        <span className="pn-rotor inline-block h-10 w-10 rounded-full border-[3px] border-[var(--pn-verde-600)] border-t-transparent" />
        <p className="text-sm text-[var(--pn-texto-suave)]">Preparando la base PRECONS III…</p>
      </div>
    );
  }

  if (estado === "error") {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
        <p className="text-lg font-bold text-red-700 dark:text-red-300">No se pudo cargar la base de datos</p>
        <p className="mt-2 max-w-sm text-sm text-[var(--pn-texto-suave)]">{mensajeError}</p>
        <button
          onClick={reintentar}
          className="mt-5 rounded-lg bg-[var(--pn-verde-700)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--pn-verde-800)]"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
