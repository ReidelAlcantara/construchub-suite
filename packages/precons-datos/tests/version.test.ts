/** Tests de la semántica de versionBase y tombstones (src/version.ts). */
import { describe, it, expect } from "vitest";
import { difDesde, esDifValido, esVigente, snapshotVigente } from "../src/version";
import { BASE_VERSIONADA } from "./ayuda";

describe("difDesde (la semántica de /api/sync, en puro)", () => {
  it("desde 0: todo lo ACTIVO llega como upserts (orden por código)", () => {
    const dif = difDesde(BASE_VERSIONADA, 0);
    expect(dif.versionBase).toBe(2);
    expect(dif.upserts.renglones.map((r) => r.codigo)).toEqual(["011111", "012101", "012102", "426083"]);
    // el 011112 está inactivo en v2: nunca llega como upsert
    expect(dif.upserts.renglones.some((r) => r.codigo === "011112")).toBe(false);
  });

  it("desde 1: SOLO lo que cambió en v2 (cambio + alta + baja)", () => {
    const dif = difDesde(BASE_VERSIONADA, 1);
    expect(dif.upserts.renglones.map((r) => r.codigo)).toEqual(["011111", "012102"]);
    expect(dif.upserts.sobreGrupos).toEqual([]); // nada cambió arriba
    expect(dif.borrados.renglones).toEqual(["011112"]);
    // el cambio de precio del 011111 viaja
    expect(dif.upserts.renglones.find((r) => r.codigo === "011111")?.total).toBe(30);
  });

  it("desde la versión vigente: diff vacío", () => {
    const dif = difDesde(BASE_VERSIONADA, 2);
    expect(dif.upserts.renglones).toEqual([]);
    expect(dif.borrados.renglones).toEqual([]);
  });

  it("los upserts viajan SIN campos de versión (contrato del cliente)", () => {
    const dif = difDesde(BASE_VERSIONADA, 1);
    for (const r of dif.upserts.renglones) {
      expect(r).not.toHaveProperty("versionBase");
      expect(r).not.toHaveProperty("activo");
    }
  });

  it("fecha siempre ISO string (acepta Date y string)", () => {
    expect(new Date(difDesde(BASE_VERSIONADA, 0).fecha).toISOString()).toBe(
      difDesde(BASE_VERSIONADA, 0).fecha,
    );
    const conFecha = { ...BASE_VERSIONADA, version: { ...BASE_VERSIONADA.version, fecha: new Date("2026-12-11T12:00:00.000Z") } };
    expect(difDesde(conFecha, 0).fecha).toBe("2026-12-11T12:00:00.000Z");
  });

  it("desde inválido → error claro", () => {
    expect(() => difDesde(BASE_VERSIONADA, -1)).toThrow(/entero ≥ 0/);
    expect(() => difDesde({ ...BASE_VERSIONADA, version: { ...BASE_VERSIONADA.version, version: 0 } }, 0)).toThrow(
      /entero ≥ 1/,
    );
  });
});

describe("esDifValido (defensa del cliente)", () => {
  it("un diff bien formado pasa", () => {
    expect(esDifValido(difDesde(BASE_VERSIONADA, 1))).toBe(true);
  });

  it("rechaza: no objeto, versión inválida, fecha no string, listas ausentes", () => {
    expect(esDifValido(null)).toBe(false);
    expect(esDifValido("dif")).toBe(false);
    expect(esDifValido([])).toBe(false);
    const bueno = difDesde(BASE_VERSIONADA, 1);
    expect(esDifValido({ ...bueno, versionBase: 0 })).toBe(false);
    expect(esDifValido({ ...bueno, fecha: 42 })).toBe(false);
    expect(esDifValido({ ...bueno, upserts: { ...bueno.upserts, renglones: undefined } as never })).toBe(false);
  });

  it("rechaza renglones incompletos en los upserts", () => {
    const bueno = difDesde(BASE_VERSIONADA, 1);
    const roto = { ...bueno, upserts: { ...bueno.upserts, renglones: [{ codigo: "1" }] } as never };
    expect(esDifValido(roto)).toBe(false);
  });
});

describe("vigencia y snapshot", () => {
  it("esVigente es el activo del tombstone", () => {
    expect(esVigente({ activo: true, versionBase: 1 })).toBe(true);
    expect(esVigente({ activo: false, versionBase: 1 })).toBe(false);
  });

  it("snapshotVigente: solo filas activas, sin campos de versión", () => {
    const snap = snapshotVigente(BASE_VERSIONADA);
    expect(snap.renglones.map((r) => r.codigo)).toEqual(["011111", "012101", "012102", "426083"]);
    for (const r of snap.renglones) {
      expect(r).not.toHaveProperty("activo");
      expect(r).not.toHaveProperty("versionBase");
    }
    // el snapshot es una BasePrecons válida (misma jerarquía vigente)
    expect(snap.sobreGrupos.length).toBe(2);
    expect(snap.grupos.length).toBe(3);
  });
});
