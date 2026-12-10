"use client";

/**
 * Puente con Telegram Mini Apps (F4) — adapta la MISMA app web para correr
 * dentro de Telegram sin duplicar código (ADR-001: una sola base de código).
 *
 * Fuera de Telegram este componente no hace absolutamente nada (la web queda
 * intacta). OJO: el SDK oficial se ejecuta en CUALQUIER web que lo cargue y
 * crea window.Telegram.WebApp igual — pero fuera de Telegram reporta
 * platform "unknown" (y colorScheme "light"): por eso el puente solo actúa
 * cuando la plataforma es real ('tdesktop', 'android', 'ios', 'web'…).
 * Sin esta guarda, el SDK "vacío" pisaría el tema del usuario en la web
 * (bug corregido en la Sección 11).
 *
 * Dentro de Telegram de verdad:
 *
 *   - ready() + expand(): quita la pantalla de carga de Telegram y usa toda
 *     la altura disponible.
 *   - disableVerticalSwipes(): evita el cierre accidental al deslizar.
 *   - El tema claro/oscuro SIGUE al tema del usuario de Telegram (reusa el
 *     mecanismo propio: localStorage 'pn-tema' + evento 'pn-tema-cambiado'),
 *     pero el interruptor propio sigue visible: el usuario manda.
 *   - Botón "atrás" nativo de Telegram: visible en todas las pantallas menos
 *     la bienvenida; vuelve a la pantalla anterior del historial.
 *
 * La autenticación (initData) no se usa: la fase 1 de PreconsNav es consulta
 * anónima (ADR-004: sin datos personales).
 */
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/** Tipos mínimos del SDK de Telegram que usa este puente. */
interface WebAppTelegram {
  ready: () => void;
  expand: () => void;
  disableVerticalSwipes?: () => void; // opcional según versión del cliente
  platform: string; // 'tdesktop'/'android'/'ios'/'web'… dentro; 'unknown' fuera
  colorScheme: "light" | "dark";
  onEvent: (evento: string, cb: () => void) => void;
  offEvent: (evento: string, cb: () => void) => void;
  BackButton: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: WebAppTelegram };
  }
}

/** ¿Estamos DENTRO de Telegram? El SDK existe en cualquier web; fuera de
 *  Telegram su platform es "unknown" y no debe activar nada. */
function dentroDeTelegram(): boolean {
  const tg = window.Telegram?.WebApp;
  return Boolean(tg?.platform) && tg!.platform !== "unknown";
}

export default function PuenteTelegram() {
  const ruta = usePathname();
  const router = useRouter();

  // Adaptación única al entrar (solo dentro de Telegram de verdad)
  useEffect(() => {
    if (!dentroDeTelegram()) return; // web normal: nada que hacer

    const tg = window.Telegram!.WebApp!;
    document.documentElement.dataset.tg = "1"; // marca para CSS (ver globals.css)

    document.documentElement.dataset.tg = "1"; // marca para CSS (ver globals.css)
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();

    // El tema de la app sigue al del usuario de Telegram
    const aplicarTemaTelegram = () => {
      localStorage.setItem("pn-tema", tg.colorScheme === "dark" ? "oscuro" : "claro");
      window.dispatchEvent(new Event("pn-tema-cambiado"));
    };
    aplicarTemaTelegram();
    tg.onEvent("themeChanged", aplicarTemaTelegram);
    return () => tg.offEvent("themeChanged", aplicarTemaTelegram);
  }, []);

  // Botón "atrás" nativo: visible fuera de la bienvenida (solo en Telegram)
  useEffect(() => {
    if (!dentroDeTelegram()) return;
    const tg = window.Telegram!.WebApp!;
    const atras = () => router.back();
    if (ruta === "/") {
      tg.BackButton.hide();
    } else {
      tg.BackButton.show();
      tg.BackButton.onClick(atras);
    }
    return () => tg.BackButton.offClick(atras);
  }, [ruta, router]);

  return null;
}
