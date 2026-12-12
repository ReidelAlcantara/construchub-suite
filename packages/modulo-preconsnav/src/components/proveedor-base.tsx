"use client";

/**
 * Proveedor de la base local: monta la app solo cuando los datos PRECONS están listos.
 * Implementa el ciclo completo de la pantalla de bienvenida: cargar seed → IndexedDB → contenido.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { cargarBaseSiHaceFalta } from "../lib/db";
import type { EstadoBase } from "../lib/tipos";

interface CtxBase {
  estado: EstadoBase;
  versionBase: number | null;
  mensajeError: string | null;
  reintentar: () => void;
}

const ContextoBase = createContext<CtxBase>({
  estado: "cargando",
  versionBase: null,
  mensajeError: null,
  reintentar: () => {},
});

/** Hook de acceso al estado de la base para toda la app. */
export function useBase() {
  return useContext(ContextoBase);
}

export function ProveedorBase({ children }: { children: React.ReactNode }) {
  const [estado, setEstado] = useState<EstadoBase>("cargando");
  const [versionBase, setVersionBase] = useState<number | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  const reintentar = useCallback(() => setIntento((i) => i + 1), []);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        setEstado("cargando");
        const { versionBase: v } = await cargarBaseSiHaceFalta();
        if (!cancelado) {
          setVersionBase(v);
          setEstado("lista");
        }
      } catch (e) {
        if (!cancelado) {
          setMensajeError(e instanceof Error ? e.message : String(e));
          setEstado("error");
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [intento]);

  return (
    <ContextoBase.Provider value={{ estado, versionBase, mensajeError, reintentar }}>
      {children}
    </ContextoBase.Provider>
  );
}
