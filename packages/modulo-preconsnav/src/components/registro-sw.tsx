"use client";

/**
 * Registro del Service Worker (PWA instalable + funcionamiento offline).
 * Solo se registra en producción y en navegadores compatibles.
 */
import { useEffect } from "react";

export default function RegistroSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return; // en dev no interfiere con HMR
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sin SW la app sigue funcionando (solo pierde caché offline de estáticos)
    });
  }, []);
  return null;
}
