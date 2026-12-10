/**
 * Parser de Markdown → bloques para renderizar el CHANGELOG en la app
 * (sin dependencias externas: headings, listas, texto plano, negritas,
 * código inline y enlaces, que es todo lo que usa nuestro changelog).
 */
export interface Bloque {
  tipo: "h1" | "h2" | "h3" | "li" | "p" | "codigo";
  /** Segmentos del texto: plano o con formato (negrita/código/enlace). */
  segmentos: Segmento[];
}

export type Segmento =
  | { clase: "texto"; texto: string }
  | { clase: "negrita"; texto: string }
  | { clase: "codigo"; texto: string }
  | { clase: "enlace"; texto: string; url: string };

/** Divide una línea en segmentos con formato (negritas **…**, código `…`, enlaces [texto](url)). */
function parsearSegmentos(linea: string): Segmento[] {
  const segmentos: Segmento[] = [];
  // Patrón: **negrita** | `código` | [texto](url) — en orden de aparición
  const patron = /(\*\*([^*]+)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)]+)\))/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  while ((m = patron.exec(linea)) !== null) {
    if (m.index > ultimo) {
      segmentos.push({ clase: "texto", texto: linea.slice(ultimo, m.index) });
    }
    if (m[2] != null) segmentos.push({ clase: "negrita", texto: m[2] });
    else if (m[4] != null) segmentos.push({ clase: "codigo", texto: m[4] });
    else if (m[6] != null) segmentos.push({ clase: "enlace", texto: m[6], url: m[7] });
    ultimo = patron.lastIndex;
  }
  if (ultimo < linea.length) {
    segmentos.push({ clase: "texto", texto: linea.slice(ultimo) });
  }
  return segmentos.length ? segmentos : [{ clase: "texto", texto: linea }];
}

/** Convierte el Markdown del changelog en bloques renderizables con formato. */
export function parsearMarkdown(md: string): Bloque[] {
  const bloques: Bloque[] = [];
  let enCodigo = false;
  for (const linea of md.split("\n")) {
    const l = linea.trimEnd();
    if (l.startsWith("```")) {
      enCodigo = !enCodigo;
      continue;
    }
    if (enCodigo) {
      bloques.push({ tipo: "codigo", segmentos: [{ clase: "texto", texto: linea }] });
      continue;
    }
    if (/^###\s/.test(l)) bloques.push({ tipo: "h3", segmentos: parsearSegmentos(l.replace(/^###\s/, "")) });
    else if (/^##\s/.test(l)) bloques.push({ tipo: "h2", segmentos: parsearSegmentos(l.replace(/^##\s/, "")) });
    else if (/^#\s/.test(l)) bloques.push({ tipo: "h1", segmentos: parsearSegmentos(l.replace(/^#\s/, "")) });
    else if (/^[-*]\s/.test(l)) bloques.push({ tipo: "li", segmentos: parsearSegmentos(l.replace(/^[-*]\s/, "")) });
    else if (l.trim() === "") continue;
    else bloques.push({ tipo: "p", segmentos: parsearSegmentos(l) });
  }
  return bloques;
}
