/** Tests de carga y validación estructural (src/base.ts). */
import { describe, it, expect } from "vitest";
import { cargarBase, ErrorBasePrecons } from "../src/base";
import type { BasePrecons } from "../src/tipos";
import { BASE_SINTETICA } from "./ayuda";

describe("cargarBase — base válida", () => {
  it("indexa por código y precalcula hijos ordenados", () => {
    const base = cargarBase(BASE_SINTETICA);
    expect(base.sobreGrupos.size).toBe(2);
    expect(base.grupos.size).toBe(3);
    expect(base.renglones.size).toBe(4);
    // Hijos del 01: los grupos 011 y 012, ordenados por código
    expect(base.gruposDe.get("01")?.map((g) => g.codigo)).toEqual(["011", "012"]);
    // Hijos del 4260: solo el renglón 426083
    expect(base.renglonesDe.get("4260")?.map((r) => r.codigo)).toEqual(["426083"]);
    // Sub grupos del 011
    expect(base.subGruposDe.get("011")?.map((s) => s.codigo)).toEqual(["0111"]);
  });

  it("conserva la meta intacta", () => {
    const base = cargarBase(BASE_SINTETICA);
    expect(base.meta.versionBase).toBe(1);
    expect(base.meta.fuente).toContain("sintética");
  });
});

describe("cargarBase — rechaza estructuras rotas", () => {
  const clonar = (): BasePrecons => JSON.parse(JSON.stringify(BASE_SINTETICA));

  it("grupo huérfano (sobreGrupoId inexistente)", () => {
    const datos = clonar();
    datos.grupos[0].sobreGrupoId = "99";
    expect(() => cargarBase(datos)).toThrow(ErrorBasePrecons);
    expect(() => cargarBase(datos)).toThrow(/no existe el Sobre Grupo «99»/);
  });

  it("prefijo no heredado", () => {
    const datos = clonar();
    datos.renglones[0].subGrupoId = "0121"; // 011111 no empieza por 0121
    expect(() => cargarBase(datos)).toThrow(/011111.*no hereda el prefijo/);
  });

  it("código duplicado", () => {
    const datos = clonar();
    datos.renglones.push({ ...datos.renglones[0] });
    expect(() => cargarBase(datos)).toThrow(/código duplicado «011111»/);
  });

  it("longitud incorrecta para el nivel", () => {
    const datos = clonar();
    datos.sobreGrupos.push({ codigo: "012", descripcion: "No es de 2 dígitos" });
    expect(() => cargarBase(datos)).toThrow(/no es un código de sobreGrupo válido/);
  });

  it("código de renglón de 8 dígitos", () => {
    const datos = clonar();
    datos.renglones.push({ ...datos.renglones[0], codigo: "12345678" });
    expect(() => cargarBase(datos)).toThrow(/no es un código de renglon válido/);
  });

  it("acumula varios problemas en el mismo error", () => {
    const datos = clonar();
    datos.grupos[0].sobreGrupoId = "98";
    datos.grupos[1].sobreGrupoId = "99";
    try {
      cargarBase(datos);
      expect.unreachable("debió lanzar");
    } catch (e) {
      expect(e).toBeInstanceOf(ErrorBasePrecons);
      const err = e as ErrorBasePrecons;
      expect(err.problemas.length).toBe(2);
      expect(err.message).toContain("98");
      expect(err.message).toContain("99");
    }
  });

  it("meta inválida (versionBase < 1) también se rechaza", () => {
    const datos = clonar();
    datos.meta.versionBase = 0;
    expect(() => cargarBase(datos)).toThrow(/versionBase debe ser un entero ≥ 1/);
  });
});
