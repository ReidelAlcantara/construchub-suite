"use client";

/**
 * Registro del Service Worker (PWA instalable + funcionamiento offline).
 * Solo se registra en producción, en navegadores compatibles y SOLO en el
 * despliegue que posee la app (base vacía, apps/preconsnav): montado en un
 * huésped (/precons del shell) no hay SW propio y el registro apuntaría
 * al scope del huésped (bug de producción F-D.5(a): registro muerto).
 */
import { useEffect } from "react";
import { BASE_RUTAS, rutaInterna } from "../rutas";

export default function RegistroSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return; // en dev no interfiere con HMR
    if (BASE_RUTAS) return; // montado en un huésped: sin SW propio
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(rutaInterna("/sw.js")).catch(() => {
      // Sin SW la app sigue funcionando (solo pierde caché offline de estáticos)
    });
  }, []);
  return null;
}
