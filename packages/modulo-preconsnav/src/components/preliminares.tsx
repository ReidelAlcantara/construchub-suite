"use client";

/**
 * Hoja de PRELIMINARES de una sección (texto normativo del PRECONS III):
 * campo de aplicación, conceptos considerados y forma de medición por
 * capítulo. Se abre en overlay de vidrio desde el Navegador (panel Grupo)
 * y desde la ficha del renglón — consultar la norma SIN salir del contexto.
 *
 * El paquete (public/data/preliminares.json) se descarga una sola vez por
 * sesión, solo al abrir la hoja por primera vez (nada pesa en el arranque).
 */
import { useEffect, useState } from "react";
import { cargarPreliminares, type PaquetePreliminares } from "../lib/preliminares";

export function HojaPreliminares({ codigo, onCerrar }: { codigo: string; onCerrar: () => void }) {
  const [paquete, setPaquete] = useState<PaquetePreliminares | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Carga diferida (una vez por sesión) + cierre con Escape + bloqueo del scroll
  useEffect(() => {
    let vivo = true;
    cargarPreliminares()
      .then((p) => vivo && setPaquete(p))
      .catch((e) => vivo && setError(e instanceof Error ? e.message : String(e)));
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      vivo = false;
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = previo;
    };
  }, [onCerrar]);

  const seccion = paquete?.secciones.find((s) => s.codigo === codigo);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-3 backdrop-blur-sm sm:p-6"
      onClick={onCerrar}
      role="dialog"
      aria-modal="true"
      aria-label={`Preliminares de la sección ${codigo}`}
    >
      {/* Panel de vidrio con borde neón */}
      <div
        className="pn-glass pn-entrar pn-sombra-alta flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl ring-1 ring-[var(--pn-verde-600)]/25"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="pn-borde-top flex items-start justify-between gap-3 border-b border-[var(--pn-borde-suave)] px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--pn-texto-suave)]">
              Preliminares · Sección {seccion?.codigo ?? codigo}
            </p>
            <h2 className="pn-brillo mt-0.5 truncate text-lg font-extrabold tracking-tight text-[var(--pn-acento-texto)]">
              {seccion?.titulo ?? "Cargando…"}
            </h2>
          </div>
          <button
            onClick={onCerrar}
            className="shrink-0 rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)]/70 px-3 py-1.5 text-sm font-bold shadow-sm transition hover:bg-[var(--pn-superficie-2)]"
            aria-label="Cerrar preliminares"
          >
            ✕
          </button>
        </div>

        {/* Contenido */}
        <div className="pn-scroll overflow-y-auto px-5 py-5">
          {error && (
            <p className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/80 dark:text-red-200">
              {error}
            </p>
          )}
          {!error && !seccion && (
            <p className="flex items-center justify-center gap-3 py-10 text-sm text-[var(--pn-texto-suave)]">
              <span className="pn-rotor inline-block h-4 w-4 rounded-full border-2 border-[var(--pn-verde-600)] border-t-transparent" />
              Cargando los preliminares…
            </p>
          )}
          {seccion && (
            <div className="space-y-5">
              {/* Campo de aplicación */}
              <Bloque titulo="Campo de aplicación">
                <p className="text-sm leading-relaxed">{seccion.campo}</p>
              </Bloque>

              {/* Forma de medición */}
              {(seccion.formaGeneral || seccion.capitulos.some((c) => c.forma)) && (
                <Bloque titulo="Forma de medición">
                  {seccion.formaGeneral && (
                    <p className="text-sm leading-relaxed">{seccion.formaGeneral}</p>
                  )}
                  {seccion.capitulos.filter((c) => c.forma).length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {seccion.capitulos
                        .filter((c) => c.forma)
                        .map((c) => (
                          <li key={c.num} className="rounded-xl border border-[var(--pn-borde-suave)] bg-[var(--pn-superficie)]/60 p-3">
                            <span className="mr-2 rounded-md bg-[var(--pn-verde-100)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--pn-verde-900)] dark:bg-[var(--pn-codigo-fondo)] dark:text-[var(--pn-codigo-texto)]">
                              Cap. {c.num}
                            </span>
                            <span className="text-sm leading-relaxed">{c.forma}</span>
                          </li>
                        ))}
                    </ul>
                  )}
                </Bloque>
              )}

              {/* Conceptos considerados */}
              {seccion.capitulos.some((c) => c.conceptos?.length || c.textoConceptos) && (
                <Bloque titulo="Trabajos que abarca y conceptos considerados">
                  <div className="space-y-4">
                    {seccion.capitulos
                      .filter((c) => c.conceptos?.length || c.textoConceptos)
                      .map((c) => (
                        <div key={c.num}>
                          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--pn-acento-texto)]">
                            Cap. {c.num} · {c.nombre}
                          </p>
                          {c.conceptos?.length ? (
                            <dl className="grid gap-2 sm:grid-cols-2">
                              {c.conceptos.map((k) => (
                                <div
                                  key={k.termino}
                                  className="rounded-xl border border-[var(--pn-borde-suave)] bg-[var(--pn-superficie)]/60 p-3"
                                >
                                  <dt className="text-sm font-bold">{k.termino}</dt>
                                  <dd className="mt-1 text-[13px] leading-relaxed text-[var(--pn-texto-suave)]">
                                    {k.definicion}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          ) : (
                            <p className="rounded-xl border border-[var(--pn-borde-suave)] bg-[var(--pn-superficie)]/60 p-3 text-sm leading-relaxed">
                              {c.textoConceptos}
                            </p>
                          )}
                        </div>
                      ))}
                  </div>
                </Bloque>
              )}

              {/* Tablas normativas (títulos; el contenido completo es imagen en el PDF oficial) */}
              {seccion.tablas.length > 0 && (
                <Bloque titulo="Tablas normativas de la sección">
                  <ul className="list-inside list-disc space-y-1 text-sm leading-relaxed">
                    {seccion.tablas.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-[var(--pn-texto-suave)]">
                    El contenido íntegro de las tablas está en el listado oficial del MICONS.
                  </p>
                </Bloque>
              )}

              <p className="pt-1 text-[11px] text-[var(--pn-texto-suave)]">
                Fuente: {paquete?.fuente}. Texto normativo preliminar de la sección; los costos de
                los renglones están en la ficha de cada código.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Bloque temático con título de sección. */
function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-[var(--pn-texto-suave)]">
        {titulo}
      </h3>
      {children}
    </section>
  );
}
