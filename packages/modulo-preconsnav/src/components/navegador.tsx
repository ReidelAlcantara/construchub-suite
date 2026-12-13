"use client";
import { rutaInterna } from "../rutas"

/**
 * Navegador jerárquico de PRECONS III (concepto PRECODI modernizado).
 * Escritorio: 4 paneles en cascada (Sobre Grupo → Grupo → Sub Grupo → Renglones).
 * Móvil: navegación por pasos con encabezado de ruta (migas de pan) y botón atrás.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import type { Grupo, Renglon, SobreGrupo, SubGrupo } from "../lib/tipos";
import { HojaPreliminares } from "./preliminares";

export function Navegador() {
  // Selección actual de cada nivel (null = ninguno; "" = deseleccionado en móvil)
  const [selSG, setSelSG] = useState<string | null>(null);
  const [selG, setSelG] = useState<string | null>(null);
  const [selSG2, setSelSG2] = useState<string | null>(null);
  // Preliminares de la sección seleccionada (texto normativo; null = hoja cerrada)
  const [prelim, setPrelim] = useState<string | null>(null);

  // Reset en cascada DURANTE el render (patrón oficial de React para estados derivados):
  // si cambia el padre, los hijos se invalidan inmediatamente sin efecto adicional.
  const [prevSG, setPrevSG] = useState<string | null>(null);
  const [prevG, setPrevG] = useState<string | null>(null);
  if (selSG !== prevSG) {
    setPrevSG(selSG);
    setSelG(null);
    setSelSG2(null);
  } else if (selG !== prevG) {
    setPrevG(selG);
    setSelSG2(null);
  }

  // Datos de cada nivel (reactivos con Dexie live queries)
  const sobreGrupos = useLiveQuery(() => db.sobreGrupos.orderBy("codigo").toArray(), [], [] as SobreGrupo[]);
  const grupos = useLiveQuery(
    () => (selSG ? db.grupos.where("sobreGrupoId").equals(selSG).sortBy("codigo") : Promise.resolve([] as Grupo[])),
    [selSG],
    [] as Grupo[],
  );
  const subGrupos = useLiveQuery(
    () => (selG ? db.subGrupos.where("grupoId").equals(selG).sortBy("codigo") : Promise.resolve([] as SubGrupo[])),
    [selG],
    [] as SubGrupo[],
  );
  const renglones = useLiveQuery(
    () =>
      selSG2
        ? db.renglones.where("subGrupoId").equals(selSG2).sortBy("codigo")
        : Promise.resolve([] as Renglon[]),
    [selSG2],
    [] as Renglon[],
  );

  // Ruta actual para las migas de pan
  const sgActual = useMemo(() => sobreGrupos.find((s) => s.codigo === selSG), [sobreGrupos, selSG]);
  const gActual = useMemo(() => grupos.find((g) => g.codigo === selG), [grupos, selG]);
  const sg2Actual = useMemo(() => subGrupos.find((s) => s.codigo === selSG2), [subGrupos, selSG2]);

  // ¿Estamos en móvil? (los paneles se vuelven pasos)
  const [esMovil, setEsMovil] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const actualizar = () => setEsMovil(mq.matches);
    actualizar();
    mq.addEventListener("change", actualizar);
    return () => mq.removeEventListener("change", actualizar);
  }, []);

  // Botón de preliminares para el panel de la sección (compartido por las vistas)
  const botonPrelim = (
    <button
      onClick={() => selSG && setPrelim(selSG)}
      disabled={!selSG}
      className="pn-neon-suave shrink-0 rounded-lg border border-[var(--pn-verde-600)]/40 bg-[var(--pn-verde-100)]/60 px-2 py-0.5 text-[11px] font-bold text-[var(--pn-verde-900)] transition hover:bg-[var(--pn-verde-100)] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[var(--pn-codigo-fondo)]/60 dark:text-[var(--pn-codigo-texto)]"
      aria-label="Preliminares de la sección seleccionada (campo de aplicación y forma de medición)"
      title={selSG ? "Preliminares de la sección" : "Selecciona una sección para ver sus preliminares"}
    >
      📜 Preliminares
    </button>
  );

  if (esMovil) {
    return (
      <>
        <NavegadorMovil {...{ selSG, setSelSG, selG, setSelG, selSG2, setSelSG2, sobreGrupos, grupos, subGrupos, renglones, sgActual, gActual, sg2Actual, botonPrelim }} />
        {prelim && <HojaPreliminares codigo={prelim} onCerrar={() => setPrelim(null)} />}
      </>
    );
  }
  return (
    <>
      <NavegadorEscritorio {...{ selSG, setSelSG, selG, setSelG, selSG2, setSelSG2, sobreGrupos, grupos, subGrupos, renglones, botonPrelim }} />
      {prelim && <HojaPreliminares codigo={prelim} onCerrar={() => setPrelim(null)} />}
    </>
  );
}

/* ════════════════ Vista escritorio: 4 paneles en cascada (como PRECODI) ════════════════ */
function NavegadorEscritorio(props: {
  selSG: string | null; setSelSG: (v: string) => void;
  selG: string | null; setSelG: (v: string) => void;
  selSG2: string | null; setSelSG2: (v: string) => void;
  sobreGrupos: SobreGrupo[]; grupos: Grupo[]; subGrupos: SubGrupo[]; renglones: Renglon[];
  botonPrelim: React.ReactNode;
}) {
  const { selSG, setSelSG, selG, setSelG, selSG2, setSelSG2, sobreGrupos, grupos, subGrupos, renglones, botonPrelim } = props;
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <EncabezadoSeccion titulo="Navegador jerárquico" />
      {/* Fila superior: los tres niveles de clasificación */}
      <div className="grid grid-cols-3 gap-3">
        <PanelLista
          titulo="Sobre Grupo"
          filas={sobreGrupos.map((s) => ({ codigo: s.codigo, descripcion: s.descripcion }))}
          seleccionado={selSG}
          onSeleccionar={setSelSG}
          placeholder="Selecciona un Sobre Grupo"
          accion={botonPrelim}
        />
        <PanelLista
          titulo="Grupo"
          filas={grupos.map((g) => ({ codigo: g.codigo, descripcion: g.descripcion }))}
          seleccionado={selG}
          onSeleccionar={setSelG}
          placeholder={selSG ? "Selecciona un Grupo" : "← elige primero un Sobre Grupo"}
          deshabilitado={!selSG}
        />
        <PanelLista
          titulo="Sub Grupo"
          filas={subGrupos.map((s) => ({ codigo: s.codigo, descripcion: s.descripcion }))}
          seleccionado={selSG2}
          onSeleccionar={setSelSG2}
          placeholder={selG ? "Selecciona un Sub Grupo" : "← elige primero un Grupo"}
          deshabilitado={!selG}
        />
      </div>

      {/* Tabla de renglones del subgrupo seleccionado (columnas del listado oficial) */}
      <div className="pn-glass mt-4 overflow-hidden rounded-2xl">
        <div className="pn-borde-top border-b border-[var(--pn-borde-suave)] px-4 py-2.5 text-sm font-bold text-[var(--pn-acento-texto)]">
          Renglones constructivos {selSG2 ? `· ${selSG2}` : ""}
        </div>
        {selSG2 ? (
          <TablaRenglones renglones={renglones} />
        ) : (
          <div className="bg-[var(--pn-superficie)]/60 px-4 py-10 text-center text-sm text-[var(--pn-texto-suave)]">
            Selecciona un Sub Grupo para ver sus renglones con costos.
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════════ Vista móvil: navegación por pasos con migas de pan ════════════════ */
function NavegadorMovil(props: {
  selSG: string | null; setSelSG: (v: string) => void;
  selG: string | null; setSelG: (v: string) => void;
  selSG2: string | null; setSelSG2: (v: string) => void;
  sobreGrupos: SobreGrupo[]; grupos: Grupo[]; subGrupos: SubGrupo[]; renglones: Renglon[];
  sgActual?: SobreGrupo; gActual?: Grupo; sg2Actual?: SubGrupo;
  botonPrelim: React.ReactNode;
}) {
  const { selSG, setSelSG, selG, setSelG, selSG2, setSelSG2, sobreGrupos, grupos, subGrupos, renglones, sgActual, gActual, sg2Actual, botonPrelim } = props;

  // Paso actual: 0 = sobregrupos, 1 = grupos, 2 = subgrupos, 3 = renglones
  const paso = !selSG ? 0 : !selG ? 1 : !selSG2 ? 2 : 3;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-5">
      {/* Migas de pan con botón atrás (con wrap y truncado: nada se desborda en móvil) */}
      <div className="mb-3 flex items-start gap-2 text-sm">
        {paso > 0 && (
          <button
            onClick={() => (paso === 1 ? setSelSG("") : paso === 2 ? setSelG("") : setSelSG2(""))}
            className="shrink-0 rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-3 py-1.5 font-medium shadow-sm transition hover:bg-[var(--pn-superficie-2)]"
            aria-label="Volver al nivel anterior"
          >
            ← Atrás
          </button>
        )}
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-xs text-[var(--pn-texto-suave)]">
          {sgActual && (
            <span className="min-w-0 shrink truncate rounded-lg bg-[var(--pn-verde-100)] px-2 py-0.5 font-semibold text-[var(--pn-verde-900)] dark:bg-[var(--pn-codigo-fondo)] dark:text-[var(--pn-codigo-texto)]">
              {sgActual.codigo} {sgActual.descripcion}
            </span>
          )}
          {gActual && <span className="shrink-0">›</span>}
          {gActual && (
            <span className="min-w-0 shrink truncate rounded-lg bg-[var(--pn-verde-100)] px-2 py-0.5 font-semibold text-[var(--pn-verde-900)] dark:bg-[var(--pn-codigo-fondo)] dark:text-[var(--pn-codigo-texto)]">
              {gActual.codigo} {gActual.descripcion}
            </span>
          )}
          {sg2Actual && <span className="shrink-0">›</span>}
          {sg2Actual && (
            <span className="min-w-0 shrink truncate rounded-lg bg-[var(--pn-ambar-100)] px-2 py-0.5 font-semibold text-[#92400e] dark:bg-[#3a2c10] dark:text-[#fbbf24]">
              {sg2Actual.codigo} {sg2Actual.descripcion}
            </span>
          )}
        </div>
        {/* Preliminares de la sección seleccionada (texto normativo) */}
        {sgActual && botonPrelim}
      </div>

      {paso <= 2 && (
        <PanelLista
          titulo={paso === 0 ? "Sobre Grupo" : paso === 1 ? "Grupo" : "Sub Grupo"}
          filas={(paso === 0 ? sobreGrupos : paso === 1 ? grupos : subGrupos).map((x) => ({
            codigo: x.codigo,
            descripcion: x.descripcion,
          }))}
          seleccionado={paso === 0 ? selSG : paso === 1 ? selG : selSG2}
          onSeleccionar={paso === 0 ? setSelSG : paso === 1 ? setSelG : setSelSG2}
          placeholder="Selecciona una opción"
          compacto
        />
      )}

      {paso === 3 && (
        <div className="pn-glass mt-1 overflow-hidden rounded-2xl">
          <div className="pn-borde-top border-b border-[var(--pn-borde-suave)] px-4 py-2.5 text-sm font-bold text-[var(--pn-acento-texto)]">
            Renglones · {selSG2}
          </div>
          <TablaRenglones renglones={renglones} compacto />
        </div>
      )}
    </div>
  );
}

/* ════════════════ Piezas reutilizables ════════════════ */

/** Encabezado estándar de página con título y enlace a búsqueda. */
function EncabezadoSeccion({ titulo }: { titulo: string }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h1 className="text-xl font-extrabold tracking-tight">{titulo}</h1>
      <Link
        href={rutaInterna("/buscar")}
        className="rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-3 py-1.5 text-sm font-medium shadow-sm transition hover:bg-[var(--pn-superficie-2)]"
      >
        🔍 Buscar
      </Link>
    </div>
  );
}

/** Panel de lista de un nivel de la jerarquía (con selección resaltada). */
function PanelLista({
  titulo,
  filas,
  seleccionado,
  onSeleccionar,
  placeholder,
  deshabilitado,
  compacto,
  accion,
}: {
  titulo: string;
  filas: { codigo: string; descripcion: string }[];
  seleccionado: string | null;
  onSeleccionar: (codigo: string) => void;
  placeholder?: string;
  deshabilitado?: boolean;
  compacto?: boolean;
  accion?: React.ReactNode;
}) {
  return (
    <div
      className={`pn-glass overflow-hidden rounded-2xl transition-opacity ${
        deshabilitado ? "opacity-50" : ""
      }`}
    >
      <div className="pn-borde-top flex items-center justify-between gap-2 border-b border-[var(--pn-borde-suave)] px-3 py-2">
        <span className="text-sm font-bold text-[var(--pn-acento-texto)]">{titulo}</span>
        <span className="flex min-w-0 items-center gap-1.5">
          {accion}
          {filas.length > 0 && (
            <span className="pn-codigo shrink-0 rounded-full bg-[var(--pn-superficie-3)] px-2 py-0.5 text-[11px] font-bold text-[var(--pn-texto)]">
              {filas.length}
            </span>
          )}
        </span>
      </div>
      <div className={`pn-scroll overflow-y-auto ${compacto ? "max-h-[65dvh]" : "max-h-72"}`}>
        {filas.length === 0 ? (
          <div className="bg-[var(--pn-superficie)]/60 px-3 py-8 text-center text-xs text-[var(--pn-texto-suave)]">
            {placeholder ?? "Sin elementos"}
          </div>
        ) : (
          <ul className="bg-[var(--pn-superficie)]/60">
            {filas.map((f) => {
              const activo = f.codigo === seleccionado;
              return (
                <li key={f.codigo}>
                  <button
                    disabled={deshabilitado}
                    onClick={() => onSeleccionar(f.codigo)}
                    className={`group flex w-full items-start gap-2.5 border-l-[3px] px-3 py-2 text-left text-sm transition ${
                      activo
                        ? "pn-neon-suave border-[var(--pn-verde-600)] bg-[var(--pn-verde-100)]/70 font-semibold dark:bg-[var(--pn-codigo-fondo)]"
                        : "border-transparent hover:bg-[var(--pn-superficie-2)]"
                    }`}
                  >
                    <span className="pn-codigo pn-chip-codigo mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-bold">
                      {f.codigo}
                    </span>
                    <span className="min-w-0 leading-snug">{f.descripcion}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Tabla de renglones con las columnas del listado oficial (Código, Descripción, u/m, costos). */
export function TablaRenglones({ renglones, compacto }: { renglones: Renglon[]; compacto?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--pn-borde)] bg-[var(--pn-superficie)]/50 text-[11px] uppercase tracking-wide text-[var(--pn-texto-suave)]">
            <th className="px-3 py-2 font-semibold">Código</th>
            <th className="px-3 py-2 font-semibold">Descripción</th>
            <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">u/m</th>
            <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">C.D.</th>
            <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">MAT</th>
            <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">MO</th>
            <th className="whitespace-nowrap px-3 py-2 text-right font-semibold">EQ</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {renglones.length === 0 && (
            <tr>
              <td colSpan={8} className="bg-[var(--pn-superficie)]/60 px-4 py-10 text-center text-sm text-[var(--pn-texto-suave)]">
                Este Sub Grupo no tiene renglones en las secciones cargadas.
              </td>
            </tr>
          )}
          {renglones.map((r) => (
            <tr key={r.codigo} className="border-b border-[var(--pn-borde-suave)] bg-[var(--pn-superficie)]/60 transition last:border-0 hover:bg-[var(--pn-superficie-2)]">
              <td className="pn-codigo px-3 py-2 font-bold text-[var(--pn-acento-texto)]">{r.codigo}</td>
              <td className="px-3 py-2">
                {compacto ? (
                  r.descripcion
                ) : (
                  <span className="line-clamp-2">{r.descripcion}</span>
                )}
              </td>
              <td className="px-3 py-2 text-right">{r.unidad ?? "—"}</td>
              <td className="pn-codigo px-3 py-2 text-right font-semibold">{fmt(r.total)}</td>
              <td className="pn-codigo px-3 py-2 text-right text-[var(--pn-texto-suave)]">{fmt(r.mat)}</td>
              <td className="pn-codigo px-3 py-2 text-right text-[var(--pn-texto-suave)]">{fmt(r.mo)}</td>
              <td className="pn-codigo px-3 py-2 text-right text-[var(--pn-texto-suave)]">{fmt(r.eq)}</td>
              <td className="px-3 py-2 text-right">
                <Link
                  href={rutaInterna(`/renglon?codigo=${r.codigo}`)}
                  className="pn-neon inline-block rounded-lg bg-gradient-to-b from-[var(--pn-verde-700)] to-[var(--pn-verde-800)] px-2.5 py-1 text-xs font-bold text-white shadow-sm transition hover:from-[var(--pn-verde-800)] hover:to-[var(--pn-verde-900)]"
                >
                  Ver
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Formato monetario compacto (es-CU). */
function fmt(v: number | null): string {
  if (v == null) return "—";
  return v.toLocaleString("es-CU", { maximumFractionDigits: 2 });
}
