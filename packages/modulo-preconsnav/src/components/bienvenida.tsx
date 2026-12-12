"use client";
import { rutaInterna } from "../rutas"

/**
 * Pantalla de bienvenida con efectos de carga.
 * Se muestra mientras la base PRECONS se carga en el dispositivo (primera vez)
 * y sirve de puerta de entrada a la app con la marca y las estadísticas de la base.
 */
import Link from "next/link";
import { useBase } from "./proveedor-base";
import { contarBase } from "../lib/db";
import { useEffect, useState } from "react";

interface Conteos {
  renglones: number;
  subGrupos: number;
  grupos: number;
  secciones: number;
}

export function Bienvenida() {
  const { estado, versionBase, mensajeError, reintentar } = useBase();
  const [conteos, setConteos] = useState<Conteos | null>(null);

  // Cuando la base queda lista, leer los conteos para el panel de bienvenida
  useEffect(() => {
    if (estado === "lista") {
      contarBase().then(setConteos).catch(() => setConteos(null));
    }
  }, [estado]);

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center">
      {/* Marca con latido suave + halo neón */}
      <div className="pn-animar relative mb-4">
        <span className="pointer-events-none absolute -inset-3 rounded-[2rem] bg-emerald-500/20 blur-2xl dark:bg-emerald-500/25" />
        <div className="pn-anillo relative flex h-20 w-20 items-center justify-center rounded-[1.4rem] bg-gradient-to-br from-[var(--pn-verde-600)] via-[var(--pn-verde-700)] to-[var(--pn-verde-900)] text-4xl text-white">
          <span className="pn-latido">🏗️</span>
          {/* reflejo de luz */}
          <span className="pointer-events-none absolute inset-0 rounded-[1.4rem] bg-gradient-to-b from-white/25 to-transparent" />
        </div>
      </div>

      <h1 className="pn-animar pn-animar-1 text-4xl font-extrabold tracking-tight">
        Precons<span className="bg-gradient-to-r from-[var(--pn-verde-600)] to-[var(--pn-verde-800)] bg-clip-text text-transparent dark:from-emerald-400 dark:to-emerald-600">Nav</span>
      </h1>
      <p className="pn-animar pn-animar-2 mt-3 max-w-md text-base text-[var(--pn-texto-suave)]">
        El navegador del <b>PRECONS III</b> para presupuestistas de la construcción en Cuba.
        Funciona sin conexión, actualizado y a un toque de distancia.
      </p>

      {/* Estado de carga de la base local */}
      {estado === "cargando" && (
        <div className="pn-animar pn-animar-3 pn-glass mt-10 w-full max-w-sm rounded-2xl p-5">
          <div className="flex items-center justify-center gap-3 text-sm text-[var(--pn-texto-suave)]">
            <span className="pn-rotor inline-block h-4 w-4 rounded-full border-2 border-[var(--pn-verde-600)] border-t-transparent" />
            Preparando la base de datos PRECONS III…
          </div>
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--pn-superficie-3)]">
            <div className="pn-progreso h-full rounded-full bg-gradient-to-r from-[var(--pn-verde-600)] via-emerald-500 to-[var(--pn-acento)]" />
          </div>
          <p className="mt-3 text-xs text-[var(--pn-texto-suave)]">
            Primera vez: se instala una sola vez en tu dispositivo.
          </p>
        </div>
      )}

      {estado === "error" && (
        <div className="pn-animar pn-animar-3 mt-10 w-full max-w-sm rounded-2xl border border-red-300 bg-red-50 p-4 shadow-sm dark:border-red-900 dark:bg-red-950/80">
          <p className="text-sm font-semibold text-red-800 dark:text-red-200">No se pudo cargar la base</p>
          <p className="mt-1 text-xs text-red-700 dark:text-red-300">{mensajeError}</p>
          <button
            onClick={reintentar}
            className="mt-3 rounded-xl bg-[var(--pn-verde-700)] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--pn-verde-800)]"
          >
            Reintentar
          </button>
        </div>
      )}

      {estado === "lista" && (
        <>
          {/* Métricas de la base instalada */}
          <div className="pn-animar pn-animar-3 mt-10 grid w-full max-w-md grid-cols-3 gap-3">
            <TarjetaDato valor={conteos ? formatear(conteos.renglones) : "…"} etiqueta="Renglones" icono="📐" />
            <TarjetaDato valor={conteos ? formatear(conteos.subGrupos) : "…"} etiqueta="Sub grupos" icono="🗂️" />
            <TarjetaDato valor={conteos ? formatear(conteos.grupos) : "…"} etiqueta="Grupos" icono="🏗️" />
          </div>
          <p className="pn-animar pn-animar-4 mt-4 flex items-center justify-center gap-2 text-xs text-[var(--pn-texto-suave)]">
            <span className="rounded-full bg-gradient-to-r from-[var(--pn-verde-700)] to-[var(--pn-verde-800)] px-2.5 py-0.5 font-bold text-white">
              Base v{versionBase}
            </span>
            {conteos ? `${conteos.secciones} secciones del PRECONS III` : "cargando…"} · MICONS 2025
          </p>

          {/* Acceso principal */}
          <Link
            href={rutaInterna("/navegar")}
            className="pn-neon pn-animar pn-animar-4 pn-sombra-alta group mt-8 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-[var(--pn-verde-700)] to-[var(--pn-verde-900)] px-10 py-4 text-lg font-bold text-white ring-1 ring-white/20 transition hover:scale-[1.02] hover:shadow-xl active:scale-[0.99]"
          >
            Comenzar a navegar
            <span className="transition-transform group-hover:translate-x-1">→</span>
          </Link>
          <div className="pn-animar pn-animar-4 mt-4 flex gap-4 text-sm text-[var(--pn-texto-suave)]">
            <Link href={rutaInterna("/buscar")} className="font-medium underline-offset-4 hover:text-[var(--pn-texto)] hover:underline">Buscar</Link>
            <Link href={rutaInterna("/novedades")} className="font-medium underline-offset-4 hover:text-[var(--pn-texto)] hover:underline">Novedades</Link>
            <Link href={rutaInterna("/ajustes")} className="font-medium underline-offset-4 hover:text-[var(--pn-texto)] hover:underline">Ajustes</Link>
          </div>
        </>
      )}
    </div>
  );
}

/** Tarjeta de métrica de la bienvenida. */
function TarjetaDato({ valor, etiqueta, icono }: { valor: string; etiqueta: string; icono: string }) {
  return (
    <div className="pn-glass pn-entrar relative overflow-hidden rounded-2xl p-3 text-left">
      <span className="absolute -right-1 -top-1 select-none text-2xl opacity-15">{icono}</span>
      <div className="bg-gradient-to-b from-[var(--pn-acento-texto)] to-[var(--pn-verde-700)] bg-clip-text text-xl font-extrabold text-transparent pn-brillo dark:to-emerald-500">
        {valor}
      </div>
      <div className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-[var(--pn-texto-suave)]">
        {etiqueta}
      </div>
    </div>
  );
}

/** Formato de miles sin dependencias (es-CU usa el punto como separador). */
function formatear(n: number): string {
  return n.toLocaleString("es-CU");
}
