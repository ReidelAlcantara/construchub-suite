/** Tests del motor de catálogos por diff-pull (src/catalogo.ts). */
import { describe, it, expect } from "vitest";
import { verificarYAplicar, contarNovedades } from "../src/catalogo";
import { CatalogoSimulado, DIF_VALIDO } from "./ayuda";

describe("verificarYAplicar (semántica exacta de PreconsNav)", () => {
  it("sin-base: la base local está vacía (el seed se encarga)", async () => {
    const c = new CatalogoSimulado({ versionLocal: null });
    expect(await verificarYAplicar(c)).toEqual({ estado: "sin-base" });
    expect(c.aplicados).toEqual([]);
  });

  it("al-dia: el servidor no va por delante (incluye la misma versión)", async () => {
    const c = new CatalogoSimulado({ versionLocal: 39, meta: { versionBase: 39 } });
    expect(await verificarYAplicar(c)).toEqual({ estado: "al-dia", servidor: 39 });
    expect(c.aplicados).toEqual([]);
  });

  it("actualizada: descarga el diff, lo aplica UNA vez y cuenta novedades", async () => {
    const c = new CatalogoSimulado({ versionLocal: 39, meta: { versionBase: 40 } });
    const r = await verificarYAplicar(c);
    expect(r).toEqual({ estado: "actualizada", versionBase: 40, novedades: 2 });
    expect(c.aplicados).toEqual([DIF_VALIDO]);
  });

  it("invalida: meta sin versionBase entera → no se toca nada", async () => {
    const c = new CatalogoSimulado({ meta: { versionBase: Number.NaN } });
    expect(await verificarYAplicar(c)).toEqual({ estado: "invalida" });
    expect(c.aplicados).toEqual([]);
  });

  it("invalida: diff con forma corrupta → no se toca nada", async () => {
    const c = new CatalogoSimulado({
      dif: { versionBase: 40, fecha: "x", upserts: { renglones: [{ codigo: "1" }] } },
    });
    expect(await verificarYAplicar(c)).toEqual({ estado: "invalida" });
    expect(c.aplicados).toEqual([]);
  });

  it("sin-conexion: la meta no responde (HTTP/RED) → silencioso, nunca lanza", async () => {
    const c = new CatalogoSimulado({ meta: new Error("HTTP 503") });
    expect(await verificarYAplicar(c)).toEqual({ estado: "sin-conexion" });
  });

  it("sin-conexion: el diff no responde → tampoco lanza", async () => {
    const c = new CatalogoSimulado({ dif: new Error("fetch falló") });
    expect(await verificarYAplicar(c)).toEqual({ estado: "sin-conexion" });
    expect(c.aplicados).toEqual([]);
  });

  it("sin-conexion: si aplicarDif falla a mitad, el ciclo no lanza", async () => {
    const c = new CatalogoSimulado();
    c.aplicarDif = async () => {
      throw new Error("IndexedDB corrupto");
    };
    expect(await verificarYAplicar(c)).toEqual({ estado: "sin-conexion" });
  });

  it("versionLocal que lanza se trata como sin-base", async () => {
    const c = new CatalogoSimulado();
    c.versionLocal = async () => {
      throw new Error("Dexie caído");
    };
    expect(await verificarYAplicar(c)).toEqual({ estado: "sin-base" });
  });
});

describe("contarNovedades", () => {
  it("suma upserts y borrados de las cuatro colecciones", () => {
    const dif = {
      ...DIF_VALIDO,
      upserts: {
        sobreGrupos: [{}, {}],
        grupos: [{}],
        subGrupos: [],
        renglones: [{}, {}, {}],
      },
      borrados: { sobreGrupos: ["01"], grupos: ["011"], subGrupos: [], renglones: [] },
    };
    expect(contarNovedades(dif as never)).toBe(8);
  });
});
