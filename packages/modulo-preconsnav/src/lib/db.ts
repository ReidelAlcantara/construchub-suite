/**
 * Capa de datos local con Dexie (IndexedDB) — corazón del modo offline-first.
 * La base PRECONS III se carga UNA vez desde el seed empaquetado (/public/data/precons.json)
 * y a partir de ahí toda la app funciona sin conexión.
 */
import { rutaInterna } from "../rutas"
import Dexie, { type Table } from "dexie";
import type { Grupo, Renglon, SobreGrupo, SubGrupo } from "./tipos";

/** Base IndexedDB con las tablas de la jerarquía PRECONS. */
class BasePreconsDB extends Dexie {
  sobreGrupos!: Table<SobreGrupo, string>;
  grupos!: Table<Grupo, string>;
  subGrupos!: Table<SubGrupo, string>;
  renglones!: Table<Renglon, string>;
  _meta!: Table<{ clave: string; valor: number | string }, string>;

  constructor() {
    super("preconsnav");
    // v1: esquema inicial; v2: se añade _meta para registrar la versión de la base instalada
    this.version(1).stores({
      sobreGrupos: "codigo",
      grupos: "codigo, sobreGrupoId",
      subGrupos: "codigo, grupoId",
      renglones: "codigo, subGrupoId, unidad",
    });
    this.version(2).stores({
      sobreGrupos: "codigo",
      grupos: "codigo, sobreGrupoId",
      subGrupos: "codigo, grupoId",
      renglones: "codigo, subGrupoId, unidad",
      _meta: "clave", // tabla interna con clave primaria inline (clave/valor)
    });
  }
}

/** Instancia única compartida por toda la app. */
export const db = new BasePreconsDB();

/** Versión de la base instalada actualmente en el dispositivo (null si vacía). */
export async function versionInstalada(): Promise<number | null> {
  const fila = await db._meta.get("versionBase").catch(() => null);
  return fila?.valor != null ? Number(fila.valor) : null;
}

/**
 * Carga el seed de la base PRECONS en IndexedDB (idempotente: solo si cambia la versión).
 * Se llama al iniciar la app; con la base ya vigente no hace nada (arranque instantáneo).
 */
export async function cargarBaseSiHaceFalta(): Promise<{ cargada: boolean; versionBase: number }> {
  const respuesta = await fetch(rutaInterna("/data/precons.json"));
  if (!respuesta.ok) throw new Error(`No se pudo leer el seed: HTTP ${respuesta.status}`);
  const base = (await respuesta.json()) as import("./tipos").BasePrecons;
  const meta = base.meta ?? { versionBase: 1 };

  const actual = await versionInstalada();
  if (actual === meta.versionBase) {
    // Ya está vigente: evitar recarga innecesaria (arranque offline instantáneo)
    const total = await db.renglones.count();
    if (total > 0) return { cargada: false, versionBase: meta.versionBase };
  }

  // Carga atómica: todo en una transacción, si falla no deja la base a medias
  await db.transaction("rw", [db.sobreGrupos, db.grupos, db.subGrupos, db.renglones], async () => {
    await Promise.all([
      db.sobreGrupos.clear(),
      db.grupos.clear(),
      db.subGrupos.clear(),
      db.renglones.clear(),
    ]);
    await db.sobreGrupos.bulkAdd(base.sobreGrupos);
    await db.grupos.bulkAdd(base.grupos);
    await db.subGrupos.bulkAdd(base.subGrupos);
    await db.renglones.bulkAdd(base.renglones);
  });

  // Registrar la versión instalada (tabla interna _meta)
  await db._meta.put({ clave: "versionBase", valor: meta.versionBase }, "versionBase");
  return { cargada: true, versionBase: meta.versionBase };
}

/** Conteos totales para las pantallas de bienvenida y ajustes. */
export async function contarBase(): Promise<{
  renglones: number;
  subGrupos: number;
  grupos: number;
  secciones: number;
}> {
  const [renglones, subGrupos, grupos, secciones] = await Promise.all([
    db.renglones.count(),
    db.subGrupos.count(),
    db.grupos.count(),
    db.sobreGrupos.count(),
  ]);
  return { renglones, subGrupos, grupos, secciones };
}
