/**
 * Estado observable del motor — F-C.2.
 *
 * Generalización del estado de Control de Obra (getSyncStatus /
 * subscribeSync): online/offline, ops pendientes, sincronizando en curso,
 * marcas de último push/pull y último error. Sin DOM: quien conecta los
 * eventos del navegador (online/offline/visibility) es la app.
 */

export interface EstadoSync {
  online: boolean;
  pendientes: number;
  sincronizando: boolean;
  ultimoPush: number | null;
  ultimoPull: number | null;
  error: string | null;
}

export interface EstadoSyncObservable {
  /** Copia inmutable del estado actual. */
  obtener(): EstadoSync;
  /** Suscribe un listener; recibe el estado actual DE INMEDIATO.
   *  Devuelve la función de baja. */
  suscribir(fn: (s: EstadoSync) => void): () => void;
  /** Actualiza campos y notifica a todos los suscriptores. */
  actualizar(parcial: Partial<EstadoSync>): void;
}

/** Crea el estado compartido del motor de sincronización. */
export function crearEstadoSync(inicial: Partial<EstadoSync> = {}): EstadoSyncObservable {
  const estado: EstadoSync = {
    // En Node (SSR/tests) el navigator global existe pero sin onLine:
    // se asume en línea salvo señal explícita en contra.
    online: typeof navigator !== "undefined" ? navigator.onLine ?? true : true,
    pendientes: 0,
    sincronizando: false,
    ultimoPush: null,
    ultimoPull: null,
    error: null,
    ...inicial,
  };
  const listeners = new Set<(s: EstadoSync) => void>();

  return {
    obtener: () => ({ ...estado }),
    suscribir(fn) {
      listeners.add(fn);
      fn({ ...estado });
      return () => {
        listeners.delete(fn);
      };
    },
    actualizar(parcial) {
      Object.assign(estado, parcial);
      for (const listener of listeners) listener({ ...estado });
    },
  };
}
