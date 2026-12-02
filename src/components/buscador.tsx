"use client";

/**
 * Búsqueda global de renglones: código exacto/prefijo o texto de la descripción.
 * Todo se resuelve contra la base local (offline). Atajo de teclado: "/" enfoca el campo.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { buscar, type ResultadoBusqueda } from "@/lib/busqueda";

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
          href="/navegar"
          className="rounded-lg border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-3 py-1.5 text-sm font-medium hover:bg-[var(--pn-gris-100)]"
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
          className="w-full rounded-2xl border-2 border-[var(--pn-borde)] bg-[var(--pn-superficie)] py-4 pl-12 pr-4 text-base shadow-sm outline-none transition focus:border-[var(--pn-verde-600)] focus:ring-4 focus:ring-[var(--pn-verde-100)]"
          aria-label="Buscar por código o descripción"
        />
      </div>
      <p className="mt-2 text-xs text-[var(--pn-texto-suave)]">
        Busca por código exacto o prefijo (2 = sobre grupo, 2301 = sub grupo) · atajo de teclado:{" "}
        <kbd className="rounded border border-[var(--pn-borde)] bg-[var(--pn-gris-100)] px-1.5 py-0.5 font-mono">/</kbd>
      </p>

      {/* Estado de búsqueda */}
      {buscando && <p className="mt-6 text-sm text-[var(--pn-texto-suave)]">Buscando…</p>}

      {!buscando && consulta.trim() && resultados.length === 0 && (
        <div className="mt-8 rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] p-6 text-center text-sm text-[var(--pn-texto-suave)]">
          Sin resultados para «{consulta}». Prueba con menos palabras o revisa el código.
          <div className="mt-2 text-xs">
            La base actual contiene las secciones 01–05 del PRECONS III (2.058 renglones).
          </div>
        </div>
      )}

      {/* Resultados */}
      {resultados.length > 0 && (
        <>
          <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-[var(--pn-texto-suave)]">
            {resultados.length} resultado{resultados.length !== 1 ? "s" : ""}
          </p>
          <ul className="mt-2 space-y-2">
            {resultados.map((r) => (
              <li key={r.codigo}>
                <Link
                  href={`/renglon/${r.codigo}`}
                  className="block rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] p-4 shadow-sm transition hover:border-[var(--pn-verde-600)] hover:shadow"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="pn-codigo text-lg font-extrabold text-[var(--pn-verde-800)]">{r.codigo}</span>
                    <span className="shrink-0 rounded-full bg-[var(--pn-verde-100)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--pn-verde-900)]">
                      {r.unidad ?? "—"}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm">{r.descripcion}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pn-texto-suave)]">
                    <span className="rounded bg-[var(--pn-gris-100)] px-2 py-0.5 dark:bg-[var(--pn-gris-700)]">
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
            { q: "230101", t: "Código exacto 230101" },
            { q: "demolición", t: "Demoliciones" },
          ].map((s) => (
            <button
              key={s.q}
              onClick={() => setConsulta(s.q)}
              className="rounded-xl border border-dashed border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-4 py-3 text-left text-sm hover:border-[var(--pn-verde-600)]"
            >
              <span className="font-mono font-bold text-[var(--pn-verde-800)]">{s.q}</span>
              <span className="ml-2 text-[var(--pn-texto-suave)]">{s.t}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
