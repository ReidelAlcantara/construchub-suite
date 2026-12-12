/**
 * Tests de integridad de la base PRECONS III (sobre el JSON del seed).
 * Validan las invariantes del dominio antes de publicar la app:
 *  - Unicidad de códigos y jerarquía de prefijos (PRECODI: el hijo hereda el prefijo del padre).
 *  - Sumas de costos: total = sinMat + mat (con tolerancia por redondeo del PDF oficial).
 *  - Unidad de medida presente.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BasePrecons } from "@suite/modulo-preconsnav";

const base: BasePrecons = JSON.parse(
  readFileSync(join(process.cwd(), "public/data/precons.json"), "utf-8"),
);

describe("base PRECONS III", () => {
  it("la versión de la base coincide con el número de secciones cargadas", () => {
    // Regla de versionado: versionBase = secciones en docs/fuentes/pdf/ (5 secciones → v5)
    expect(base.meta.versionBase).toBe(base.sobreGrupos.length);
    expect(base.meta.secciones).toEqual(base.sobreGrupos.map((s) => s.codigo).sort());
  });

  it("no tiene códigos duplicados en ningún nivel", () => {
    for (const [nombre, lista] of [
      ["sobreGrupos", base.sobreGrupos],
      ["grupos", base.grupos],
      ["subGrupos", base.subGrupos],
      ["renglones", base.renglones],
    ] as const) {
      const codigos = lista.map((x) => x.codigo);
      expect(new Set(codigos).size, `${nombre} sin duplicados`).toBe(codigos.length);
    }
  });

  it("cumple la jerarquía de prefijos (hijo hereda el código del padre)", () => {
    const sg = new Set(base.sobreGrupos.map((s) => s.codigo));
    const grupos = new Set(base.grupos.map((g) => g.codigo));
    const subgrupos = new Set(base.subGrupos.map((s) => s.codigo));

    for (const g of base.grupos) {
      expect(sg.has(g.sobreGrupoId), `grupo ${g.codigo} → sobregrupo ${g.sobreGrupoId}`).toBe(true);
      expect(g.codigo.startsWith(g.sobreGrupoId), `grupo ${g.codigo} prefijo`).toBe(true);
    }
    for (const s of base.subGrupos) {
      expect(grupos.has(s.grupoId), `subgrupo ${s.codigo} → grupo`).toBe(true);
      expect(s.codigo.startsWith(s.grupoId), `subgrupo ${s.codigo} prefijo`).toBe(true);
    }
    for (const r of base.renglones) {
      expect(subgrupos.has(r.subGrupoId), `renglón ${r.codigo} → subgrupo`).toBe(true);
      expect(r.codigo.startsWith(r.subGrupoId), `renglón ${r.codigo} prefijo`).toBe(true);
    }
  });

  it("cumple la invariante de sumas: total = sinMat + mat (tolerancia 0.11)", () => {
    let mal = 0;
    for (const r of base.renglones) {
      if (r.total == null || r.sinMat == null || r.mat == null) continue;
      if (Math.abs(r.total - (r.sinMat + r.mat)) > 0.11) mal++;
    }
    expect(mal, "filas que violan total=sinMat+mat").toBe(0);
  });

  it("todos los renglones tienen descripción y unidad de medida", () => {
    for (const r of base.renglones) {
      // El umbral es 3: el listado oficial trae descripciones literales de 3 caracteres
      // (428313 "ARO" en la sección 42 y 430108 "DTA" en la 43), verificadas contra el PDF.
      expect(r.descripcion.length, `descripción de ${r.codigo}`).toBeGreaterThanOrEqual(3);
      expect(r.unidad, `unidad de ${r.codigo}`).toBeTruthy();
    }
  });

  it("los costos son números no negativos", () => {
    for (const r of base.renglones) {
      for (const k of ["total", "sinMat", "mat", "mo", "eq"] as const) {
        if (r[k] != null) expect(r[k], `${k} de ${r.codigo}`).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
