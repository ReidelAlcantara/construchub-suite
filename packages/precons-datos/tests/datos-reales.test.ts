/**
 * Tests sobre la BASE REAL v39 — F-C.1.
 *
 * Se lee directamente el paquete empaquetado de PreconsNav
 * (apps/preconsnav/public/data/precons.json): la misma base que sirve
 * producción, sin duplicados en el repo. Los invariantes estructurales
 * (longitudes, prefijos heredados, padres presentes) deben sostenerse
 * sobre los 16 847 renglones reales; los conteos exactos se aflojan a
 * mínimos porque la base evoluciona con cada versión publicada.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cargarBase } from "../src/base";
import type { BasePrecons } from "../src/tipos";
import { buscarRenglones, porCodigo, contarBase, rutaDeRenglon } from "../src/consulta";
import { nivelDeCodigo } from "../src/codigos";

// tests/ → paquete → packages/ → raíz del monorepo → datos empaquetados
const RUTA_PRECONS = join(
  import.meta.dirname,
  "../../../apps/preconsnav/public/data/precons.json",
);
const baseReal = cargarBase(JSON.parse(readFileSync(RUTA_PRECONS, "utf8")) as BasePrecons);

describe("la base real v39 carga y es consistente", () => {
  it("los conteos del plan se sostienen (≥16 000 renglones, v39+)", () => {
    const c = contarBase(baseReal);
    expect(baseReal.meta.versionBase).toBeGreaterThanOrEqual(39);
    expect(c.sobreGrupos).toBeGreaterThanOrEqual(39);
    expect(c.grupos).toBeGreaterThanOrEqual(328);
    expect(c.subGrupos).toBeGreaterThanOrEqual(1583);
    expect(c.renglones).toBeGreaterThanOrEqual(16847);
  });

  it("TODOS los renglones heredan el prefijo de su subgrupo (invariante)", () => {
    let huérfanos = 0;
    for (const r of baseReal.renglones.values()) {
      const sub = baseReal.subGrupos.get(r.subGrupoId);
      if (!sub || !r.codigo.startsWith(sub.codigo)) huérfanos++;
    }
    expect(huérfanos).toBe(0);
  });

  it("todas las longitudes de código corresponden a su nivel", () => {
    for (const codigo of baseReal.grupos.keys()) {
      expect(nivelDeCodigo(codigo)).toBe("grupo");
    }
    for (const codigo of baseReal.subGrupos.keys()) {
      expect(nivelDeCodigo(codigo)).toBe("subGrupo");
    }
    for (const codigo of baseReal.renglones.keys()) {
      expect(nivelDeCodigo(codigo)).toBe("renglon");
    }
  });
});

describe("consultas puntuales sobre datos reales", () => {
  it("el renglón 011111 (manigua) existe con su ruta oficial", () => {
    const r = rutaDeRenglon(baseReal, "011111");
    expect(r?.descripcion).toBe("DE MANIGUA MANUAL");
    expect(r?.subGrupo.codigo).toBe("0111");
    expect(r?.grupo.codigo).toBe("011");
    expect(r?.sobreGrupo.codigo).toBe("01");
    expect(r?.total).toBeGreaterThan(0);
  });

  it("porCodigo funciona en los cuatro niveles con datos reales", () => {
    expect(porCodigo(baseReal, "42")?.tipo).toBe("sobreGrupo");
    expect(porCodigo(baseReal, "426")?.tipo).toBe("grupo");
    expect(porCodigo(baseReal, "4260")?.tipo).toBe("subGrupo");
    expect(porCodigo(baseReal, "426083")?.tipo).toBe("renglon");
  });

  it("la búsqueda por prefijo numérico trae familias completas", () => {
    const familia = buscarRenglones(baseReal, "42608");
    expect(familia.length).toBeGreaterThan(3);
    for (const r of familia) expect(r.codigo.startsWith("42608")).toBe(true);
    // todas las rutas vienen completas (nada huérfano en los resultados)
    for (const r of familia) expect(r.sobreGrupo.codigo).toBe("42");
  });

  it("la búsqueda textual multi-palabra funciona sobre datos reales", () => {
    // Palabras de un renglón real conocido (011111 «DE MANIGUA MANUAL»):
    // todas las palabras deben aparecer (la normalización sin tildes se
    // cubre con la base sintética, que las trae a propósito).
    const res = buscarRenglones(baseReal, "manigua manual", { limite: 10 });
    expect(res.length).toBeGreaterThan(0);
    expect(res.length).toBeLessThanOrEqual(10);
    expect(res.some((r) => r.codigo === "011111")).toBe(true);
  });
});
