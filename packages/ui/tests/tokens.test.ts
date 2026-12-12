/**
 * Invariantes de los tokens — F-C.3.
 *
 * El CSS es la fuente de verdad y ESTE test la vigila: parsa
 * tokens.css y verifica (1) simetría de temas — todo token con
 * variante oscura declarado en :root existe en .dark y viceversa —,
 * (2) que cada valor de color sea un oklch bien formado y (3) el
 * CONTRASTE WCAG de los pares críticos, calculando oklch →
 * luminancia (Björn Ottosson). Cambiar un tono sin mantener el
 * contraste rompe este test, no la vista de un usuario con
 * dificultad para leer.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, it, expect } from "vitest";

const rutaTokens = join(
  dirname(fileURLToPath(import.meta.url)),
  "../src/tokens.css",
);
const css = readFileSync(rutaTokens, "utf-8");

/** Quita comentarios para parsear limpio. */
function sinComentarios(texto: string): string {
  return texto.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Extrae las custom properties de un selector (:root o .dark). */
function tokensDe(bloque: string): Record<string, string> {
  const salida: Record<string, string> = {};
  const re = /(--[\w-]+)\s*:\s*([^;]+);/g;
  for (const [, nombre, valor] of bloque.matchAll(re)) {
    salida[nombre] = valor.trim();
  }
  return salida;
}

const raiz = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? "";
const oscuro = css.match(/\.dark\s*\{([\s\S]*?)\}/)?.[1] ?? "";
const claro = tokensDe(sinComentarios(raiz));
const dark = tokensDe(sinComentarios(oscuro));

/** Tokens ESTRUCTURALES: un solo valor, sin variante oscura. */
const ESTRUCTURALES = new Set([
  "--ui-glass-blur",
  "--ui-glass-blur-fuerte",
  "--ui-glass-saturacion",
  "--ui-fuente",
  "--ui-fuente-mono",
  "--ui-radio",
  "--ui-radio-suave",
  "--ui-radio-pill",
  "--ui-transicion",
]);

/** oklch(L C H [/ a]) → luminancia relativa (Björn Ottosson). */
function luminancia(valor: string): number {
  const partes = valor.match(
    /oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*[\d.%]+\s*)?\)/,
  );
  if (!partes) throw new Error(`valor no oklch: ${valor}`);
  const [, Ls, Cs, Hs] = partes;
  const L = Number(Ls);
  const C = Number(Cs);
  const H = (Number(Hs) * Math.PI) / 180;
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bAzul = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return (
    0.2126 * Math.max(r, 0) + 0.7152 * Math.max(g, 0) + 0.0722 * Math.max(bAzul, 0)
  );
}

/** Ratio de contraste WCAG entre dos valores oklch. */
function contraste(texto: string, fondo: string): number {
  const y1 = luminancia(texto);
  const y2 = luminancia(fondo);
  const [alta, baja] = y1 > y2 ? [y1, y2] : [y2, y1];
  return (alta + 0.05) / (baja + 0.05);
}

/** Comprueba un par de un tema, con el mínimo exigido. */
function exigir(tema: Record<string, string>, texto: string, fondo: string, minimo: number, contexto: string) {
  const ratio = contraste(tema[texto], tema[fondo]);
  expect(ratio, `${contexto}: ${texto} sobre ${fondo}`).toBeGreaterThanOrEqual(minimo);
  return ratio;
}

describe("simetría de temas (tokens.css)", () => {
  it("todo token de :root con variante oscura existe en .dark", () => {
    const sinDark = Object.keys(claro).filter(
      (t) => !ESTRUCTURALES.has(t) && !(t in dark),
    );
    expect(sinDark).toEqual([]);
  });

  it("todo token de .dark existe en :root (nada huérfano en oscuro)", () => {
    const huerfanos = Object.keys(dark).filter(
      (t) => !(t in claro) && !ESTRUCTURALES.has(t),
    );
    expect(huerfanos).toEqual([]);
  });

  it("los estructurales viven SOLO en :root", () => {
    for (const t of ESTRUCTURALES) {
      expect(claro[t], `${t} en :root`).toBeTruthy();
      expect(dark[t], `${t} no debe estar en .dark`).toBeUndefined();
    }
  });
});

describe("valores de color bien formados", () => {
  it("los tokens de color son oklch(...) válido", () => {
    const colorOk = /(^--ui-(marca|acento|exito|alerta|peligro|fondo|texto|superficie|borde|entrada|foco|glass|orbe|rejilla))/;
    for (const [nombre, valor] of Object.entries(claro)) {
      if (colorOk.test(nombre) && !ESTRUCTURALES.has(nombre)) {
        expect(valor, `${nombre} = ${valor}`).toMatch(/^oklch\(/);
        expect(valor, `${nombre} cierra oklch`).toContain(")");
      }
    }
  });

  it("la elevación son sombras oklch (composición con medidas)", () => {
    for (const [nombre, valor] of Object.entries(claro)) {
      if (nombre.startsWith("--ui-elevacion")) {
        expect(valor, `${nombre} usa oklch`).toContain("oklch(");
      }
    }
  });

  it("la elevación 4-5 lleva glow de marca (el neón es sombra)", () => {
    expect(claro["--ui-elevacion-5"]).toContain("0.55 0.28 295");
    expect(dark["--ui-elevacion-5"]).toContain("0.72 0.28 295");
  });
});

describe("contraste WCAG — tema CLARO (regla 4 de tokens.css)", () => {
  it("texto sobre fondo: AAA (≥7:1)", () => {
    exigir(claro, "--ui-texto", "--ui-fondo", 7, "claro");
  });

  it("texto-suave, marca, exito y peligro como texto: AA (≥4.5:1)", () => {
    exigir(claro, "--ui-texto-suave", "--ui-fondo", 4.5, "claro");
    exigir(claro, "--ui-marca", "--ui-fondo", 4.5, "claro");
    exigir(claro, "--ui-exito", "--ui-fondo", 4.5, "claro");
    exigir(claro, "--ui-peligro", "--ui-fondo", 4.5, "claro");
  });

  it("alerta como texto: AA-grande (≥3:1) — documentado en tokens.css", () => {
    exigir(claro, "--ui-alerta", "--ui-fondo", 3, "claro (alerta)");
  });

  it("pares de relleno (texto sobre el tono): AA (≥4.5:1)", () => {
    exigir(claro, "--ui-marca-texto", "--ui-marca", 4.5, "claro");
    exigir(claro, "--ui-acento-texto", "--ui-acento", 4.5, "claro");
    exigir(claro, "--ui-exito-texto", "--ui-exito", 4.5, "claro");
    exigir(claro, "--ui-alerta-texto", "--ui-alerta", 4.5, "claro");
    exigir(claro, "--ui-peligro-texto", "--ui-peligro", 4.5, "claro");
  });
});

describe("contraste WCAG — tema OSCURO", () => {
  it("texto sobre fondo: AAA (≥7:1)", () => {
    exigir(dark, "--ui-texto", "--ui-fondo", 7, "oscuro");
  });

  it("todos los tonos como texto (incluido alerta): AA (≥4.5:1)", () => {
    exigir(dark, "--ui-texto-suave", "--ui-fondo", 4.5, "oscuro");
    exigir(dark, "--ui-marca", "--ui-fondo", 4.5, "oscuro");
    exigir(dark, "--ui-acento", "--ui-fondo", 4.5, "oscuro");
    exigir(dark, "--ui-exito", "--ui-fondo", 4.5, "oscuro");
    exigir(dark, "--ui-alerta", "--ui-fondo", 4.5, "oscuro");
    exigir(dark, "--ui-peligro", "--ui-fondo", 4.5, "oscuro");
  });

  it("pares de relleno (texto sobre el tono): AA (≥4.5:1)", () => {
    exigir(dark, "--ui-marca-texto", "--ui-marca", 4.5, "oscuro");
    exigir(dark, "--ui-acento-texto", "--ui-acento", 4.5, "oscuro");
    exigir(dark, "--ui-exito-texto", "--ui-exito", 4.5, "oscuro");
    exigir(dark, "--ui-alerta-texto", "--ui-alerta", 4.5, "oscuro");
    exigir(dark, "--ui-peligro-texto", "--ui-peligro", 4.5, "oscuro");
  });
});

describe("contraste reportado (transparencia de los defaults)", () => {
  it("imprime los ratios del sistema default para el README", () => {
    const ratios = {
      "claro texto/fondo": contraste(claro["--ui-texto"], claro["--ui-fondo"]).toFixed(2),
      "claro marca/fondo": contraste(claro["--ui-marca"], claro["--ui-fondo"]).toFixed(2),
      "oscuro texto/fondo": contraste(dark["--ui-texto"], dark["--ui-fondo"]).toFixed(2),
      "oscuro alerta/fondo": contraste(dark["--ui-alerta"], dark["--ui-fondo"]).toFixed(2),
    };
    expect(Object.values(ratios).length).toBe(4);
    // smoke: los valores del README son los reales del sistema
    expect(ratios["claro texto/fondo"]).toBe("18.04");
    expect(ratios["oscuro alerta/fondo"]).toBe("9.74");
  });
});
