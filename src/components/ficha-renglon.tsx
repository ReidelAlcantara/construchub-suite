"use client";

/**
 * Ficha detallada de un renglón constructivo.
 * Muestra el código grande y copiable, la descripción completa, la unidad de medida,
 * el desglose de costos (Total, MAT, MO, EQ, Sin MAT) y su ruta jerárquica navegable.
 */
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { Grupo, Renglon, SobreGrupo, SubGrupo } from "@/lib/tipos";

export function FichaRenglon({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);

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
          Puede pertenecer a una sección aún no cargada (la base actual cubre las secciones 01–05).
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/buscar" className="rounded-lg bg-[var(--pn-verde-700)] px-4 py-2 text-sm font-semibold text-white">
            Buscar otro
          </Link>
          <Link href="/navegar" className="rounded-lg border border-[var(--pn-borde)] px-4 py-2 text-sm font-semibold">
            Navegar jerarquía
          </Link>
        </div>
      </div>
    );
  }

  const { r, subGrupo, grupo, sobreGrupo } = datos;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      {/* Migas de pan jerárquicas (navegables) */}
      <nav aria-label="Ruta jerárquica" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs">
        {sobreGrupo && (
          <>
            <Link href="/navegar" className="rounded bg-[var(--pn-verde-100)] px-2 py-1 font-semibold text-[var(--pn-verde-900)] hover:underline">
              {sobreGrupo.codigo} · {sobreGrupo.descripcion}
            </Link>
            <span className="text-[var(--pn-texto-suave)]">›</span>
          </>
        )}
        {grupo && (
          <>
            <Link href="/navegar" className="rounded bg-[var(--pn-verde-100)] px-2 py-1 font-semibold text-[var(--pn-verde-900)] hover:underline">
              {grupo.codigo} · {grupo.descripcion}
            </Link>
            <span className="text-[var(--pn-texto-suave)]">›</span>
          </>
        )}
        {subGrupo && (
          <Link href="/navegar" className="rounded bg-[var(--pn-ambar-100)] px-2 py-1 font-semibold text-[var(--pn-ambar-600)] hover:underline">
            {subGrupo.codigo} · {subGrupo.descripcion}
          </Link>
        )}
      </nav>

      {/* Tarjeta principal del renglón */}
      <div className="rounded-2xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="pn-codigo text-3xl font-extrabold tracking-tight text-[var(--pn-verde-800)]">{r.codigo}</h1>
              <button
                onClick={copiar}
                className="rounded-lg border border-[var(--pn-borde)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--pn-gris-100)]"
                aria-label="Copiar código al portapapeles"
              >
                {copiado ? "✓ Copiado" : "⧉ Copiar"}
              </button>
            </div>
            <p className="mt-2 max-w-xl text-base leading-relaxed">{r.descripcion}</p>
          </div>
          <div className="rounded-xl bg-[var(--pn-verde-50)] px-4 py-3 text-center dark:bg-[var(--pn-verde-900)]">
            <div className="text-2xl font-extrabold text-[var(--pn-verde-800)] dark:text-[var(--pn-verde-100)]">{r.unidad ?? "—"}</div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--pn-texto-suave)]">Unidad de medida</div>
          </div>
        </div>

        {/* Desglose de costos directos (CUP) */}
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
          Fuente: PRECONS III — Lista de Costos de Renglones Constructivos, MICONS 2025 (secciones 01–05).
        </p>
      </div>

      <div className="mt-5 flex gap-3">
        <Link href="/navegar" className="rounded-lg border border-[var(--pn-borde)] px-4 py-2 text-sm font-semibold hover:bg-[var(--pn-gris-100)]">
          ← Seguir navegando
        </Link>
        <Link href="/buscar" className="rounded-lg border border-[var(--pn-borde)] px-4 py-2 text-sm font-semibold hover:bg-[var(--pn-gris-100)]">
          🔍 Nueva búsqueda
        </Link>
      </div>
    </div>
  );
}

/** Celda de costo del desglose. */
function DatoCosto({ etiqueta, valor, destacado }: { etiqueta: string; valor: number | null; destacado?: boolean }) {
  return (
    <div
      className={`rounded-xl border p-3 ${
        destacado
          ? "border-[var(--pn-verde-600)] bg-[var(--pn-verde-50)] dark:bg-[var(--pn-verde-900)]"
          : "border-[var(--pn-borde)]"
      }`}
    >
      <div className={`pn-codigo text-lg font-extrabold ${destacado ? "text-[var(--pn-verde-800)] dark:text-[var(--pn-verde-100)]" : ""}`}>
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
