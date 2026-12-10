#!/usr/bin/env node
/**
 * Seed de Neon (fuente de verdad) desde la semilla empaquetada — idempotente.
 *
 * Uso (desde la raíz del repo, con DATABASE_URL en .env):
 *     node herramientas/ingesta/sembrar-neon.mjs
 *
 * Qué hace:
 *   1. Recorre el historial git de public/data/precons.json (cada commit = una
 *      versión publicada de la base) y reconstruye, para cada registro de cada
 *      tabla, la versión en la que entró o cambió por última vez.
 *   2. Compara con el estado actual de Neon y aplica SOLO las diferencias:
 *      upsert de registros nuevos/cambiados (con su versionBase), y baja
 *      (activo=false + bump de versión) de los que desaparecieron del listado.
 *   3. Registra cada versión publicada en la tabla VersionBase (fecha del
 *      commit, descripción y sha256 de la semilla de esa versión).
 *
 * Idempotencia (AGENTS.md §10.4): ejecutarlo N veces produce el mismo estado;
 * la segunda corrida no cambia nada (0 upserts, 0 bajas).
 */

import "dotenv/config";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../../src/generated/prisma/client.js";

const TABLAS = ["sobreGrupos", "grupos", "subGrupos", "renglones"];
const MODELO = {
  sobreGrupos: "sobreGrupo",
  grupos: "grupo",
  subGrupos: "subGrupo",
  renglones: "renglon",
};

/** Ejecuta git y devuelve su stdout como texto. */
function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 << 20 });
}

/** Lista de versiones publicadas de la semilla (sha del commit, fecha, JSON). */
function versionesHistoricas() {
  const log = git("log", "--format=%H|%cI", "--reverse", "--", "public/data/precons.json")
    .trim()
    .split("\n")
    .filter(Boolean);
  return log.map((linea) => {
    const [sha, fecha] = linea.split("|");
    const contenido = git("show", `${sha}:public/data/precons.json`);
    const base = JSON.parse(contenido);
    return {
      sha,
      fecha: new Date(fecha),
      version: base.meta.versionBase,
      fechaSeed: base.meta.fecha,
      base,
      sha256: createHash("sha256").update(contenido).digest("hex"),
    };
  });
}

/** Compara un registro del seed con el estado en DB (campos de contenido). */
function igualContenido(modelo, seed, db) {
  if (modelo === "renglon") {
    for (const campo of ["total", "sinMat", "mat", "mo", "eq", "peso"]) {
      const a = seed[campo];
      const b = db[campo];
      if (a == null && b == null) continue;
      if (a == null || b == null) return false;
      if (Math.abs(Number(b) - a) > 1e-9) return false;
    }
    return (
      seed.descripcion === db.descripcion &&
      (seed.unidad ?? null) === db.unidad &&
      seed.subGrupoId === db.subGrupoId
    );
  }
  const padre = modelo === "sobreGrupo" ? null : modelo === "grupo" ? "sobreGrupoId" : "grupoId";
  return (
    seed.descripcion === db.descripcion && (padre === null || seed[padre] === db[padre])
  );
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL (defínela en .env — nunca en el repo).");
    process.exit(1);
  }

  const versiones = versionesHistoricas();
  console.log(
    `Historial de la semilla: ${versiones.length} versiones ` +
      `(v${versiones[0].version} … v${versiones[versiones.length - 1].version})`
  );

  // ── 1. Versión de cada registro: última versión donde cambió ─────────────────
  const versionPorRegistro = {}; // tabla → Map(codigo → versionBase)
  const anterior = {}; // tabla → Map(codigo → registro de la versión previa)
  for (const v of versiones) {
    for (const tabla of TABLAS) {
      if (!versionPorRegistro[tabla]) versionPorRegistro[tabla] = new Map();
      if (!anterior[tabla]) anterior[tabla] = new Map();
      for (const reg of v.base[tabla]) {
        const previo = anterior[tabla].get(reg.codigo);
        if (!previo || JSON.stringify(previo) !== JSON.stringify(reg)) {
          versionPorRegistro[tabla].set(reg.codigo, v.version);
        }
        anterior[tabla].set(reg.codigo, reg);
      }
    }
  }
  const actual = versiones[versiones.length - 1];
  console.log(
    `Semilla actual: v${actual.version} · ${actual.base.sobreGrupos.length} secciones · ` +
      `${actual.base.renglones.length.toLocaleString("es")} renglones`
  );

  const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }) });

  try {
    // ── 2. Estado actual en Neon y diferencias ────────────────────────────────
    let upserts = 0, bajas = 0, intactos = 0;

    for (const tabla of TABLAS) {
      const modelo = MODELO[tabla];
      const enSeed = new Map(actual.base[tabla].map((r) => [r.codigo, r]));
      const enDb = await prisma[modelo].findMany();
      const porCodigo = new Map(enDb.map((r) => [r.codigo, r]));

      // Registros nuevos o cambiados → upsert
      const aCrear = [];
      const aActualizar = [];
      for (const reg of enSeed.values()) {
        const dbReg = porCodigo.get(reg.codigo);
        const version = versionPorRegistro[tabla].get(reg.codigo) ?? actual.version;
        if (!dbReg) {
          const datos = { ...reg, orden: undefined, versionBase: version, activo: true };
          delete datos.orden;
          if (modelo === "sobreGrupo") {
            datos.orden = [...enSeed.keys()].indexOf(reg.codigo);
          }
          aCrear.push(datos);
        } else if (!igualContenido(modelo, reg, dbReg) || dbReg.versionBase !== version || !dbReg.activo) {
          const datos = { versionBase: version, activo: true };
          if (modelo === "renglon") {
            Object.assign(datos, {
              descripcion: reg.descripcion,
              unidad: reg.unidad ?? null,
              subGrupoId: reg.subGrupoId,
              total: reg.total, sinMat: reg.sinMat, mat: reg.mat, mo: reg.mo, eq: reg.eq, peso: reg.peso,
            });
          } else if (modelo === "sobreGrupo") {
            datos.descripcion = reg.descripcion;
            datos.orden = [...enSeed.keys()].indexOf(reg.codigo);
          } else if (modelo === "grupo") {
            Object.assign(datos, { descripcion: reg.descripcion, sobreGrupoId: reg.sobreGrupoId });
          } else {
            Object.assign(datos, { descripcion: reg.descripcion, grupoId: reg.grupoId });
          }
          aActualizar.push({ where: { codigo: reg.codigo }, data: datos });
        } else {
          intactos++;
        }
      }

      // Registros que desaparecieron del listado → baja (tombstone) con bump de versión
      for (const dbReg of enDb) {
        if (!enSeed.has(dbReg.codigo) && dbReg.activo) {
          aActualizar.push({
            where: { codigo: dbReg.codigo },
            data: { activo: false, versionBase: actual.version },
          });
        }
      }

      if (aCrear.length) {
        for (let i = 0; i < aCrear.length; i += 500) {
          await prisma[modelo].createMany({ data: aCrear.slice(i, i + 500) });
        }
      }
      for (const u of aActualizar) await prisma[modelo].update(u);

      upserts += aCrear.length + aActualizar.filter((u) => u.data.activo !== false).length;
      bajas += aActualizar.filter((u) => u.data.activo === false).length;
      console.log(
        `  ${modelo}: ${aCrear.length} nuevos · ` +
          `${aActualizar.filter((u) => u.data.activo !== false).length} actualizados · ` +
          `${aActualizar.filter((u) => u.data.activo === false).length} bajas · ${enSeed.size} en semilla`
      );
    }

    // ── 3. Registro de versiones publicadas (tabla VersionBase) ───────────────
    const existentes = new Set(
      (await prisma.versionBase.findMany({ select: { version: true } })).map((v) => v.version)
    );
    const nuevas = versiones
      .filter((v) => !existentes.has(v.version))
      .map((v) => ({
        version: v.version,
        fecha: v.fecha,
        descripcion: `Seed v${v.version} · ${v.base.sobreGrupos.length} secciones · ${v.base.renglones.length} renglones`,
        sha256: v.sha256,
      }));
    if (nuevas.length) await prisma.versionBase.createMany({ data: nuevas });

    // ── 4. Verificación final ─────────────────────────────────────────────────
    const [sg, g, sg2, r, vb] = await Promise.all([
      prisma.sobreGrupo.count({ where: { activo: true } }),
      prisma.grupo.count({ where: { activo: true } }),
      prisma.subGrupo.count({ where: { activo: true } }),
      prisma.renglon.count({ where: { activo: true } }),
      prisma.versionBase.count(),
    ]);
    console.log("\nEstado en Neon (activos):");
    console.log(`  ${sg} secciones · ${g} grupos · ${sg2} sub grupos · ${r.toLocaleString("es")} renglones · ${vb} versiones registradas`);
    console.log(`Resumen de esta corrida: ${upserts} upserts · ${bajas} bajas · ${intactos} intactos`);

    const cuadra =
      sg === actual.base.sobreGrupos.length &&
      g === actual.base.grupos.length &&
      sg2 === actual.base.subGrupos.length &&
      r === actual.base.renglones.length;
    console.log(cuadra ? "✓ Coincide con la semilla empaquetada." : "✗ NO coincide con la semilla empaquetada — revisar.");
    process.exitCode = cuadra ? 0 : 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error("ERROR:", e);
  process.exit(1);
});
