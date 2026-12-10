/**
 * GET /api/sync?desde=N — diff de la base PRECONS III desde la versión N.
 *
 * Núcleo de la sincronización inteligente (ADR-003/ADR-004): el cliente envía
 * la versión que tiene instalada y recibe SOLO el delta hasta la vigente:
 *
 *   - upserts: registros activos cuyo contenido cambió después de N.
 *   - borrados: códigos dados de baja (activo=false) después de N.
 *
 * El cliente aplica el diff en una transacción atómica de IndexedDB, de modo
 * que un diff a medias nunca corrompe la base local. Respuesta cacheable por
 * URL (mismo `desde` → mismo diff) para servir las repetidas desde el CDN.
 *
 * Campos idénticos a los tipos del cliente (src/lib/tipos.ts): la aplicación
 * del diff es un bulkPut/bulkDelete directo, sin traducción.
 */
import { NextResponse } from "next/server";
import { obtenerPrisma } from "@/lib/servidor/db";

// Cache del CDN: 1 h fresco, 24 h sirviendo vieja mientras revalida.
// CORS abierto: los datos son públicos y el escritorio (Tauri, origen propio)
// consulta esta API desde su WebView contra la web de producción.
const CACHE = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";
const CORS = { "Cache-Control": CACHE, "Access-Control-Allow-Origin": "*" };

export async function GET(request: Request) {
  // `desde` saneado: entero ≥ 0 (0 = desde el principio, base vacía)
  const bruto = Number(new URL(request.url).searchParams.get("desde") ?? "0");
  const desde = Number.isFinite(bruto) && bruto > 0 ? Math.floor(bruto) : 0;

  try {
    const prisma = obtenerPrisma();
    const [meta, sobreGrupos, grupos, subGrupos, renglones, bajas] = await Promise.all([
      prisma.versionBase.findFirst({ orderBy: { version: "desc" } }),
      prisma.sobreGrupo.findMany({ where: { versionBase: { gt: desde }, activo: true } }),
      prisma.grupo.findMany({ where: { versionBase: { gt: desde }, activo: true } }),
      prisma.subGrupo.findMany({ where: { versionBase: { gt: desde }, activo: true } }),
      prisma.renglon.findMany({ where: { versionBase: { gt: desde }, activo: true } }),
      Promise.all([
        prisma.sobreGrupo.findMany({ where: { versionBase: { gt: desde }, activo: false }, select: { codigo: true } }),
        prisma.grupo.findMany({ where: { versionBase: { gt: desde }, activo: false }, select: { codigo: true } }),
        prisma.subGrupo.findMany({ where: { versionBase: { gt: desde }, activo: false }, select: { codigo: true } }),
        prisma.renglon.findMany({ where: { versionBase: { gt: desde }, activo: false }, select: { codigo: true } }),
      ]),
    ]);
    if (!meta) {
      return NextResponse.json({ error: "La base no tiene versiones publicadas." }, { status: 503 });
    }

    return NextResponse.json(
      {
        versionBase: meta.version,
        fecha: meta.fecha.toISOString(),
        upserts: {
          // sobreGrupos/grupos/subGrupos: mismos campos que el seed del cliente
          sobreGrupos,
          grupos,
          subGrupos,
          // renglones: Decimal → number (el cliente consume números JSON)
          renglones: renglones.map((r) => ({
            codigo: r.codigo,
            descripcion: r.descripcion,
            unidad: r.unidad,
            subGrupoId: r.subGrupoId,
            total: r.total == null ? null : Number(r.total),
            sinMat: r.sinMat == null ? null : Number(r.sinMat),
            mat: r.mat == null ? null : Number(r.mat),
            mo: r.mo == null ? null : Number(r.mo),
            eq: r.eq == null ? null : Number(r.eq),
            peso: r.peso == null ? null : Number(r.peso),
          })),
        },
        borrados: {
          sobreGrupos: bajas[0].map((x) => x.codigo),
          grupos: bajas[1].map((x) => x.codigo),
          subGrupos: bajas[2].map((x) => x.codigo),
          renglones: bajas[3].map((x) => x.codigo),
        },
      },
      { headers: CORS },
    );
  } catch (e) {
    console.error("[api/sync]", e);
    return NextResponse.json({ error: "No se pudo construir el diff." }, { status: 500 });
  }
}
