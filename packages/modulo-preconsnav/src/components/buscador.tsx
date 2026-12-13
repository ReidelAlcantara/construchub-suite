"use client";
import { rutaInterna } from "../rutas"

/**
 * Búsqueda global de renglones: código exacto/prefijo o texto de la descripción.
 * Todo se resuelve contra la base local (offline). Atajo de teclado: "/" enfoca el campo.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { buscar, type ResultadoBusqueda } from "../lib/busqueda";

export function Buscador() {
  const [consulta, setConsulta] = useState("");
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [tocado, setTocado] = useState(false); // ¿el usuario ya escribió algo?
  const campo = useRef<HTMLInputElement>(null);
  const serieActual = useRef(0); // número de serie de la última consulta lanzada

  // Atajo "/" para enfocar el campo de búsqueda
  useEffect(() => {
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement !== campo.current) {
        e.preventDefault();
        campo.current?.focus();
      }
    };
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  }, []);

  // Búsqueda con debounce de 220 ms (evita repintar en cada tecla).
  // Todo el setState vive DENTRO del timeout (asíncrono): nunca sincrónico en el efecto.
  // El número de serie descarta resultados de consultas obsoletas.
  useEffect(() => {
    const q = consulta.trim();
    const serie = ++serieActual.current;
    const t = setTimeout(async () => {
      if (!q) {
        setResultados([]);
        setBuscando(false);
        return;
      }
      setBuscando(true);
      try {
        const res = await buscar(q);
        if (serie === serieActual.current) setResultados(res); // solo si sigue vigente
      } finally {
        if (serie === serieActual.current) setBuscando(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [consulta]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-extrabold tracking-tight">Buscar renglones</h1>
        <Link
          href={rutaInterna("/navegar")}
          className="rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-3 py-1.5 text-sm font-medium shadow-sm transition hover:bg-[var(--pn-superficie-2)]"
        >
          📂 Navegar
        </Link>
      </div>

      {/* Campo de búsqueda grande */}
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-[var(--pn-texto-suave)]">🔍</span>
        <input
          ref={campo}
          value={consulta}
          onChange={(e) => {
            setConsulta(e.target.value);
            setTocado(true);
          }}
          placeholder="Código (230101) o texto (chapéu, hormigón…)"
          autoFocus
          className="pn-glass w-full rounded-2xl py-4 pl-12 pr-4 text-base outline-none transition placeholder:text-[var(--pn-texto-suave)] focus:ring-4 focus:ring-[var(--pn-verde-600)]/25"
          aria-label="Buscar por código o descripción"
        />
      </div>
      <p className="mt-2 text-xs text-[var(--pn-texto-suave)]">
        Busca por código exacto o prefijo (2 = sobre grupo, 2301 = sub grupo) · atajo de teclado:{" "}
        <kbd className="rounded-md border border-[var(--pn-borde)] bg-[var(--pn-superficie-3)] px-1.5 py-0.5 font-mono shadow-sm">/</kbd>
      </p>

      {/* Estado de búsqueda */}
      {buscando && <p className="mt-6 text-sm text-[var(--pn-texto-suave)]">Buscando…</p>}

      {!buscando && consulta.trim() && resultados.length === 0 && (
        <div className="pn-glass mt-8 rounded-2xl p-6 text-center text-sm text-[var(--pn-texto-suave)]">
          Sin resultados para «{consulta}». Prueba con menos palabras o revisa el código.
          <div className="mt-2 text-xs">
            La base cubre las secciones del PRECONS III publicadas hasta hoy.
          </div>
        </div>
      )}

      {/* Resultados */}
      {resultados.length > 0 && (
        <>
          <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-[var(--pn-texto-suave)]">
            {resultados.length} resultado{resultados.length !== 1 ? "s" : ""}
          </p>
          <ul className="mt-2 space-y-2.5">
            {resultados.map((r) => (
              <li key={r.codigo}>
                <Link
                  href={rutaInterna(`/renglon?codigo=${r.codigo}`)}
                  className="pn-glass pn-entrar group block rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="pn-codigo text-lg font-extrabold text-[var(--pn-acento-texto)]">{r.codigo}</span>
                    <span className="shrink-0 rounded-full bg-[var(--pn-verde-100)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--pn-verde-900)] dark:bg-[var(--pn-codigo-fondo)] dark:text-[var(--pn-codigo-texto)]">
                      {r.unidad ?? "—"}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm">{r.descripcion}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pn-texto-suave)]">
                    <span className="rounded-md bg-[var(--pn-superficie-3)] px-2 py-0.5">
                      {r.tituloRuta}
                    </span>
                    <span className="pn-codigo font-bold text-[var(--pn-texto)]">
                      C. Directo: {r.total?.toLocaleString("es-CU", { maximumFractionDigits: 2 })} CUP
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Sugerencias iniciales */}
      {!tocado && (
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {[
            { q: "0111", t: "Chapea (sub grupo 0111)" },
            { q: "hormigón", t: "Renglones con hormigón" },
            { q: "040101", t: "Código exacto 040101" },
            { q: "demolición", t: "Demoliciones" },
          ].map((s) => (
            <button
              key={s.q}
              onClick={() => setConsulta(s.q)}
              className="pn-glass rounded-2xl px-4 py-3 text-left text-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <span className="pn-chip-codigo pn-codigo rounded-md px-1.5 py-0.5 font-mono font-bold">{s.q}</span>
              <span className="ml-2 text-[var(--pn-texto-suave)]">{s.t}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
