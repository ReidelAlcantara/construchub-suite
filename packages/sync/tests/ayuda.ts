/**
 * Adaptadores EN MEMORIA de los puertos del motor — F-C.2.
 *
 * Son los dobles de prueba: replican las consultas que Control de Obra
 * hace sobre Dexie (syncOps/syncState) y las respuestas de su servidor
 * (/api/sync/push), con la MISMA semántica, para que los tests del motor
 * ejerciten las reglas de producción sin navegador ni red.
 */

import type { DifSync } from "@suite/precons-datos";
import type { PuertoCatalogo } from "../src/catalogo";
import type { PuertoCola, PuertoPush } from "../src/cola";
import type { ResultadoOp, SyncOpBase } from "../src/tipos";
import { MAX_INTENTOS } from "../src/cola";

/** Fábrica de ops con opId determinista para los asserts. */
export function op(
  sobre: Partial<SyncOpBase> & Pick<SyncOpBase, "opId" | "entity" | "action">,
): SyncOpBase {
  return {
    entityId: `id-${sobre.opId}`,
    data: {},
    queuedAt: 1_000,
    status: "pending",
    attempts: 0,
    ...sobre,
  };
}

/** Cola en memoria — las consultas de Dexie de Control de Obra (engine.ts). */
export class ColaEnMemoria implements PuertoCola {
  ops: SyncOpBase[] = [];
  /** Llamadas recibidas por método, para verificar el flujo del motor. */
  llamadas: string[] = [];

  constructor(ops: SyncOpBase[] = []) {
    this.ops = ops.map((o) => ({ ...o }));
  }

  private indice(opId: string) {
    return this.ops.findIndex((o) => o.opId === opId);
  }

  async trabadas(): Promise<SyncOpBase[]> {
    this.llamadas.push("trabadas");
    return this.ops.filter((o) => o.status === "syncing").map((o) => ({ ...o }));
  }

  async reencolar(ops: SyncOpBase[]): Promise<void> {
    this.llamadas.push(`reencolar(${ops.length})`);
    for (const o of ops) {
      const i = this.indice(o.opId);
      if (i >= 0) this.ops[i] = { ...o, status: "pending" };
    }
  }

  async pendientes(limite: number): Promise<SyncOpBase[]> {
    this.llamadas.push("pendientes");
    return this.ops
      .filter((o) => (o.status === "pending" || o.status === "failed") && o.attempts < MAX_INTENTOS)
      .slice(0, limite)
      .map((o) => ({ ...o }));
  }

  async marcarSincronizando(ops: SyncOpBase[]): Promise<void> {
    this.llamadas.push("marcarSincronizando");
    for (const o of ops) {
      const i = this.indice(o.opId);
      if (i >= 0) this.ops[i] = { ...o, status: "syncing" };
    }
  }

  async borrar(opIds: string[]): Promise<void> {
    this.llamadas.push(`borrar(${opIds.length})`);
    this.ops = this.ops.filter((o) => !opIds.includes(o.opId));
  }

  async marcarFallidas(ops: SyncOpBase[]): Promise<void> {
    this.llamadas.push(`marcarFallidas(${ops.length})`);
    for (const o of ops) {
      const i = this.indice(o.opId);
      if (i >= 0) this.ops[i] = { ...o };
    }
  }

  async purgarMuertas(maxIntentos: number): Promise<number> {
    this.llamadas.push("purgarMuertas");
    const antes = this.ops.length;
    this.ops = this.ops.filter(
      (o) => !(o.status === "failed" && o.attempts >= maxIntentos),
    );
    return antes - this.ops.length;
  }

  porOpId(opId: string) {
    return this.ops.find((o) => o.opId === opId);
  }
}

/** Transporte de push simulado — registra lo recibido y responde lo programado. */
export class PushSimulado implements PuertoPush {
  enviadas: SyncOpBase[][] = [];

  constructor(
    private responder: (ops: SyncOpBase[]) => { resultados: ResultadoOp[] } | Promise<{ resultados: ResultadoOp[] }> =
      (ops) => ({ resultados: ops.map((o) => ({ opId: o.opId, status: "applied" })) }),
  ) {}

  async enviar(ops: SyncOpBase[]): Promise<{ resultados: ResultadoOp[] }> {
    this.enviadas.push(ops.map((o) => ({ ...o })));
    return this.responder(ops);
  }
}

/** Catálogo simulado — versionLocal/obtenerMeta/obtenerDif/aplicarDif. */
export class CatalogoSimulado implements PuertoCatalogo {
  aplicados: DifSync[] = [];
  versionLocalValor: number | null;
  metaValor: { versionBase: number } | Error;
  difValor: unknown | Error;

  constructor(config: {
    versionLocal?: number | null;
    meta?: { versionBase: number } | Error;
    dif?: unknown | Error;
  } = {}) {
    // null es válido (base vacía): solo el undefined cae al default
    this.versionLocalValor = config.versionLocal === undefined ? 39 : config.versionLocal;
    this.metaValor = config.meta ?? { versionBase: 40 };
    this.difValor = config.dif ?? DIF_VALIDO;
  }

  async versionLocal(): Promise<number | null> {
    return this.versionLocalValor;
  }

  async obtenerMeta(): Promise<{ versionBase: number }> {
    if (this.metaValor instanceof Error) throw this.metaValor;
    return this.metaValor;
  }

  async obtenerDif(_desde: number): Promise<unknown> {
    if (this.difValor instanceof Error) throw this.difValor;
    return this.difValor;
  }

  async aplicarDif(dif: DifSync): Promise<void> {
    this.aplicados.push(dif);
  }
}

/** Diff bien formado de prueba (renglón nuevo + una baja). */
export const DIF_VALIDO: DifSync = {
  versionBase: 40,
  fecha: "2026-12-11T12:00:00.000Z",
  upserts: {
    sobreGrupos: [],
    grupos: [],
    subGrupos: [],
    renglones: [
      {
        codigo: "012102",
        descripcion: "RELLENO Y COMPACTACIÓN",
        unidad: "m3",
        subGrupoId: "0121",
        total: 88.8,
        sinMat: 88.8,
        mat: 0,
        mo: 40,
        eq: 48.8,
        peso: 0,
      },
    ],
  },
  borrados: {
    sobreGrupos: [],
    grupos: [],
    subGrupos: [],
    renglones: ["011112"],
  },
};
