"use client";
import { rutaInterna } from "../rutas"

/**
 * Ficha detallada de un renglón constructivo.
 * Muestra el código grande y copiable, la descripción completa, la unidad de medida,
 * el desglose de costos (Total, MAT, MO, EQ, Sin MAT) y su ruta jerárquica navegable.
 * Incluye el acceso a los PRELIMINARES de la sección (texto normativo del PRECONS III).
 */
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import type { Grupo, Renglon, SobreGrupo, SubGrupo } from "../lib/tipos";
import { HojaPreliminares } from "./preliminares";

export function FichaRenglon({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);
  const [prelimAbierta, setPrelimAbierta] = useState(false);

  // Renglón + ruta jerárquica (reactivo)
  const datos = useLiveQuery(async () => {
    const r = await db.renglones.get(codigo);
    if (!r) return null;
    const subGrupo = (await db.subGrupos.get(r.subGrupoId)) as SubGrupo | undefined;
    const grupo = subGrupo ? ((await db.grupos.get(subGrupo.grupoId)) as Grupo | undefined) : undefined;
    const sobreGrupo = grupo ? ((await db.sobreGrupos.get(grupo.sobreGrupoId)) as SobreGrupo | undefined) : undefined;
    return { r, subGrupo, grupo, sobreGrupo };
  }, [codigo]);

  // Copiar el código al portapapeles (útil para pegarlo en el presupuesto)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
    } catch {
      // Fallback para WebViews sin clipboard API
      const ta = document.createElement("textarea");
      ta.value = codigo;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1600);
  };

  if (datos === undefined) {
    return <Cargando texto="Consultando la base local…" />;
  }
  if (datos === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-lg font-bold">Renglón {codigo} no encontrado</p>
        <p className="mt-2 text-sm text-[var(--pn-texto-suave)]">
          Puede pertenecer a una sección aún no incorporada o haber cambiado en la edición vigente.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href={rutaInterna("/buscar")} className="rounded-xl bg-gradient-to-b from-[var(--pn-verde-600)] to-[var(--pn-verde-800)] px-4 py-2 text-sm font-semibold text-white shadow-sm">
            Buscar otro
          </Link>
          <Link href={rutaInterna("/navegar")} className="rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-4 py-2 text-sm font-semibold shadow-sm hover:bg-[var(--pn-superficie-2)]">
            Navegar jerarquía
          </Link>
        </div>
      </div>
    );
  }

  const { r, subGrupo, grupo, sobreGrupo } = datos;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      {/* Migas de pan + acceso a los preliminares de la sección (norma del PRECONS) */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <nav aria-label="Ruta jerárquica" className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
        {sobreGrupo && (
          <>
            <Link href={rutaInterna("/navegar")} className="rounded-lg bg-[var(--pn-verde-100)] px-2 py-1 font-semibold text-[var(--pn-verde-900)] transition hover:underline dark:bg-[var(--pn-codigo-fondo)] dark:text-[var(--pn-codigo-texto)]">
              {sobreGrupo.codigo} · {sobreGrupo.descripcion}
            </Link>
            <span className="text-[var(--pn-texto-suave)]">›</span>
          </>
        )}
        {grupo && (
          <>
            <Link href={rutaInterna("/navegar")} className="rounded-lg bg-[var(--pn-verde-100)] px-2 py-1 font-semibold text-[var(--pn-verde-900)] transition hover:underline dark:bg-[var(--pn-codigo-fondo)] dark:text-[var(--pn-codigo-texto)]">
              {grupo.codigo} · {grupo.descripcion}
            </Link>
            <span className="text-[var(--pn-texto-suave)]">›</span>
          </>
        )}
        {subGrupo && (
          <Link href={rutaInterna("/navegar")} className="rounded-lg bg-[var(--pn-ambar-100)] px-2 py-1 font-semibold text-[#92400e] transition hover:underline dark:bg-[#3a2c10] dark:text-[#fbbf24]">
            {subGrupo.codigo} · {subGrupo.descripcion}
          </Link>
        )}
        </nav>
        {sobreGrupo && (
          <button
            onClick={() => setPrelimAbierta(true)}
            className="pn-neon-suave shrink-0 rounded-lg border border-[var(--pn-verde-600)]/40 bg-[var(--pn-verde-100)]/60 px-2.5 py-1 text-[11px] font-bold text-[var(--pn-verde-900)] transition hover:bg-[var(--pn-verde-100)] dark:bg-[var(--pn-codigo-fondo)]/60 dark:text-[var(--pn-codigo-texto)]"
            aria-label="Ver preliminares de la sección (campo de aplicación y forma de medición)"
            title="Preliminares de la sección"
          >
            📜 Preliminares
          </button>
        )}
      </div>

      {/* Tarjeta principal del renglón */}
      <div className="pn-glass pn-borde-top pn-entrar relative overflow-hidden rounded-2xl">
        {/* Cabecera con degradado sutil */}
        <div className="relative bg-gradient-to-br from-[var(--pn-verde-600)]/12 via-transparent to-[var(--pn-acento)]/10 px-6 pt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="pn-codigo text-3xl font-extrabold tracking-tight text-[var(--pn-acento-texto)]">{r.codigo}</h1>
                <button
                  onClick={copiar}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold shadow-sm transition ${
                    copiado
                      ? "border-[var(--pn-verde-700)] bg-[var(--pn-verde-700)] text-white"
                      : "border-[var(--pn-borde)] bg-[var(--pn-superficie)]/70 hover:bg-[var(--pn-superficie-2)]"
                  }`}
                  aria-label="Copiar código al portapapeles"
                >
                  {copiado ? "✓ Copiado" : "⧉ Copiar"}
                </button>
              </div>
              <p className="mt-2 max-w-xl text-base leading-relaxed">{r.descripcion}</p>
            </div>
            <div className="pn-glass rounded-xl px-4 py-3 text-center">
              <div className="text-2xl font-extrabold text-[var(--pn-acento-texto)]">{r.unidad ?? "—"}</div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--pn-texto-suave)]">Unidad de medida</div>
            </div>
          </div>
        </div>

        {/* Desglose de costos directos (CUP) */}
        <div className="px-6 pb-6">
          <h2 className="mt-6 text-sm font-bold uppercase tracking-wide text-[var(--pn-texto-suave)]">
            Costos directos (CUP)
          </h2>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <DatoCosto etiqueta="C. Directo" valor={r.total} destacado />
            <DatoCosto etiqueta="MAT" valor={r.mat} />
            <DatoCosto etiqueta="MO" valor={r.mo} />
            <DatoCosto etiqueta="EQ" valor={r.eq} />
            <DatoCosto etiqueta="Sin MAT" valor={r.sinMat} />
          </div>
          {r.peso != null && r.peso > 0 && (
            <p className="mt-3 text-xs text-[var(--pn-texto-suave)]">Peso: {r.peso.toLocaleString("es-CU")} kg</p>
          )}

          <p className="mt-4 text-[11px] text-[var(--pn-texto-suave)]">
            Fuente: PRECONS III — Lista de Costos de Renglones Constructivos, MICONS 2025.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={rutaInterna("/navegar")} className="rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-4 py-2 text-sm font-semibold shadow-sm transition hover:bg-[var(--pn-superficie-2)]">
          ← Seguir navegando
        </Link>
        <Link href={rutaInterna("/buscar")} className="rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-4 py-2 text-sm font-semibold shadow-sm transition hover:bg-[var(--pn-superficie-2)]">
          🔍 Nueva búsqueda
        </Link>
      </div>

      {/* Hoja de preliminares de la sección (texto normativo) */}
      {prelimAbierta && sobreGrupo && (
        <HojaPreliminares codigo={sobreGrupo.codigo} onCerrar={() => setPrelimAbierta(false)} />
      )}
    </div>
  );
}

/** Celda de costo del desglose. */
function DatoCosto({ etiqueta, valor, destacado }: { etiqueta: string; valor: number | null; destacado?: boolean }) {
  return (
    <div
      className={`pn-entrar rounded-xl border p-3 ${
        destacado
          ? "pn-neon-suave border-[var(--pn-verde-600)]/50 bg-gradient-to-b from-[var(--pn-verde-600)]/12 to-transparent"
          : "border-[var(--pn-borde-suave)] bg-[var(--pn-superficie)]/60"
      }`}
    >
      <div className={`pn-codigo text-lg font-extrabold ${destacado ? "pn-brillo text-[var(--pn-acento-texto)]" : ""}`}>
        {valor != null ? valor.toLocaleString("es-CU", { maximumFractionDigits: 2 }) : "—"}
      </div>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--pn-texto-suave)]">{etiqueta}</div>
    </div>
  );
}

/** Indicador de carga genérico. */
function Cargando({ texto }: { texto: string }) {
  return (
    <div className="flex min-h-[40dvh] items-center justify-center gap-3 text-sm text-[var(--pn-texto-suave)]">
      <span className="pn-rotor inline-block h-5 w-5 rounded-full border-2 border-[var(--pn-verde-600)] border-t-transparent" />
      {texto}
    </div>
  );
}
