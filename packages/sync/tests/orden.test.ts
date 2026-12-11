/** Tests del orden por jerarquía FK (src/orden.ts). */
import { describe, it, expect } from "vitest";
import { ordenarOps, FK_RANK } from "../src/orden";
import type { SyncOpBase } from "../src/tipos";

const o = (opId: string, entity: string, action: "upsert" | "delete", queuedAt = 1): SyncOpBase => ({
  opId,
  entity,
  entityId: `id-${opId}`,
  action,
  data: {},
  queuedAt,
  status: "pending",
  attempts: 0,
});

describe("ordenarOps (jerarquía FK de Control de Obra)", () => {
  it("deletes: hijos antes que padres; upserts: padres antes que hijos", () => {
    const desordenadas = [
      o("a", "obra", "upsert"), // padre, upsert
      o("b", "partida", "delete"), // hijo, delete
      o("c", "lineaCert", "delete"), // nieto, delete
      o("d", "certificacion", "upsert"), // intermedio, upsert
      o("e", "obra", "delete"), // padre, delete
    ];
    const orden = ordenarOps(desordenadas).map((x) => x.opId);
    // Todos los deletes primero, del nieto hacia el padre (c → b → e)
    // y los upserts después, del padre hacia abajo (a → d).
    expect(orden).toEqual(["c", "b", "e", "a", "d"]);
  });

  it("a igual rango, orden de encolado (queuedAt)", () => {
    const desordenadas = [
      o("tarde", "partida", "upsert", 300),
      o("temprano", "partida", "upsert", 100),
      o("medio", "partida", "upsert", 200),
    ];
    expect(ordenarOps(desordenadas).map((x) => x.opId)).toEqual(["temprano", "medio", "tarde"]);
  });

  it("entidad desconocida va al final (rango 9) — no rompe el flujo", () => {
    const orden = ordenarOps([o("nueva", "entidadFutura", "upsert"), o("obra", "obra", "upsert")]);
    expect(orden.map((x) => x.opId)).toEqual(["obra", "nueva"]);
  });

  it("el rango es inyectable para otras jerarquías", () => {
    const rango = { proyecto: 0, tarea: 1 };
    const orden = ordenarOps(
      [o("t", "tarea", "delete"), o("p", "proyecto", "delete")],
      rango,
    );
    // delete de tarea (hijo) antes que el del proyecto (padre)
    expect(orden.map((x) => x.opId)).toEqual(["t", "p"]);
  });

  it("no muta el array de entrada", () => {
    const entrada = [o("b", "partida", "delete"), o("a", "obra", "upsert")];
    const copia = entrada.map((x) => ({ ...x }));
    ordenarOps(entrada);
    expect(entrada.map((x) => x.opId)).toEqual(copia.map((x) => x.opId));
  });

  it("FK_RANK por defecto cubre las 7 entidades de Control de Obra", () => {
    expect(Object.keys(FK_RANK).sort()).toEqual(
      ["certificacion", "conceptoNormativo", "configItem", "lineaCert", "obra", "partida", "suplemento"],
    );
  });
});
