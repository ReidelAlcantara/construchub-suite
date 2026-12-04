/**
 * Tests de integridad del paquete de PRELIMINARES (public/data/preliminares.json):
 * estructura, cobertura frente a la base y calidad mínima del texto normativo.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const paquete = JSON.parse(readFileSync(join(raiz, "public", "data", "preliminares.json"), "utf-8"));
const seed = JSON.parse(readFileSync(join(raiz, "public", "data", "precons.json"), "utf-8"));
const sobreGrupos = new Set(seed.sobreGrupos.map((s: { codigo: string }) => s.codigo));
const grupos = new Set(seed.grupos.map((g: { codigo: string }) => g.codigo));

describe("paquete de preliminares", () => {
  it("declara versión 1 y fuente oficial", () => {
    expect(paquete.version).toBe(1);
    expect(paquete.fuente).toContain("Preliminares");
    expect(paquete.fuente).toContain("MICONS");
  });

  it("cubre las secciones de la base excepto la 07 (ausente del documento oficial)", () => {
    const cubiertas = new Set(paquete.secciones.map((s: { codigo: string }) => s.codigo));
    const faltan = [...sobreGrupos].filter((c) => !cubiertas.has(c));
    expect(faltan).toEqual(["07"]); // el PDF de preliminares no trae la sección 07
  });

  it("cada sección tiene código válido y campo de aplicación sustancial", () => {
    for (const s of paquete.secciones) {
      expect(sobreGrupos.has(s.codigo), `sección ${s.codigo} existe en la base`).toBe(true);
      expect(s.titulo.length).toBeGreaterThan(3);
      expect(s.campo.length, `campo de la sección ${s.codigo}`).toBeGreaterThan(40);
    }
  });

  it("cada capítulo mapea al grupo de la jerarquía (sección 01 cap. 1 → 011) o trae contenido propio", () => {
    // El documento de preliminares es más amplio que la base preciada: algunos
    // capítulos tienen texto normativo pero ningún renglón en el seed (p. ej.
    // "Capítulo 9 Varios"). Esos se conservan — con contenido real.
    for (const s of paquete.secciones) {
      for (const c of s.capitulos) {
        const tieneGrupo = grupos.has(`${s.codigo}${c.num}`);
        const tieneContenido = Boolean(
          c.forma?.length || c.conceptos?.length || c.textoConceptos?.length,
        );
        if (!tieneGrupo) {
          expect(tieneContenido, `capítulo ${s.codigo}/${c.num} sin grupo NI contenido`).toBe(true);
        }
      }
    }
  });

  it("cada capítulo trae contenido real (forma, conceptos o texto continuo)", () => {
    for (const s of paquete.secciones) {
      for (const c of s.capitulos) {
        const tieneContenido = Boolean(
          c.forma?.length || c.conceptos?.length || c.textoConceptos?.length,
        );
        expect(tieneContenido, `capítulo ${s.codigo}/${c.num} sin contenido`).toBe(true);
      }
    }
  });

  it("los conceptos tienen término y definición no vacíos", () => {
    let total = 0;
    for (const s of paquete.secciones) {
      for (const c of s.capitulos) {
        for (const k of c.conceptos ?? []) {
          expect(k.termino.trim().length).toBeGreaterThan(1);
          expect(k.definicion.trim().length).toBeGreaterThan(10);
          total++;
        }
      }
    }
    expect(total).toBeGreaterThan(50); // 76 definiciones extraídas del oficial
  });
});
