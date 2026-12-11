/**
 * Base sintética para los tests — F-C.1.
 *
 * Mínima pero realista: los códigos miman el formato oficial (01/011/
 * 0111/011111, 42/426/4260/426083) e incluye tildes y un código de 6
 * dígitos para cubrir los casos de la búsqueda y los códigos.
 */

import type { BasePrecons, BasePreconsVersionada, Renglon } from "../src/tipos";

function renglon(
  codigo: string,
  descripcion: string,
  unidad: string,
  subGrupoId: string,
  total: number,
  mo: number,
  eq: number,
  mat = 0,
): Renglon {
  return {
    codigo,
    descripcion,
    unidad,
    subGrupoId,
    total,
    sinMat: mo + eq,
    mat,
    mo,
    eq,
    peso: 0,
  };
}

export const BASE_SINTETICA: BasePrecons = {
  meta: {
    versionBase: 1,
    fecha: "2026-12-11T00:00:00.000Z",
    fuente: "base sintética (tests del paquete)",
    secciones: ["01", "42"],
  },
  sobreGrupos: [
    { codigo: "01", descripcion: "MOVIMIENTO DE TIERRA Y TRABAJOS AUXILIARES" },
    { codigo: "42", descripcion: "PLANTA EXTERIOR" },
  ],
  grupos: [
    { codigo: "011", descripcion: "TRABAJOS PRELIMINARES", sobreGrupoId: "01" },
    { codigo: "012", descripcion: "EXCAVACIONES", sobreGrupoId: "01" },
    { codigo: "426", descripcion: "EMPATES DE CABLES AEREOS", sobreGrupoId: "42" },
  ],
  subGrupos: [
    { codigo: "0111", descripcion: "CHAPEA", grupoId: "011" },
    { codigo: "0121", descripcion: "EXCAVACIÓN EN ZANJAS", grupoId: "012" },
    { codigo: "4260", descripcion: "DERECHO DE POLIETILENO", grupoId: "426" },
  ],
  renglones: [
    renglon("011111", "DE MANIGUA MANUAL", "100 m2", "0111", 26.81, 26.81, 0),
    renglon("011112", "DE MANIGUA CON MAQUINA", "100 m2", "0111", 41.5, 8.5, 33),
    renglon("012101", "EXCAVACIÓN EN ZANJAS PARA TUBERÍA", "m3", "0121", 120.25, 60, 60.25),
    renglon("426083", "DE 600 PARES CON CABLE DE 400 PARES", "km", "4260", 12345.68, 1500, 845.68, 9000),
  ],
};

/**
 * Base versionada para los tests de semántica de versiones — UNA FILA
 * POR CÓDIGO (como la BD real: codigo es @id y versionBase marca el
 * último cambio; nunca hay duplicados por versión):
 *   - v1: la base sintética completa.
 *   - v2: el renglón 011111 cambió de precio (30), el 011112 se dio de
 *     baja (tombstone: activo=false, versionBase=2) y se añadió el
 *     012102. Versión vigente: 2.
 */
export const BASE_VERSIONADA: BasePreconsVersionada = {
  version: { version: 2, fecha: "2026-12-11T12:00:00.000Z", descripcion: "tanda de pruebas" },
  sobreGrupos: BASE_SINTETICA.sobreGrupos.map((s) => ({ ...s, versionBase: 1, activo: true })),
  grupos: BASE_SINTETICA.grupos.map((g) => ({ ...g, versionBase: 1, activo: true })),
  subGrupos: BASE_SINTETICA.subGrupos.map((s) => ({ ...s, versionBase: 1, activo: true })),
  renglones: [
    ...BASE_SINTETICA.renglones.map((r) => {
      if (r.codigo === "011111") {
        // v2: cambio de precio — MISMA fila, versionBase 2
        return { ...r, total: 30, sinMat: 30, mo: 30, eq: 0, versionBase: 2, activo: true };
      }
      if (r.codigo === "011112") {
        // v2: baja — la fila queda como tombstone
        return { ...r, versionBase: 2, activo: false };
      }
      return { ...r, versionBase: 1, activo: true };
    }),
    // v2: alta nueva
    {
      ...renglon("012102", "RELLENO Y COMPACTACIÓN", "m3", "0121", 88.8, 40, 48.8),
      versionBase: 2,
      activo: true,
    },
  ],
};
