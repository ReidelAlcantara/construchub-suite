/** Tests de la API de consultas (src/consulta.ts). */
import { describe, it, expect } from "vitest";
import {
  porCodigo,
  hijosDe,
  rutaDeRenglon,
  buscarRenglones,
  contarBase,
  normalizar,
  renglonesDeSubGrupo,
  renglon,
} from "../src/consulta";
import type { RenglonConRuta } from "../src/tipos";
import { cargarBase } from "../src/base";
import { BASE_SINTETICA } from "./ayuda";

const base = cargarBase(BASE_SINTETICA);

describe("normalizar", () => {
  it("minúsculas, sin tildes ni diéresis", () => {
    expect(normalizar("EXCAVACIÓN EN ZANJAS")).toBe("excavacion en zanjas");
    expect(normalizar("BANDERÍN")).toBe("banderin");
  });
});

describe("porCodigo (cualquier nivel)", () => {
  it("sobre grupo por 2 dígitos", () => {
    const n = porCodigo(base, "42");
    expect(n?.tipo).toBe("sobreGrupo");
    expect(n && "sobreGrupo" in n ? n.sobreGrupo.descripcion : "").toContain("PLANTA");
  });

  it("renglón por código, enriquecido con su ruta", () => {
    const n = porCodigo(base, "426083");
    expect(n?.tipo).toBe("renglon");
    if (n && "renglon" in n) {
      expect(n.renglon.subGrupo.descripcion).toBe("DERECHO DE POLIETILENO");
      expect(n.renglon.grupo.descripcion).toContain("EMPATES");
      expect(n.renglon.sobreGrupo.codigo).toBe("42");
    }
  });

  it("código inexistente o imposible → null", () => {
    expect(porCodigo(base, "99")).toBeNull();
    expect(porCodigo(base, "999999")).toBeNull();
    expect(porCodigo(base, "abc")).toBeNull();
  });
});

describe("hijosDe (navegación jerárquica)", () => {
  it("sobre grupo → grupos", () => {
    expect(hijosDe(base, "01").map((h) => h.codigo)).toEqual(["011", "012"]);
  });

  it("grupo → sub grupos; sub grupo → renglones con ruta", () => {
    expect(hijosDe(base, "012").map((h) => h.codigo)).toEqual(["0121"]);
    const hijos = hijosDe(base, "0121") as RenglonConRuta[];
    expect(hijos.map((h) => h.codigo)).toEqual(["012101"]);
    // los renglones llegan enriquecidos con su ruta completa
    expect(hijos[0].sobreGrupo.codigo).toBe("01");
    expect(hijos[0].grupo.descripcion).toBe("EXCAVACIONES");
  });

  it("renglón → sin hijos; código inexistente → vacío", () => {
    expect(hijosDe(base, "012101")).toEqual([]);
    expect(hijosDe(base, "77")).toEqual([]);
  });
});

describe("buscarRenglones (semántica PreconsNav)", () => {
  it("numérica: prefijo de código agrupa la familia", () => {
    const res = buscarRenglones(base, "0111");
    expect(res.map((r) => r.codigo)).toEqual(["011111", "011112"]);
    expect(res[0].tituloRuta).toBe("01 · 011 · 0111");
  });

  it("numérica: el número dentro de la descripción también matchea", () => {
    const res = buscarRenglones(base, "600");
    expect(res.map((r) => r.codigo)).toContain("426083");
  });

  it("texto: todas las palabras deben aparecer (ignora tildes)", () => {
    expect(buscarRenglones(base, "excavacion zanjas").map((r) => r.codigo)).toEqual(["012101"]);
    expect(buscarRenglones(base, "manigua").length).toBe(2);
  });

  it("una palabra que falta → sin resultados", () => {
    expect(buscarRenglones(base, "manigua subacuatica")).toEqual([]);
  });

  it("respeta el límite y ordena por código", () => {
    const res = buscarRenglones(base, "de", { limite: 2 });
    expect(res.length).toBe(2);
    expect(res.map((r) => r.codigo)).toEqual([...res.map((r) => r.codigo)].sort());
  });

  it("consulta vacía → []", () => {
    expect(buscarRenglones(base, "   ")).toEqual([]);
  });
});

describe("consultas puntuales y conteos", () => {
  it("rutaDeRenglon / renglonesDeSubGrupo / renglon", () => {
    const ruta = rutaDeRenglon(base, "011111");
    expect(ruta?.grupo.descripcion).toBe("TRABAJOS PRELIMINARES");
    expect(renglonesDeSubGrupo(base, "4260").map((r) => r.descripcion)).toContain(
      "DE 600 PARES CON CABLE DE 400 PARES",
    );
    expect(renglon(base, "011112")?.total).toBe(41.5);
    expect(renglon(base, "000000")).toBeNull();
  });

  it("contarBase refleja los tamaños", () => {
    const c = contarBase(base);
    expect(c).toEqual({ sobreGrupos: 2, grupos: 3, subGrupos: 3, renglones: 4, secciones: 2 });
  });
});
