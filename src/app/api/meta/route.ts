/**
 * GET /api/meta — versión vigente de la base PRECONS III en el servidor.
 *
 * Es la primera (y mínima) llamada del ciclo de sincronización: el cliente la
 * usa para decidir si hay novedades antes de pedir un diff. Respuesta diminuta,
 * cacheada 5 minutos en el CDN de Vercel para proteger las horas de cómputo
 * del plan Free de Neon (la mayoría de los chequeos no tocan la base).
 *
 * Respuesta: { versionBase, fecha, sha256, secciones, renglones }
 */
import { NextResponse } from "next/server";
import { obtenerPrisma } from "@/lib/servidor/db";

// Cache del CDN: 5 min fresco, 10 min sirviendo vieja mientras revalida.
// CORS abierto: los datos son públicos y el escritorio (Tauri, origen propio)
// consulta esta API desde su WebView contra la web de producción.
const CACHE = "public, max-age=0, s-maxage=300, stale-while-revalidate=600";
const CORS = { "Cache-Control": CACHE, "Access-Control-Allow-Origin": "*" };

export async function GET() {
  try {
    const prisma = obtenerPrisma();
    const [meta, secciones, renglones] = await Promise.all([
      prisma.versionBase.findFirst({ orderBy: { version: "desc" } }),
      prisma.sobreGrupo.count({ where: { activo: true } }),
      prisma.renglon.count({ where: { activo: true } }),
    ]);
    if (!meta) {
      return NextResponse.json({ error: "La base no tiene versiones publicadas." }, { status: 503 });
    }
    return NextResponse.json(
      {
        versionBase: meta.version,
        fecha: meta.fecha.toISOString(),
        sha256: meta.sha256,
        secciones,
        renglones,
      },
      { headers: CORS },
    );
  } catch (e) {
    console.error("[api/meta]", e);
    return NextResponse.json({ error: "No se pudo consultar el servidor de la base." }, { status: 500 });
  }
}
