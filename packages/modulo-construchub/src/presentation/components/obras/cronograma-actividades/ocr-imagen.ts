// ===================================================================
// OCR EN EL CLIENTE: imagen de cronograma → texto (v1.30.0)
// ===================================================================
// Ayudante del diálogo «Importar cronograma desde imagen». Todo
// ocurre en el navegador: la imagen no se sube a ningún servidor.
//
//   1. prepararImagenParaOCR(archivo) — preprocesado con <canvas>:
//      escala hasta ~2000 px de ancho, escala de grises y
//      estiramiento de contraste (percentiles 2–98). Mejora mucho
//      el reconocimiento de fotos de tablas impresas.
//   2. reconocerTextoImagen(dataUrl, onProgreso) — tesseract.js
//      (spa+eng) descargado bajo demanda; la primera vez trae los
//      modelos de idioma (~15 MB) y quedan en caché del navegador.
//
// El texto crudo se limpia después con mejorarTextoOCR (dominio) y
// se parsea con parsearFilasTexto: el usuario siempre puede revisar
// y corregir la transcripción antes de importar.
// ===================================================================

/** Etapa legible + progreso 0..1 del worker de tesseract. */
export type ProgresoOCR = (etapa: string, proporcion: number) => void

/** Carga un File como elemento de imagen listo para dibujar. */
function cargarImagen(archivo: File): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => resolver(img)
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rechazar(new Error('No se pudo leer la imagen (¿está dañada?).'))
    }
    img.src = url
  })
}

/** Percentil q (0..1) del histograma de gris. */
function percentilHistograma(histograma: readonly number[], q: number): number {
  const total = histograma.reduce((a, b) => a + b, 0)
  if (total === 0) return 0
  const objetivo = total * q
  let acumulado = 0
  for (let v = 0; v < 256; v++) {
    acumulado += histograma[v] ?? 0
    if (acumulado >= objetivo) return v
  }
  return 255
}

/**
 * Preprocesa la imagen para el OCR: reescala (máx. 2000 px de ancho,
 * mínimo 1×), pasa a escala de grises y estira el contraste con los
 * percentiles 2–98. Devuelve un dataURL PNG listo para tesseract.
 */
export async function prepararImagenParaOCR(archivo: File): Promise<string> {
  const img = await cargarImagen(archivo)
  const anchoOriginal = img.naturalWidth || 1
  const escala = Math.min(2.5, Math.max(1, 2000 / anchoOriginal))
  const w = Math.max(1, Math.round(anchoOriginal * escala))
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * escala))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('El navegador no permitió procesar la imagen.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(img, 0, 0, w, h)

  const imagen = ctx.getImageData(0, 0, w, h)
  const pixeles = imagen.data
  const grises = new Uint8Array(w * h)
  const histograma = new Array<number>(256).fill(0)
  for (let p = 0, i = 0; p < grises.length; p++, i += 4) {
    const g = Math.round(
      0.299 * (pixeles[i] ?? 0) + 0.587 * (pixeles[i + 1] ?? 0) + 0.114 * (pixeles[i + 2] ?? 0),
    )
    const g8 = Math.max(0, Math.min(255, g))
    grises[p] = g8
    histograma[g8] = (histograma[g8] ?? 0) + 1
  }
  const lo = percentilHistograma(histograma, 0.02)
  const hi = percentilHistograma(histograma, 0.98)
  const rango = Math.max(1, hi - lo)
  for (let p = 0, i = 0; p < grises.length; p++, i += 4) {
    const v = Math.max(0, Math.min(255, Math.round(((grises[p] ?? 0) - lo) * 255) / rango))
    pixeles[i] = v
    pixeles[i + 1] = v
    pixeles[i + 2] = v
  }
  ctx.putImageData(imagen, 0, 0)
  return canvas.toDataURL('image/png')
}

/** Traduce los estados internos del worker a textos legibles. */
const ETAPAS_TESSERACT: Readonly<Record<string, string>> = {
  'loading tesseract core': 'Cargando el motor de reconocimiento…',
  'initializing tesseract': 'Preparando el motor…',
  'loading language traineddata': 'Descargando el idioma (solo la primera vez)…',
  'loading language traineddata (from cache)': 'Cargando el idioma (caché)…',
  'initializing api': 'Inicializando…',
  'recognizing text': 'Reconociendo el cronograma…',
}

/**
 * Reconoce el texto de una imagen (dataURL) con tesseract.js en
 * español + inglés. Devuelve el TEXTO CRUDO (sin limpiar: eso lo
 * hace mejorarTextoOCR del dominio). El worker se termina siempre.
 */
export async function reconocerTextoImagen(
  dataUrl: string,
  onProgreso: ProgresoOCR,
): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('spa+eng', 1, {
    logger: (m: { status: string; progress: number }) => {
      const etapa = ETAPAS_TESSERACT[m.status] ?? m.status
      onProgreso(etapa, m.status === 'recognizing text' ? m.progress : m.progress / 2)
    },
  })
  try {
    const resultado = await worker.recognize(dataUrl)
    return resultado.data.text ?? ''
  } finally {
    await worker.terminate()
  }
}
