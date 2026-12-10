#!/usr/bin/env node
/**
 * Generador del paquete de versión de la app (Sección 12).
 *
 * Fuentes de verdad: package.json (versión) y CHANGELOG.md (notas + fecha
 * de cada versión). Tres salidas (con --salida <archivo> se escriben a
 * disco en UTF-8 directo, sin paso por consola):
 *
 *   node generar-version.mjs [--salida public/version.json]
 *     → escribe public/version.json {version, fecha, notas[]} (lo que
 *       consulta la web para descubrir versiones nuevas).
 *
 *   node generar-version.mjs --notas-escritorio --salida notas.txt
 *     → escribe las notas como texto plano (cuerpo de la release).
 *
 *   node generar-version.mjs --latest --sig <ruta.exe.sig> --exe <nombre.exe>
 *                            --salida latest.json
 *     → escribe latest.json (manifiesto del auto-updater de escritorio,
 *       con las notas incluidas en el campo "notes").
 *
 * La app y el CI usan el MISMO extractor: notas idénticas en la web,
 * la release y el updater.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const raiz = path.resolve(import.meta.dirname, "../..");
const pkg = JSON.parse(readFileSync(path.join(raiz, "package.json"), "utf8"));
const changelog = readFileSync(path.join(raiz, "CHANGELOG.md"), "utf8");

/** Escribe (o imprime) el resultado según --salida. */
function emitir(texto, porDefecto) {
  const i = process.argv.indexOf("--salida");
  if (i !== -1 && process.argv[i + 1]) {
    writeFileSync(process.argv[i + 1], texto + "\n");
    return;
  }
  if (porDefecto) {
    writeFileSync(porDefecto, texto + "\n");
    return;
  }
  process.stdout.write(texto + "\n");
}

/** Extrae la sección `## [X.Y.Z] — fecha · título` del CHANGELOG. */
function seccionDeVersion(version) {
  const inicio = changelog.indexOf(`## [${version}]`);
  if (inicio === -1) throw new Error(`El CHANGELOG no tiene la sección [${version}]: bump incompleto`);
  const resto = changelog.slice(inicio);
  const fin = resto.indexOf("\n## [", 1);
  return fin === -1 ? resto : resto.slice(0, fin);
}

/** Limpia el markdown básico de las notas (**negritas**, `código`). */
function limpiar(texto) {
  return texto
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\[(.+?)\]\((.+?)\)/g, "$1")
    .trim();
}

/** Notas de una versión: viñetas de su sección del CHANGELOG. */
function notasDe(version) {
  const seccion = seccionDeVersion(version);
  return seccion
    .split("\n")
    .filter((l) => l.trimStart().startsWith("- "))
    .map((l) => limpiar(l.trimStart().slice(2)))
    .filter((l) => l.length > 0);
}

/** Fecha de una versión (del encabezado de su sección: "## [X] — FECHA · …"). */
function fechaDe(version) {
  const encabezado = seccionDeVersion(version).split("\n")[0];
  const m = encabezado.match(/—\s*(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
}

const version = pkg.version;
const notas = notasDe(version);
if (notas.length === 0) throw new Error(`La sección [${version}] del CHANGELOG no tiene viñetas`);
const fecha = fechaDe(version);
if (!fecha) throw new Error(`La sección [${version}] del CHANGELOG no lleva fecha`);

const modo = process.argv[2] ?? "";

if (modo === "--notas-escritorio") {
  // Cuerpo de la release de escritorio: encabezado + viñetas + pie útil
  const cuerpo = [
    `PreconsNav ${version} para Windows.`,
    "",
    ...notas.map((n) => `• ${n}`),
    "",
    "Instaladores: NSIS (.exe, recomendado) y MSI (.msi). Verifica las descargas con SHA256SUMS.txt.",
    "El historial completo está en el CHANGELOG del repo principal.",
  ].join("\n");
  emitir(cuerpo);
} else if (modo === "--latest") {
  // Manifiesto del auto-updater (lo publica el repo de releases en main)
  const iSig = process.argv.indexOf("--sig");
  const iExe = process.argv.indexOf("--exe");
  const sigRuta = iSig !== -1 ? process.argv[iSig + 1] : "";
  const exe = iExe !== -1 ? process.argv[iExe + 1] : "";
  if (!sigRuta || !exe || !exe.endsWith("-setup.exe")) {
    throw new Error("Uso: generar-version.mjs --latest --sig <archivo.sig> --exe <nombre-setup.exe> [--salida latest.json]");
  }
  const firma = readFileSync(sigRuta, "utf8").trim();
  const manifiesto = {
    version,
    notes: notas.map((n) => `• ${n}`).join("\n"),
    pub_date: new Date().toISOString(),
    platforms: {
      "windows-x86_64": {
        signature: firma,
        url: `https://github.com/ReidelAlcantara/preconsnav-releases/releases/download/v${version}/${exe}`,
      },
    },
  };
  emitir(JSON.stringify(manifiesto, null, 2));
} else if (modo === "") {
  // Paquete de versión de la web (public/version.json)
  emitir(JSON.stringify({ version, fecha, notas }), path.join(raiz, "public", "version.json"));
  console.log(`✓ public/version.json · v${version} · ${notas.length} notas`);
} else {
  throw new Error(`Modo desconocido: ${modo}`);
}
