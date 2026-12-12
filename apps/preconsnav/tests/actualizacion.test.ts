/**
 * Tests de la función de actualización de la app (Sección 12):
 * - compararVersiones (la que decide si hay versión nueva)
 * - sincronía del paquete public/version.json con package.json y CHANGELOG
 *   (el que consulta la web para descubrir versiones nuevas)
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compararVersiones } from "@suite/modulo-preconsnav";

const raiz = process.cwd();
const pkg = JSON.parse(readFileSync(join(raiz, "package.json"), "utf8"));
const versionJson = JSON.parse(readFileSync(join(raiz, "public", "version.json"), "utf8"));
const changelog = readFileSync(join(raiz, "CHANGELOG.md"), "utf8");

describe("compararVersiones", () => {
  it("versión mayor, menor y parche", () => {
    expect(compararVersiones("0.11.0", "0.11.0")).toBe(0);
    expect(compararVersiones("0.11.1", "0.11.0")).toBe(1);
    expect(compararVersiones("0.12.0", "0.11.9")).toBe(1);
    expect(compararVersiones("1.0.0", "0.99.99")).toBe(1);
    expect(compararVersiones("0.10.0", "0.11.0")).toBe(-1);
    expect(compararVersiones("0.9.0", "0.10.0")).toBe(-1); // el caso clásico: 10 > 9
  });

  it("tolera versiones con distinto número de componentes", () => {
    expect(compararVersiones("2.0", "2.0.0")).toBe(0);
    expect(compararVersiones("2.0.1", "2.0")).toBe(1);
  });
});

describe("paquete public/version.json (el que descubre la web)", () => {
  it("está sincronizado con la versión de package.json", () => {
    expect(versionJson.version).toBe(pkg.version);
  });

  it("tiene fecha y notas reales de la sección del CHANGELOG", () => {
    expect(versionJson.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(versionJson.notas.length).toBeGreaterThanOrEqual(3);
    for (const nota of versionJson.notas) {
      expect(nota.length).toBeGreaterThan(10);
      expect(nota).not.toMatch(/[*`]/); // sin markdown crudo en el diálogo
    }
  });

  it("las notas salen de la sección de esta versión del CHANGELOG", () => {
    const inicio = changelog.indexOf(`## [${pkg.version}]`);
    expect(inicio).toBeGreaterThanOrEqual(0); // el CHANGELOG tiene la sección
    const seccion = changelog.slice(inicio).split("\n## [")[0];
    const viñetas = seccion
      .split("\n")
      .filter((l: string) => l.trimStart().startsWith("- "))
      .map((l: string) => l.trimStart().slice(2))
      .map((l: string) => l.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`(.+?)`/g, "$1").trim());
    expect(versionJson.notas).toEqual(viñetas); // mismas viñetas, sin desincronizar
  });
});
