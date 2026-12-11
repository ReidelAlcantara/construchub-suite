/** Tests de la fusión LWW del pull (src/fusion.ts). */
import { describe, it, expect } from "vitest";
import { decisionLWW, fusionarCambios } from "../src/fusion";
import type { Fusionable } from "../src/fusion";

interface Fila extends Fusionable {
  nombre: string;
}

const local = (id: string, rev: number, nombre = "local"): Fila => ({ id, rev, nombre });
const entrante = (id: string, rev: number | string, sobre: Partial<Fila> = {}): Fila =>
  ({ id, rev, nombre: "servidor", ...sobre }) as Fila;

describe("decisionLWW", () => {
  it("tombstone (deleted) → borrar, aunque la rev sea menor", () => {
    expect(decisionLWW(local("1", 9), entrante("1", 2, { deleted: 1 }))).toBe("borrar");
    expect(decisionLWW(local("1", 9), entrante("1", 2, { deleted: true }))).toBe("borrar");
  });

  it("sin fila local → poner", () => {
    expect(decisionLWW(undefined, entrante("1", 1))).toBe("poner");
  });

  it("rev entrante mayor → poner (compara aunque llegue como string)", () => {
    expect(decisionLWW(local("1", 4), entrante("1", "5"))).toBe("poner");
  });

  it("rev igual o menor → ignorar: la local manda", () => {
    expect(decisionLWW(local("1", 5), entrante("1", 5))).toBe("ignorar");
    expect(decisionLWW(local("1", 7), entrante("1", 6))).toBe("ignorar");
  });
});

describe("fusionarCambios (las acciones para la transacción local)", () => {
  it("devuelve solo las acciones reales, en orden de llegada", () => {
    const locales = new Map<string, Fila>([
      ["vieja", local("vieja", 1)], // entrante rev 2 → poner
      ["fresca", local("fresca", 9)], // entrante rev 2 → ignorar
    ]);
    const acciones = fusionarCambios(
      [
        entrante("nueva", 1), // sin local → poner
        entrante("fresca", 2), // local manda → ignorar
        entrante("vieja", 2), // poner
        entrante("borrada", 3, { deleted: 1 }), // borrar
      ],
      (id) => locales.get(id),
    );
    expect(acciones).toEqual([
      { accion: "poner", fila: entrante("nueva", 1) },
      { accion: "poner", fila: entrante("vieja", 2) },
      { accion: "borrar", fila: entrante("borrada", 3, { deleted: 1 }) },
    ]);
  });

  it("lote sin cambios reales → lista vacía (nada que transaccionar)", () => {
    const locales = new Map<string, Fila>([["a", local("a", 9)]]);
    expect(fusionarCambios([entrante("a", 1)], (id) => locales.get(id))).toEqual([]);
  });

  it("la app cuenta las acciones aplicadas para el feedback al usuario", () => {
    const acciones = fusionarCambios([entrante("a", 1), entrante("b", 1)], () => undefined);
    expect(acciones.length).toBe(2);
  });
});
