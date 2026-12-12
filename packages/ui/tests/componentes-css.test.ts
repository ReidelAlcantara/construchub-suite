/**
 * Invariantes de las clases de componentes — F-C.3.
 *
 * componentes.css debe consumir SOLO tokens --ui-* que existen en
 * tokens.css (un typo en un var() = estilo mudo en producción), y las
 * clases que los componentes React envuelven tienen que existir de
 * verdad. Estilos.css debe importar los dos archivos para el import
 * único de las apps.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, it, expect } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const cssTokens = readFileSync(join(dir, "../src/tokens.css"), "utf-8");
const cssComp = readFileSync(join(dir, "../src/componentes.css"), "utf-8");
const cssEstilos = readFileSync(join(dir, "../src/estilos.css"), "utf-8");

/** Nombres de tokens definidos (union :root + .dark). */
function tokensDefinidos(css: string): Set<string> {
  const salida = new Set<string>();
  for (const [, nombre] of css.matchAll(/(--[\w-]+)\s*:/g)) {
    salida.add(nombre);
  }
  return salida;
}

describe("tokens usados por las clases", () => {
  it("cada var(--ui-*) de componentes.css existe en tokens.css", () => {
    const definidos = tokensDefinidos(cssTokens);
    const usados = new Set<string>();
    for (const [, nombre] of cssComp.matchAll(/var\(\s*(--[\w-]+)\s*(?:,|\))/g)) {
      usados.add(nombre);
    }
    expect(usados.size).toBeGreaterThan(10); // usa el sistema de verdad
    const fantasma = [...usados].filter((t) => !definidos.has(t));
    expect(fantasma, "tokens inexistentes referenciados").toEqual([]);
  });

  it("cada clase .ui-* que el CSS declara existe (selectores base)", () => {
    const declaradas = new Set<string>();
    for (const [, clase] of cssComp.matchAll(/\.((?:dark )?ui-[\w-]+)/g)) {
      declaradas.add(clase);
    }
    const requeridas = [
      "ui-glass",
      "ui-glass-fuerte",
      "ui-brillo",
      "ui-fondo-ambiente",
      "ui-fondo-rejilla",
      "ui-texto-gradiente",
      "ui-tarjeta",
      "ui-tarjeta--fuerte",
      "ui-tarjeta--solida",
      "ui-tarjeta--interactiva",
      "ui-boton",
      "ui-boton--sm",
      "ui-boton--md",
      "ui-boton--lg",
      "ui-boton--primaria",
      "ui-boton--superficie",
      "ui-boton--fantasma",
      "ui-boton--peligro",
      "ui-insignia",
      "ui-insignia--marca",
      "ui-insignia--exito",
      "ui-insignia--alerta",
      "ui-insignia--peligro",
      "ui-insignia--neutro",
      "ui-kbd",
    ];
    const faltantes = requeridas.filter((c) => !declaradas.has(c));
    expect(faltantes, "clases requeridas ausentes").toEqual([]);
  });

  it("la tarjeta usa el vidrio real: backdrop-filter con tokens", () => {
    expect(cssComp).toMatch(
      /\.ui-tarjeta\s*{[^}]*backdrop-filter:\s*blur\(var\(--ui-glass-blur\)\)/s,
    );
    expect(cssComp).toMatch(/\.ui-tarjeta--solida\s*{[^}]*backdrop-filter:\s*none/s);
  });

  it("foco visible: botón y tarjeta interactiva tienen :focus-visible", () => {
    expect(cssComp).toMatch(/\.ui-boton:focus-visible\s*{/);
    expect(cssComp).toMatch(/\.ui-tarjeta--interactiva:focus-visible\s*{/);
  });

  it("hover de tarjeta interactiva: lift + borde encendido (glass-hover de CO)", () => {
    expect(cssComp).toMatch(/\.ui-tarjeta--interactiva:hover\s*{[^}]*translateY\(-2px\)/s);
    expect(cssComp).toMatch(/\.ui-tarjeta--interactiva:hover\s*{[^}]*--ui-marca/s);
  });

  it("el tono alerta de insignia se enciende solo en oscuro (regla 4)", () => {
    expect(cssComp).toMatch(/\.ui-insignia--alerta\s*{[^}]*--ui-texto/s);
    expect(cssComp).toMatch(/\.dark \.ui-insignia--alerta\s*{[^}]*--ui-alerta/s);
  });

  it("el botón deshabilitado no captura el puntero", () => {
    expect(cssComp).toMatch(/\.ui-boton:disabled\s*{[^}]*pointer-events:\s*none/s);
  });
});

describe("estilos.css (import único de las apps)", () => {
  it("importa tokens y componentes", () => {
    expect(cssEstilos).toContain('"./tokens.css"');
    expect(cssEstilos).toContain('"./componentes.css"');
  });
});
