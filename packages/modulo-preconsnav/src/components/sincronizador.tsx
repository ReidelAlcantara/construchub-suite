"use client";

/**
 * Sincronizador de la base PRECONS III (ADR-003 §5): dispara la verificación
 * de novedades en los momentos acordados y da feedback discreto cuando la base
 * del dispositivo se actualiza.
 *
 * Disparadores:
 *   - Apertura de la app con red (con moderación: máx. una verificación/hora).
 *   - Evento `online` del navegador (la red volvió).
 *   - Chequeo periódico conservador cada 24 h si la app queda abierta.
 *   - Manual: el evento `pn-verificar` (lo dispara el botón de Ajustes).
 *
 * Feedback: un toast discreto cuando la base se actualiza (y recarga suave para
 * que todas las pantallas reflejen los datos nuevos). Las verificaciones
 * automáticas sin novedades son completamente silenciosas.
 */
import { useEffect, useRef, useState } from "react";
import { useBase } from "./proveedor-base";
import { verificarYAplicar, LS_ULTIMA } from "../lib/sync";

const UNA_HORA = 60 * 60 * 1000;
const UN_DIA = 24 * UNA_HORA;

export default function Sincronizador() {
  const { estado } = useBase();
  const ocupado = useRef(false);
  const [aviso, setAviso] = useState<{ version: number; novedades: number } | null>(null);

  useEffect(() => {
    if (estado !== "lista") return;

    const verificar = async (silencioso: boolean) => {
      if (ocupado.current) return;
      ocupado.current = true;
      try {
        const r = await verificarYAplicar();
        if (r.estado === "actualizada") {
          // Aviso visible + recarga para refrescar las métricas de todas las pantallas
          setAviso({ version: r.versionBase, novedades: r.novedades });
          setTimeout(() => window.location.reload(), 2500);
          setTimeout(() => setAviso(null), 5000);
        } else if (!silencioso) {
          // Verificación manual sin novedades: el resultado se lo muestra Ajustes
          window.dispatchEvent(new CustomEvent("pn-verificado", { detail: r }));
        }
      } finally {
        ocupado.current = false;
      }
    };

    // Apertura de la app con red: máx. una verificación por hora
    const alAbrir = () => {
      const ultimaRaw = localStorage.getItem(LS_ULTIMA);
      const ultimaMs = ultimaRaw ? Date.parse(ultimaRaw) : 0;
      if (navigator.onLine && (!ultimaMs || Date.now() - ultimaMs >= UNA_HORA)) {
        void verificar(true);
      }
    };

    const online = () => void verificar(true);
    const manual = () => void verificar(false);

    alAbrir();
    window.addEventListener("online", online);
    window.addEventListener("pn-verificar", manual);
    const periodo = setInterval(() => {
      if (navigator.onLine) void verificar(true);
    }, UN_DIA);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("pn-verificar", manual);
      clearInterval(periodo);
    };
  }, [estado]);

  if (!aviso) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pn-glass pn-sombra fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--pn-glass-borde)] px-5 py-2.5 text-sm font-semibold"
    >
      ✅ Base actualizada a la versión {aviso.version} ({aviso.novedades.toLocaleString("es-CU")} cambios)…
    </div>
  );
}
