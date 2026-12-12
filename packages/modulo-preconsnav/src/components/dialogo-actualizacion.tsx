"use client";

/**
 * Vigía de actualizaciones de la APP (Sección 12) — el diálogo moderno e
 * informativo de "hay una nueva versión".
 *
 * Comprueba al abrir (con un retardo suave para no competir con la carga de
 * la base), al recuperar la conexión, cada hora y con el botón de Ajustes
 * (evento "pn-verificar-app"). En el escritorio, además, el chequeo
 * silencioso de Tauri al arrancar anuncia por evento.
 *
 * El diálogo (vidrio + neón, como toda la app) muestra versión, fecha y las
 * novedades reales de esa versión (viñetas del CHANGELOG). Al presionar
 * "Actualizar ahora" la app CARGA LA NUEVA VERSIÓN: la web recarga (el
 * service worker va red-primero en la navegación) y el escritorio descarga
 * el instalador firmado con barra de progreso, lo instala y se reinicia.
 * "Más tarde" pospone la notificación de ESA versión (no vuelve a molestar
 * hasta la siguiente).
 */
import { useCallback, useEffect, useState } from "react";
import { VERSION_APP } from "../lib/version";
import {
  comprobarActualizacionApp,
  enEscritorio,
  instalarActualizacionApp,
  type ActualizacionApp,
} from "../lib/actualizacion";

/** localStorage: versión pospuesta por el usuario ("no volver a avisar"). */
const LS_POSPUESTA = "pn-act-pospuesta";

type Fase = "preguntando" | "descargando" | "instalando" | "error";

export function VigiaActualizacion() {
  const [actualizacion, setActualizacion] = useState<ActualizacionApp | null>(null);
  const [fase, setFase] = useState<Fase>("preguntando");
  const [progreso, setProgreso] = useState({ recibidos: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);

  /** Comprueba (manual = desde el botón de Ajustes: ignora lo pospuesto). */
  const comprobar = useCallback(async (manual: boolean) => {
    const encontrada = await comprobarActualizacionApp();
    if (!encontrada) {
      if (manual) window.dispatchEvent(new CustomEvent("pn-app-al-dia"));
      return;
    }
    // El demo (?probar-actualizacion) salta la posposición: siempre se ve
    const esDemo = new URLSearchParams(window.location.search).has("probar-actualizacion");
    const pospuesta = localStorage.getItem(LS_POSPUESTA);
    if (manual || esDemo || pospuesta !== encontrada.version) setActualizacion(encontrada);
  }, []);

  // Ciclo de comprobaciones: arranque (retardado), red recuperada, cada hora
  useEffect(() => {
    const arranque = setTimeout(() => comprobar(false), 2500);
    const alOnline = () => comprobar(false);
    const manual = () => comprobar(true);
    const cadaHora = setInterval(() => comprobar(false), 60 * 60 * 1000);
    window.addEventListener("online", alOnline);
    window.addEventListener("pn-verificar-app", manual);
    return () => {
      clearTimeout(arranque);
      clearInterval(cadaHora);
      window.removeEventListener("online", alOnline);
      window.removeEventListener("pn-verificar-app", manual);
    };
  }, [comprobar]);

  // Escritorio: el chequeo silencioso de Tauri (al arrancar) anuncia aquí
  useEffect(() => {
    if (!enEscritorio()) return;
    let desus: (() => void) | undefined;
    let vivo = true;
    (async () => {
      const { listen } = await import("@tauri-apps/api/event");
      const d = await listen<{ version: string; notas: string; fecha: string }>(
        "pn-actualizacion-disponible",
        (e) => {
          const pospuesta = localStorage.getItem(LS_POSPUESTA);
          if (pospuesta === e.payload.version) return;
          setActualizacion({
            version: e.payload.version,
            notas: e.payload.notas.split("\n").filter(Boolean),
            fecha: e.payload.fecha.split(" ")[0],
          });
        },
      );
      if (!vivo) d();
      else desus = d;
    })().catch(() => {}); // sin red/manifiesto: silencio
    return () => {
      vivo = false;
      desus?.();
    };
  }, []);

  const posponer = useCallback(() => {
    if (actualizacion) localStorage.setItem(LS_POSPUESTA, actualizacion.version);
    setActualizacion(null);
    setFase("preguntando");
    setError(null);
  }, [actualizacion]);

  const instalar = useCallback(async () => {
    setError(null);
    setFase("descargando");
    setProgreso({ recibidos: 0, total: 0 });
    try {
      await instalarActualizacionApp({
        onProgreso: (recibidos, total) => setProgreso({ recibidos, total }),
        onInstalando: () => setFase("instalando"),
      });
      // Web: instalarActualizacionApp ya recargó. Escritorio: el reinicio
      // lo hace Rust; si el invoke volvió, recargamos por si acaso.
      setFase("instalando");
      setTimeout(() => location.reload(), 1500);
    } catch (e) {
      setFase("error");
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  // Cerrar con Escape = "Más tarde" (diálogo modal informativo)
  useEffect(() => {
    if (!actualizacion) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && posponer();
    window.addEventListener("keydown", tecla);
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = previo;
    };
  }, [actualizacion, posponer]);

  if (!actualizacion) return null;

  const mb = (n: number) => (n > 0 ? (n / 1048576).toFixed(1) : "0");
  const pct = progreso.total > 0 ? Math.min(100, (progreso.recibidos / progreso.total) * 100) : null;
  const notas = actualizacion.notas.slice(0, 6);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-label={`Nueva versión ${actualizacion.version} de PreconsNav disponible`}
    >
      <div className="pn-glass pn-entrar pn-sombra-alta w-full max-w-md overflow-hidden rounded-3xl ring-1 ring-[var(--pn-verde-600)]/25">
        {/* Cabecera */}
        <div className="pn-borde-top flex items-center gap-4 border-b border-[var(--pn-borde-suave)] px-6 py-5">
          <div className="relative shrink-0">
            <span className="pointer-events-none absolute -inset-2 rounded-2xl bg-emerald-500/25 blur-lg" />
            <div className="pn-anillo relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--pn-verde-600)] to-[var(--pn-verde-900)] text-2xl">
              🚀
            </div>
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold tracking-tight">Nueva versión disponible</h2>
            <p className="mt-0.5 text-xs text-[var(--pn-texto-suave)]">
              <span className="pn-codigo font-bold text-[var(--pn-acento-texto)]">v{actualizacion.version}</span>
              {actualizacion.fecha && ` · ${actualizacion.fecha}`} · tienes la v{VERSION_APP}
            </p>
          </div>
        </div>

        {/* Novedades de la versión (viñetas del CHANGELOG) */}
        <div className="pn-scroll max-h-[45dvh] overflow-y-auto px-6 py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--pn-texto-suave)]">
            Novedades de esta versión
          </p>
          <ul className="mt-2 space-y-2">
            {notas.map((n, i) => (
              <li key={i} className="flex items-start gap-2 text-sm leading-relaxed">
                <span className="mt-0.5 shrink-0 font-bold text-[var(--pn-acento-texto)]">▸</span>
                <span className="min-w-0 line-clamp-3">{n}</span>
              </li>
            ))}
            {actualizacion.notas.length > notas.length && (
              <li className="text-xs text-[var(--pn-texto-suave)]">
                … y {actualizacion.notas.length - notas.length} novedades más: mira la pantalla Novedades.
              </li>
            )}
          </ul>
        </div>

        {/* Acciones / progreso / error */}
        <div className="border-t border-[var(--pn-borde-suave)] px-6 py-4">
          {fase === "preguntando" && (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                onClick={posponer}
                className="rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:bg-[var(--pn-superficie-2)]"
              >
                Más tarde
              </button>
              <button
                onClick={instalar}
                autoFocus
                className="pn-neon rounded-xl bg-gradient-to-b from-[var(--pn-verde-700)] to-[var(--pn-verde-800)] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:from-[var(--pn-verde-800)] hover:to-[var(--pn-verde-900)]"
              >
                ⬇ Actualizar ahora
              </button>
            </div>
          )}

          {fase === "descargando" && (
            <div aria-live="polite">
              <div className="flex items-center justify-between text-xs text-[var(--pn-texto-suave)]">
                <span className="font-semibold">Descargando la actualización…</span>
                {pct !== null ? <span>{pct.toFixed(0)}%</span> : <span>conectando…</span>}
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--pn-superficie-3)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--pn-verde-600)] to-emerald-400 transition-[width] duration-300"
                  style={{ width: pct !== null ? `${pct}%` : "8%" }}
                />
              </div>
              {progreso.total > 0 && (
                <p className="pn-codigo mt-1.5 text-[11px] text-[var(--pn-texto-suave)]">
                  {mb(progreso.recibidos)} de {mb(progreso.total)} MB
                </p>
              )}
            </div>
          )}

          {fase === "instalando" && (
            <p className="flex items-center gap-3 text-sm" aria-live="polite">
              <span className="pn-rotor inline-block h-4 w-4 rounded-full border-2 border-[var(--pn-verde-600)] border-t-transparent" />
              Instalando y reiniciando la app…
            </p>
          )}

          {fase === "error" && (
            <div>
              <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/80 dark:text-red-200">
                {error ?? "No se pudo instalar la actualización."} Puedes reintentar o descargar el
                instalador desde el repo de releases.
              </p>
              <div className="mt-3 flex items-center justify-end gap-3">
                <button
                  onClick={posponer}
                  className="rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)] px-4 py-2 text-sm font-semibold shadow-sm transition hover:bg-[var(--pn-superficie-2)]"
                >
                  Más tarde
                </button>
                <button
                  onClick={instalar}
                  className="pn-neon rounded-xl bg-gradient-to-b from-[var(--pn-verde-700)] to-[var(--pn-verde-800)] px-5 py-2 text-sm font-bold text-white shadow-sm"
                >
                  Reintentar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
