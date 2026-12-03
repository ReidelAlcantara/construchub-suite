"use client";

/**
 * Pantalla "Ajustes": estado de la base local, versión, modo oscuro,
 * información de la fuente PRECONS III y enlaces del proyecto.
 */
import { useEffect, useState } from "react";
import { useBase } from "./proveedor-base";
import { contarBase, db } from "@/lib/db";

export function Ajustes() {
  const { versionBase } = useBase();
  const [conteos, setConteos] = useState<{ renglones: number; subGrupos: number; grupos: number; secciones: number } | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    contarBase().then(setConteos).catch(() => setConteos(null));
    // Estado de conexión: solo se actualiza desde los eventos del navegador
    // (el chequeo inicial se hace en el propio handler, nunca síncrono en el efecto)
    const sincronizar = () => setOnline(navigator.onLine);
    const t = setTimeout(sincronizar, 0); // primer valor, diferido un tick
    window.addEventListener("online", sincronizar);
    window.addEventListener("offline", sincronizar);
    return () => {
      clearTimeout(t);
      window.removeEventListener("online", sincronizar);
      window.removeEventListener("offline", sincronizar);
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="text-xl font-extrabold tracking-tight">Ajustes</h1>

      {/* Estado de la base de datos local */}
      <section className="pn-glass pn-borde-top mt-5 rounded-2xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--pn-texto-suave)]">Base de datos PRECONS III</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <Fila etiqueta="Versión de la base" valor={versionBase ? `v${versionBase}` : "—"} />
          <Fila etiqueta="Renglones instalados" valor={conteos ? conteos.renglones.toLocaleString("es-CU") : "…"} />
          <Fila etiqueta="Sub grupos" valor={conteos ? conteos.subGrupos.toLocaleString("es-CU") : "…"} />
          <Fila etiqueta="Grupos" valor={conteos ? conteos.grupos.toLocaleString("es-CU") : "…"} />
          <Fila etiqueta="Secciones cargadas" valor={conteos ? `${conteos.secciones} secciones (PRECONS III)` : "…"} />
          <Fila
            etiqueta="Conexión"
            valor={online ? "🟢 En línea" : "🔴 Sin conexión (la app funciona igual)"}
          />
          <Fila etiqueta="Almacenamiento" valor="Local en el dispositivo (IndexedDB)" />
        </dl>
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
      </section>

      {/* Acerca de */}
      <section className="pn-glass mt-4 rounded-2xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--pn-texto-suave)]">Acerca de PreconsNav</h2>
        <p className="mt-2 text-sm">
          PreconsNav v0.8.0 — proyecto de código abierto para los presupuestistas cubanos.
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
