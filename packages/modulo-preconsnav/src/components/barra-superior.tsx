"use client";
import { rutaInterna, BASE_RUTAS } from "../rutas"

/**
 * Barra superior de la app: marca, navegación principal e interruptor de modo oscuro.
 * Se oculta en la pantalla de bienvenida (que tiene su propia composición).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/** Suscripción a cambios del tema (localStorage 'pn-tema' + clase .dark del documento). */
const suscribirTema = (callback: () => void) => {
  window.addEventListener("pn-tema-cambiado", callback);
  return () => window.removeEventListener("pn-tema-cambiado", callback);
};

/** Lee el tema determinado por el usuario (o null si aún no se ha elegido). */
const leerTemaGuardado = () => localStorage.getItem("pn-tema");

/** Snapshot del servidor (SSR): sin localStorage, sin preferencia conocida. */
const temaServidor = () => null;

export default function BarraSuperior() {
  const ruta = usePathname();

  // Tema con useSyncExternalStore: sin setState síncrono en efectos ni flash.
  // 'pn-tema-cambiado' es un evento propio que dispara el propio toggle de abajo.
  const temaGuardado = useSyncExternalStore(suscribirTema, leerTemaGuardado, temaServidor);
  const [prefiereOscuroSistema, setPrefiereOscuroSistema] = useState(false);

  // Seguimiento de la preferencia del sistema (solo se suscribe, no toca localStorage)
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const actualizar = () => setPrefiereOscuroSistema(mq.matches);
    actualizar(); // primera sincronización
    mq.addEventListener("change", actualizar);
    return () => mq.removeEventListener("change", actualizar);
  }, []);

  const oscuro =
    temaGuardado === "oscuro" ||
    (temaGuardado === null && (temaGuardado !== undefined ? false : prefiereOscuroSistema));

  // Aplicar el tema resuelto al documento (efecto puro: solo manipula el DOM)
  useEffect(() => {
    document.documentElement.classList.toggle("dark", oscuro);
    if (temaGuardado !== null && temaGuardado !== undefined) {
      localStorage.setItem("pn-tema", temaGuardado); // mantiene persistido el valor leído
    }
  }, [oscuro, temaGuardado]);

  // Alternar tema: escribe localStorage y notifica a los suscriptores
  const alternarTema = useCallback(() => {
    const nuevo = document.documentElement.classList.contains("dark") ? "claro" : "oscuro";
    localStorage.setItem("pn-tema", nuevo);
    window.dispatchEvent(new Event("pn-tema-cambiado"));
  }, []);

  // En la bienvenida no se muestra (la pantalla de entrada es limpia)
  if (ruta === "/") return null;

  return (
    <header className="sticky top-0 z-40 pn-glass">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-4">
        {/* Marca */}
        <Link href={rutaInterna("/")} className="flex min-w-0 shrink items-center gap-2 font-extrabold tracking-tight">
          <span className="pn-anillo flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--pn-verde-600)] to-[var(--pn-verde-800)] text-base text-white">
            🏗️
          </span>
          <span className="hidden sm:inline">
            Precons
            <span className="bg-gradient-to-r from-[var(--pn-verde-600)] to-[var(--pn-verde-800)] bg-clip-text text-transparent dark:from-emerald-400 dark:to-emerald-600">
              Nav
            </span>
          </span>
        </Link>

        {/* Navegación principal (escritorio) */}
        <nav className="hidden items-center gap-1 text-sm font-medium sm:flex" aria-label="Principal">
          <Enlace href={rutaInterna("/navegar")} ruta={ruta}>Navegar</Enlace>
          <Enlace href={rutaInterna("/buscar")} ruta={ruta}>Buscar</Enlace>
          <Enlace href={rutaInterna("/novedades")} ruta={ruta}>Novedades</Enlace>
          <Enlace href={rutaInterna("/ajustes")} ruta={ruta}>Ajustes</Enlace>
        </nav>

        {/* Navegación móvil (iconos compactos) + interruptor de tema */}
        <div className="flex min-w-0 shrink items-center gap-0.5">
          {/* Volver al panel de la suite — solo montado en el shell
              (sesión 36): en la app raíz (BASE_RUTAS vacía) no existe
              ningún panel al que volver y el botón no se dibuja. */}
          {BASE_RUTAS !== "" && (
            <Link
              href="/panel"
              className="ml-0.5 mr-1.5 shrink-0 rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)]/60 px-2 py-1.5 text-sm shadow-sm transition hover:bg-[var(--pn-superficie-2)]"
              aria-label="Volver al panel de la suite"
              title="Volver al panel de la suite"
            >
              <span aria-hidden>🎛️</span>
              <span className="ml-1.5 hidden font-medium sm:inline">Panel</span>
            </Link>
          )}
          <nav className="flex shrink items-center gap-0.5 sm:hidden" aria-label="Principal móvil">
            <Enlace href={rutaInterna("/navegar")} ruta={ruta} icono>📂</Enlace>
            <Enlace href={rutaInterna("/buscar")} ruta={ruta} icono>🔍</Enlace>
            <Enlace href={rutaInterna("/novedades")} ruta={ruta} icono>📰</Enlace>
            <Enlace href={rutaInterna("/ajustes")} ruta={ruta} icono>⚙️</Enlace>
          </nav>
          <button
            onClick={alternarTema}
            // pn-interruptor-tema: se oculta dentro de Telegram (el tema lo manda Telegram)
            className="pn-interruptor-tema ml-0.5 shrink-0 rounded-xl border border-[var(--pn-borde)] bg-[var(--pn-superficie)]/60 px-2 py-1.5 text-sm shadow-sm transition hover:bg-[var(--pn-superficie-2)]"
            aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            title={oscuro ? "Modo claro" : "Modo oscuro"}
          >
            {oscuro ? "☀️" : "🌙"}
          </button>
        </div>
      </div>
    </header>
  );
}

/** Enlace de navegación con estado activo (versión texto o icono). */
function Enlace({
  href,
  ruta,
  children,
  icono,
}: {
  href: string;
  ruta: string;
  children: React.ReactNode;
  icono?: boolean;
}) {
  const activo = ruta === href || ruta.startsWith(href + "/");
  return (
    <Link
      href={href}
      className={`shrink-0 rounded-xl px-2 py-1.5 transition sm:px-3 ${
        activo
          ? "pn-neon-suave bg-gradient-to-b from-[var(--pn-verde-700)] to-[var(--pn-verde-800)] font-bold text-white shadow-sm"
          : "text-[var(--pn-texto-suave)] hover:bg-[var(--pn-superficie-2)] hover:text-[var(--pn-texto)]"
      } ${icono ? "text-base" : ""}`}
    >
      {children}
    </Link>
  );
}
