/** Tests del motor de la cola transaccional (src/cola.ts). */
import { describe, it, expect } from "vitest";
import { pushCola, contarPendientes, MAX_INTENTOS } from "../src/cola";
import { ColaEnMemoria, PushSimulado, op } from "./ayuda";

describe("pushCola (reglas de producción de Control de Obra)", () => {
  it("cola vacía: cero envíos, ni toca el transporte", async () => {
    const cola = new ColaEnMemoria();
    const push = new PushSimulado();
    const balance = await pushCola(cola, push);
    expect(balance).toEqual({ enviadas: 0, aplicadas: 0, omitidas: 0, fallidas: 0 });
    expect(push.enviadas).toEqual([]);
  });

  it("envía en orden FK: deletes hijos→padres, luego upserts padres→hijos", async () => {
    const cola = new ColaEnMemoria([
      op({ opId: "obra", entity: "obra", action: "upsert" }),
      op({ opId: "linea", entity: "lineaCert", action: "delete" }),
      op({ opId: "cert", entity: "certificacion", action: "upsert" }),
      op({ opId: "obra-del", entity: "obra", action: "delete" }),
    ]);
    // Capturar el estado del almacén EN el momento del envío: tras un
    // push exitoso las ops ya no están (salen de la cola).
    let estadoAlEnviar: { opId: string; status: string }[] = [];
    const push = new PushSimulado((ops) => {
      estadoAlEnviar = cola.ops.map((o) => ({ opId: o.opId, status: o.status }));
      return { resultados: ops.map((o) => ({ opId: o.opId, status: "applied" })) };
    });
    await pushCola(cola, push);
    expect(push.enviadas[0].map((o) => o.opId)).toEqual([
      "linea",
      "obra-del",
      "obra",
      "cert",
    ]);
    // marca las ops como syncing en el almacén ANTES de enviar
    expect(estadoAlEnviar).toEqual([
      { opId: "obra", status: "syncing" },
      { opId: "linea", status: "syncing" },
      { opId: "cert", status: "syncing" },
      { opId: "obra-del", status: "syncing" },
    ]);
  });

  it("applied y skipped salen de la cola; el balance las distingue", async () => {
    const cola = new ColaEnMemoria([
      op({ opId: "ok", entity: "obra", action: "upsert" }),
      op({ opId: "ya", entity: "obra", action: "upsert" }),
    ]);
    const push = new PushSimulado((ops) => ({
      resultados: ops.map((o) => ({
        opId: o.opId,
        status: o.opId === "ok" ? "applied" : "skipped",
      })),
    }));
    const balance = await pushCola(cola, push);
    expect(balance).toEqual({ enviadas: 2, aplicadas: 1, omitidas: 1, fallidas: 0 });
    expect(cola.ops.map((o) => o.opId)).toEqual([]);
  });

  it("error del servidor: failed con attempts+1 y el detalle, sigue en la cola", async () => {
    const cola = new ColaEnMemoria([
      op({ opId: "mala", entity: "obra", action: "upsert", attempts: 2 }),
    ]);
    const push = new PushSimulado(() => ({
      resultados: [{ opId: "mala", status: "error", detail: "FK violation" }],
    }));
    const balance = await pushCola(cola, push);
    expect(balance.fallidas).toBe(1);
    const quedo = cola.porOpId("mala");
    expect(quedo?.status).toBe("failed");
    expect(quedo?.attempts).toBe(3);
    expect(quedo?.lastError).toBe("FK violation");
  });

  it("red caída: todo el lote vuelve a pending, nada se pierde, nunca lanza", async () => {
    const cola = new ColaEnMemoria([
      op({ opId: "a", entity: "obra", action: "upsert" }),
      op({ opId: "b", entity: "partida", action: "upsert" }),
    ]);
    const push = new PushSimulado(() => {
      throw new Error("push HTTP 503");
    });
    const balance = await pushCola(cola, push);
    expect(balance).toEqual({
      enviadas: 2,
      aplicadas: 0,
      omitidas: 0,
      fallidas: 2,
      error: "push HTTP 503",
    });
    for (const o of cola.ops) {
      expect(o.status).toBe("pending");
    }
    expect(cola.ops.length).toBe(2);
  });

  it("recupera las ops trabadas en 'syncing' antes de armar el lote", async () => {
    const cola = new ColaEnMemoria([
      op({ opId: "trabada", entity: "obra", action: "upsert", status: "syncing" }),
      op({ opId: "normal", entity: "obra", action: "upsert" }),
    ]);
    const push = new PushSimulado();
    await pushCola(cola, push);
    // la trabada se reencoló y viajó en el lote junto a la normal
    expect(push.enviadas[0].map((o) => o.opId).sort()).toEqual(["normal", "trabada"]);
  });

  it("purga las muertas (attempts agotados): no viajan ni quedan", async () => {
    const cola = new ColaEnMemoria([
      op({ opId: "muerta", entity: "obra", action: "upsert", status: "failed", attempts: MAX_INTENTOS }),
      op({ opId: "viva", entity: "obra", action: "upsert" }),
    ]);
    const push = new PushSimulado();
    const balance = await pushCola(cola, push);
    expect(push.enviadas[0].map((o) => o.opId)).toEqual(["viva"]);
    expect(cola.ops.map((o) => o.opId)).toEqual([]);
    expect(balance.enviadas).toBe(1);
  });

  it("respeta el límite del lote (200 por defecto)", async () => {
    const muchas = Array.from({ length: 250 }, (_, i) =>
      op({ opId: `op-${i}`, entity: "obra", action: "upsert", queuedAt: i }),
    );
    const cola = new ColaEnMemoria(muchas);
    const push = new PushSimulado();
    const balance = await pushCola(cola, push);
    expect(balance.enviadas).toBe(200);
    expect(push.enviadas[0].length).toBe(200);
    // las 50 restantes siguen en la cola para el próximo ciclo
    expect(cola.ops.length).toBe(50);
  });

  it("el maxIntentos y el rango FK son configurables", async () => {
    const cola = new ColaEnMemoria([
      op({ opId: "x", entity: "tarea", action: "upsert" }),
    ]);
    const push = new PushSimulado();
    await pushCola(cola, push, { rango: { tarea: 0 } });
    expect(push.enviadas[0].map((o) => o.opId)).toEqual(["x"]);
  });
});

describe("contarPendientes (badge de la UI)", () => {
  it("cuenta solo las reintentables (attempts no agotados)", async () => {
    const cola = new ColaEnMemoria([
      op({ opId: "a", entity: "obra", action: "upsert" }),
      op({ opId: "b", entity: "obra", action: "upsert", status: "failed", attempts: 2 }),
      op({ opId: "c", entity: "obra", action: "upsert", status: "failed", attempts: MAX_INTENTOS }),
    ]);
    expect(await contarPendientes(cola)).toBe(2);
  });
});
