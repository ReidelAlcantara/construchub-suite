/**
 * Disparadores automáticos de sincronización — F-C.2.
 *
 * Generalización del iniciarAutoSync de Control de Obra: sincroniza al
 * arrancar, cada intervalo (60 s por defecto), al volver la conexión y al
 * volver a la pestaña. Con guards de plataforma: sin window/document
 * (Node, tests, SSR) queda solo el intervalo. El estado online/offline
 * lo posee la app vía crearEstadoSync — esto SOLO dispara sincronizar.
 */

export interface OpcionesAutoSync {
  /** La rutina a disparar (push+pull, o verificarYAplicar). */
  sincronizar(): void | Promise<void>;
  /** Cadencia del chequeo periódico (60 s por defecto). */
  intervaloMs?: number;
}

/**
 * Registra los disparadores y sincroniza una vez al arrancar. Devuelve
 * la función de parada (logout / desmontaje de la app).
 */
export function iniciarAutoSync({
  sincronizar,
  intervaloMs = 60_000,
}: OpcionesAutoSync): () => void {
  const enLinea = () =>
    typeof navigator !== "undefined" ? navigator.onLine ?? true : true;

  const limpiezas: (() => void)[] = [];

  // Chequeo periódico conservador (solo si hay conexión).
  const timer = setInterval(() => {
    if (enLinea()) void sincronizar();
  }, intervaloMs);
  limpiezas.push(() => clearInterval(timer));

  if (typeof window !== "undefined") {
    const alConectar = () => void sincronizar();
    window.addEventListener("online", alConectar);
    limpiezas.push(() => window.removeEventListener("online", alConectar));
  }

  if (typeof document !== "undefined") {
    const alVolverAVer = () => {
      if (document.visibilityState === "visible") void sincronizar();
    };
    document.addEventListener("visibilitychange", alVolverAVer);
    limpiezas.push(() => document.removeEventListener("visibilitychange", alVolverAVer));
  }

  // Arranque: primer ciclo inmediato.
  void sincronizar();

  return () => {
    for (const limpiar of limpiezas) limpiar();
  };
}
