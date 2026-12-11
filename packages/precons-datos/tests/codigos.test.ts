/** Tests de las reglas de códigos PRECONS (src/codigos.ts). */
import { describe, it, expect } from "vitest";
import { nivelDeCodigo, codigoPadre, heredaPrefijo, esCodigoPosible, cadenaDeCodigos } from "../src/codigos";

describe("nivelDeCodigo (2→3→4→5-7)", () => {
  it("cada longitud mapea a su nivel", () => {
    expect(nivelDeCodigo("01")).toBe("sobreGrupo");
    expect(nivelDeCodigo("011")).toBe("grupo");
    expect(nivelDeCodigo("0111")).toBe("subGrupo");
    expect(nivelDeCodigo("01111")).toBe("renglon");
    expect(nivelDeCodigo("426083")).toBe("renglon"); // 6 dígitos
  });

  it("1 dígito u 8+ → null; no numéricos → null", () => {
    expect(nivelDeCodigo("1")).toBeNull();
    expect(nivelDeCodigo("12345678")).toBeNull();
    expect(nivelDeCodigo("01a")).toBeNull();
    expect(nivelDeCodigo("")).toBeNull();
  });
});

describe("codigoPadre", () => {
  it("renglón → subGrupo (4), subGrupo → grupo (3), grupo → sobreGrupo (2)", () => {
    expect(codigoPadre("426083")).toBe("4260");
    expect(codigoPadre("011111")).toBe("0111");
    expect(codigoPadre("0111")).toBe("011");
    expect(codigoPadre("011")).toBe("01");
  });

  it("el Sobre Grupo es raíz: sin padre", () => {
    expect(codigoPadre("01")).toBeNull();
  });

  it("un código imposible no tiene padre", () => {
    expect(codigoPadre("no-numero")).toBeNull();
  });
});

describe("heredaPrefijo / esCodigoPosible", () => {
  it("el prefijo heredado es un startsWith directo", () => {
    expect(heredaPrefijo("011111", "0111")).toBe(true);
    expect(heredaPrefijo("012101", "0111")).toBe(false);
  });

  it("solo dígitos con longitud 2-7 son posibles", () => {
    expect(esCodigoPosible("42")).toBe(true);
    expect(esCodigoPosible("1234567")).toBe(true);
    expect(esCodigoPosible("12345678")).toBe(false);
    expect(esCodigoPosible("42x")).toBe(false);
  });
});

describe("cadenaDeCodigos", () => {
  it("la cadena completa va de raíz a padre inmediato", () => {
    expect(cadenaDeCodigos("011111")).toEqual(["01", "011", "0111"]);
    expect(cadenaDeCodigos("011")).toEqual(["01"]);
    expect(cadenaDeCodigos("01")).toEqual([]);
  });
});
