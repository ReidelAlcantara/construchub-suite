"use client";

/**
 * Pantalla "Ajustes": estado de la base local, versión, modo oscuro,
 * información de la fuente PRECONS III y enlaces del proyecto.
 */
import { useEffect, useState } from "react";
import { useBase } from "./proveedor-base";
import { contarBase, db } from "../lib/db";
import { LS_ULTIMA } from "../lib/sync";
import { VERSION_APP } from "../lib/version";

export function Ajustes() {
  const { versionBase } = useBase();
  const [conteos, setConteos] = useState<{ renglones: number; subGrupos: number; grupos: number; secciones: number } | null>(null);
  const [online, setOnline] = useState(true);
  // Sincronización por diffs (F2): verificación manual de novedades del servidor
  const [buscando, setBuscando] = useState(false);
  const [mensajeSync, setMensajeSync] = useState<string | null>(null);
  const [mensajeApp, setMensajeApp] = useState<string | null>(null);
  const [ultimaVerif, setUltimaVerif] = useState<number | null>(null);

  useEffect(() => {
    contarBase().then(setConteos).catch(() => setConteos(null));
    // Estado de conexión: solo se actualiza desde los eventos del navegador
    // (el chequeo inicial se hace en el propio handler, nunca síncrono en el efecto)
    const sincronizar = () => setOnline(navigator.onLine);
    const t = setTimeout(sincronizar, 0); // primer valor, diferido un tick
    window.addEventListener("online", sincronizar);
    window.addEventListener("offline", sincronizar);

    // Fecha de la última verificación de novedades (la escribe src/lib/sync.ts)
    const leerUltima = () => {
      const bruta = localStorage.getItem(LS_ULTIMA);
      setUltimaVerif(bruta ? Date.parse(bruta) : null);
    };
    leerUltima();

    // Resultado de la verificación manual (la ejecuta el <Sincronizador/>)
    const alVerificar = (ev: Event) => {
      setBuscando(false);
      leerUltima();
      const r = (ev as CustomEvent).detail;
      if (r.estado === "al-dia") setMensajeSync(`Tienes la última versión publicada (v${r.servidor}).`);
      else if (r.estado === "sin-conexion") setMensajeSync("No se pudo contactar el servidor. Se reintenta solo cuando haya red.");
      else if (r.estado === "invalida") setMensajeSync("El servidor respondió con datos inválidos; no se tocó la base local.");
      else if (r.estado === "sin-base") setMensajeSync("La base local está vacía; abre la app con red para instalarla.");
      else setMensajeSync(null); // "actualizada": el Sincronizador avisa y recarga
    };
    window.addEventListener("pn-verificado", alVerificar);
    // Resultado de la comprobación manual de la APP (la ejecuta el Vigía
    // de actualizaciones al recibir "pn-verificar-app"): sin novedades,
    // la app está al día (si hay versión nueva, se muestra el diálogo)
    const alComprobarApp = () => setMensajeApp(`App al día: tienes la última versión (v${VERSION_APP}).`);
    window.addEventListener("pn-app-al-dia", alComprobarApp);
    return () => {
      clearTimeout(t);
      window.removeEventListener("online", sincronizar);
      window.removeEventListener("offline", sincronizar);
      window.removeEventListener("pn-verificado", alVerificar);
      window.removeEventListener("pn-app-al-dia", alComprobarApp);
    };
  }, []);

  /** Dispara la verificación manual (base de datos + versión de la app). */
  const verificarNovedades = () => {
    setBuscando(true);
    setMensajeSync(null);
    setMensajeApp(null);
    window.dispatchEvent(new CustomEvent("pn-verificar")); // datos (Sincronizador)
    window.dispatchEvent(new CustomEvent("pn-verificar-app")); // app (Vigía)
    // Seguro: si el servidor no responde en 20 s, soltar el botón
    setTimeout(() => setBuscando(false), 20000);
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="text-xl font-extrabold tracking-tight">Ajustes</h1>

      {/* Estado de la base de datos local */}
      <section className="pn-glass pn-borde-top mt-5 rounded-2xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--pn-texto-suave)]">Base de datos PRECONS III</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <Fila etiqueta="Versión de la base" valor={versionBase ? `v${versionBase}` : "—"} />
          <Fila etiqueta="Versión de la app" valor={`v${VERSION_APP}`} />
          <Fila etiqueta="Renglones instalados" valor={conteos ? conteos.renglones.toLocaleString("es-CU") : "…"} />
          <Fila etiqueta="Sub grupos" valor={conteos ? conteos.subGrupos.toLocaleString("es-CU") : "…"} />
          <Fila etiqueta="Grupos" valor={conteos ? conteos.grupos.toLocaleString("es-CU") : "…"} />
          <Fila etiqueta="Secciones cargadas" valor={conteos ? `${conteos.secciones} secciones (PRECONS III)` : "…"} />
          <Fila
            etiqueta="Conexión"
            valor={online ? "🟢 En línea" : "🔴 Sin conexión (la app funciona igual)"}
          />
          <Fila etiqueta="Almacenamiento" valor="Local en el dispositivo (IndexedDB)" />
          <Fila etiqueta="Preliminares" valor="Texto normativo de la sección (en Navegar y en la ficha)" />
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={verificarNovedades}
            disabled={buscando}
            className="pn-neon shrink-0 rounded-xl bg-gradient-to-b from-[var(--pn-verde-700)] to-[var(--pn-verde-800)] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:from-[var(--pn-verde-800)] hover:to-[var(--pn-verde-900)] disabled:opacity-60"
          >
            {buscando ? "Buscando…" : "Buscar actualizaciones"}
          </button>
          <div className="min-w-0 flex-1 space-y-1 text-xs text-[var(--pn-texto-suave)]">
            {mensajeSync && <p>{mensajeSync}</p>}
            {mensajeApp && <p>{mensajeApp}</p>}
            {!mensajeSync && !mensajeApp && (
              <p>
                {ultimaVerif
                  ? `Última verificación: ${haceRato(ultimaVerif)} · se comprueba sola al abrir con red`
                  : "La base y la app se comprueban solas al abrir con red"}
              </p>
            )}
          </div>
        </div>
        <p className="mt-4 rounded-xl bg-[var(--pn-verde-100)]/70 p-3 text-xs leading-relaxed text-[var(--pn-verde-900)] dark:bg-[var(--pn-codigo-fondo)] dark:text-[var(--pn-codigo-texto)]">
          Los datos se guardan una sola vez en tu dispositivo: después la app funciona sin internet.
          Cuando haya red y se publique una nueva versión de la base, se descargará solo lo que cambió.
        </p>
      </section>

      {/* Fuente de los datos */}
      <section className="pn-glass mt-4 rounded-2xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--pn-texto-suave)]">Fuente de los datos</h2>
        <p className="mt-2 text-sm leading-relaxed">
          Listas de Costos de Renglones Constructivos del <b>PRECONS III</b> (Sistema de Precios de
          Construcción y Montaje), Resolución 173/2025 del Ministerio de la Construcción, República
          de Cuba, 2025. Incluye las <b>39 secciones publicadas</b> hasta la fecha: movimiento de tierra, cimentaciones
          especiales, ladrillos y paneles, hormigón fundido in situ, izaje, madera, carpintería en
          blanco, acero, construcciones de taller metálicas, transporte vertical, aislamientos,
          cubiertas, revestimientos, pisos, conductos tecnológicos y recubrimientos metálicos,
          conductos exteriores e interiores, otros conductos tecnológicos, equipos estáticos y
          dinámicos, montaje de muebles y equipos institucionales, viales, pintura, reverbería,
          equipos básicos eléctricos, equipos complementarios eléctricos y de instrumentación,
          canalizaciones y soportes, cables eléctricos, conexiones y terminaciones, barras de
          acero para refuerzo, encofrados y falsas obras, áreas verdes, aire acondicionado,
          trabajos de reparación de la industria del níquel, vías y puentes
          ferroviarios, planta exterior, telecomunicaciones, planta exterior
          de radiocomunicaciones y cable coaxial.
        </p>
        <p className="mt-2 text-sm leading-relaxed">
          Los <b>preliminares</b> de cada sección (campo de aplicación, conceptos considerados y
          forma de medición) provienen del documento <b>Preliminares PRECONS III 2025</b> del MICONS,
          incluido dentro de la app. La sección 07 no trae preliminares en ese documento.
        </p>
      </section>

      {/* Acerca de */}
      <section className="pn-glass mt-4 rounded-2xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--pn-texto-suave)]">Acerca de PreconsNav</h2>
        <p className="mt-2 text-sm">
          PreconsNav v{VERSION_APP} — proyecto de código abierto para los presupuestistas cubanos.
        </p>
        <p className="mt-1 text-xs text-[var(--pn-texto-suave)]">
          Desarrollado por Reidel Alcantara Castellano (orquestador) y GLM 5.3 (agente de desarrollo, z.ai).
          Instaladores de escritorio: github.com/ReidelAlcantara/preconsnav-releases
        </p>
      </section>
    </div>
  );
}

/** Fila etiqueta-valor de las listas de ajustes. */
function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-dashed border-[var(--pn-borde)] pb-1.5 last:border-0">
      <dt className="text-[var(--pn-texto-suave)]">{etiqueta}</dt>
      <dd className="font-semibold">{valor}</dd>
    </div>
  );
}

/** Tiempo transcurrido en texto corto ("hace 5 min", "hace 3 h"). */
function haceRato(ms: number): string {
  const min = Math.round((Date.now() - ms) / 60000);
  if (min < 1) return "hace un instante";
  if (min < 60) return `hace ${min} min`;
  return `hace ${Math.round(min / 60)} h`;
}
