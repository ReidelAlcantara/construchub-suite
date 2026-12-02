"use client";

/**
 * Pantalla "Novedades": muestra el CHANGELOG.md del proyecto dentro de la app
 * (cumple el lineamiento de mantener el changelog enlazado desde la aplicación).
 * El contenido llega por props: lo lee el page.tsx en el servidor.
 */
import { parsearMarkdown, type Segmento } from "@/lib/markdown";

export function Novedades({ changelog }: { changelog: string }) {
  const bloques = parsearMarkdown(changelog);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="text-xl font-extrabold tracking-tight">Novedades de la aplicación</h1>
      <p className="mt-1 text-sm text-[var(--pn-texto-suave)]">
        Historial de versiones generado desde el changelog del proyecto (siempre sincronizado con el repositorio).
      </p>

      <div className="mt-6 space-y-1.5 rounded-2xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] p-6 shadow-sm">
        {bloques.map((b, i) => {
          switch (b.tipo) {
            case "h1":
              return (
                <h2 key={i} className="pt-3 text-lg font-extrabold text-[var(--pn-verde-800)]">
                  <Segmentos segmentos={b.segmentos} />
                </h2>
              );
            case "h2":
              return (
                <h3 key={i} className="pt-4 text-base font-bold text-[var(--pn-verde-700)]">
                  <Segmentos segmentos={b.segmentos} />
                </h3>
              );
            case "h3":
              return (
                <h4 key={i} className="pt-2 text-sm font-bold uppercase tracking-wide text-[var(--pn-texto-suave)]">
                  <Segmentos segmentos={b.segmentos} />
                </h4>
              );
            case "li":
              return (
                <p key={i} className="flex gap-2 py-0.5 text-sm">
                  <span className="shrink-0 text-[var(--pn-verde-600)]">•</span>
                  <span className="min-w-0">
                    <Segmentos segmentos={b.segmentos} />
                  </span>
                </p>
              );
            case "codigo":
              return (
                <pre key={i} className="overflow-x-auto rounded-lg bg-[var(--pn-gris-100)] p-2 font-mono text-xs dark:bg-[var(--pn-gris-700)]">
                  {b.segmentos.map((s, j) => (
                    <span key={j}>{s.clase === "texto" ? s.texto : s.texto}</span>
                  ))}
                </pre>
              );
            default:
              return (
                <p key={i} className="py-0.5 text-sm text-[var(--pn-texto-suave)]">
                  <Segmentos segmentos={b.segmentos} />
                </p>
              );
          }
        })}
      </div>
    </div>
  );
}

/** Renderiza los segmentos con formato (negrita, código, enlaces). */
function Segmentos({ segmentos }: { segmentos: Segmento[] }) {
  return (
    <>
      {segmentos.map((s, i) => {
        switch (s.clase) {
          case "negrita":
            return <b key={i}>{s.texto}</b>;
          case "codigo":
            return (
              <code key={i} className="rounded bg-[var(--pn-gris-100)] px-1 py-0.5 font-mono text-[0.85em] dark:bg-[var(--pn-gris-700)]">
                {s.texto}
              </code>
            );
          case "enlace":
            return (
              <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--pn-verde-700)] underline underline-offset-2">
                {s.texto}
              </a>
            );
          default:
            return <span key={i}>{s.texto}</span>;
        }
      })}
    </>
  );
}
