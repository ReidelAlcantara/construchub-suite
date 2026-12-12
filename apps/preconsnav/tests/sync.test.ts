/**
 * Tests del validador de diffs de sincronización.
 * EsValidoDif es la defensa del cliente: si la respuesta de /api/sync no pasa
 * la validación, la base local no se toca. Debe aceptar un diff bien formado y
 * rechazar cualquiera que venga mal.
 *
 * F-C.5: el validador vive ahora en @suite/precons-datos (esDifValido,
 * F-C.1) y el ciclo de preconsnav lo consume por defecto a través del
 * puerto de catálogo de @suite/sync. Estos casos siguen siendo la
 * regresión de dominio de LA APP: el diff que defiende su base local.
 */
import { describe, expect, it } from "vitest";
import { esDifValido as esValidoDif } from "@suite/precons-datos";

const difValido = {
  versionBase: 40,
  fecha: "2026-12-03T16:00:00.000Z",
  upserts: {
    sobreGrupos: [{ codigo: "42", descripcion: "PLANTA EXTERIOR" }],
    grupos: [{ codigo: "426", descripcion: "EMPATES DE CABLES AEREOS", sobreGrupoId: "42" }],
    subGrupos: [{ codigo: "4260", descripcion: "DERECHO DE POLIETILENO (PE)", grupoId: "426" }],
    renglones: [
      {
        codigo: "426083",
        descripcion: "DE 600 PARES CON CABLE DE 400 PARES",
        unidad: "u",
        subGrupoId: "4260",
        total: 296.51,
        sinMat: 296.51,
        mat: 0,
        mo: 296.51,
        eq: 0,
        peso: 0,
      },
    ],
  },
  borrados: { sobreGrupos: [], grupos: [], subGrupos: [], renglones: ["428313"] },
};

describe("esValidoDif", () => {
  it("acepta un diff bien formado con upserts y borrados", () => {
    expect(esValidoDif(difValido)).toBe(true);
  });

  it("rechaza basura (null, texto, número)", () => {
    expect(esValidoDif(null)).toBe(false);
    expect(esValidoDif("hola")).toBe(false);
    expect(esValidoDif(42)).toBe(false);
    expect(esValidoDif({})).toBe(false);
  });

  it("rechaza versiones inválidas (no entera, cero, negativa)", () => {
    expect(esValidoDif({ ...difValido, versionBase: 0 })).toBe(false);
    expect(esValidoDif({ ...difValido, versionBase: 3.5 })).toBe(false);
    expect(esValidoDif({ ...difValido, versionBase: -2 })).toBe(false);
  });

  it("rechaza si falta alguna de las listas (upserts o borrados)", () => {
    expect(esValidoDif({ ...difValido, borrados: null })).toBe(false);
    expect(esValidoDif({ ...difValido, upserts: { ...difValido.upserts, renglones: undefined } })).toBe(false);
    expect(
      esValidoDif({ ...difValido, borrados: { ...difValido.borrados, subGrupos: undefined } }),
    ).toBe(false);
  });

  it("rechaza renglones sin código/descripción/subgrupo", () => {
    const roto = {
      ...difValido,
      upserts: {
        ...difValido.upserts,
        renglones: [{ ...difValido.upserts.renglones[0], codigo: 426083 }],
      },
    };
    expect(esValidoDif(roto)).toBe(false);
    const sinDescripcion = {
      ...difValido,
      upserts: {
        ...difValido.upserts,
        renglones: [{ ...difValido.upserts.renglones[0], descripcion: "" }],
      },
    };
    expect(esValidoDif(sinDescripcion)).toBe(false);
  });
});
