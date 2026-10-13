// ===================================================================
// PUENTE FETCH+MULTIPART — Serialización real de FormData (v1.0.7)
// ===================================================================
// PROBLEMA (v1.0.4–v1.0.6): el interceptor window.fetch del escritorio solo
// sabía mandar CUERPOS DE TEXTO al comando api_request de Rust:
//
//     body = String(init.body)  →  "[object FormData]"
//
// El servidor recibía eso como text/plain, la ruta no veía multipart
// y respondía 400 → «Error al agregar documento». Por eso NO SE PODÍAN
// subir los anexos del módulo Expedientes de Obra (acta de inicio,
// actas, dictámenes, comunicaciones, contrato de ejecución, ofertas,
// representantes, libro de obra) ni las importaciones de inventario y
// Precons3 — TODAS usan fetch + FormData. El módulo Adjuntos
// (certificaciones) sí funcionaba porque sube por XMLHttpRequest, que
// el puente XHR ya redirigía al motor.
//
// SOLUCIÓN: cuando init.body es un FormData se serializa aquí a bytes
// multipart REALES con la API estándar Request (genera el boundary y
// el content-type), se trocea en base64 usando la maquinaria de
// subidas EXISTENTE del motor (upload_begin/upload_chunk) y un comando
// nuevo upload_api_request hace el proxy al servidor con los bytes y
// el content-type intactos. Los viewmodels NO cambian: web y escritorio
// siguen siendo el mismo código.
//
// Técnica validada por scripts/test-formdata-bridge.ts (17/17).
// ===================================================================

import { invoke } from '@tauri-apps/api/core'

/** Forma del resultado del proxy del motor Rust (igual que api_request). */
export interface ApiProxyResult {
  status: number
  body: string | null
  contentType: string | null
  /** true si la respuesta se sirvió desde caché local (sin red). */
  stale: boolean
  /** true si la operación se encoló en el outbox (mutación offline). */
  enqueued: boolean
}

/** Tamaño del trozo base64: múltiplo de 3 (base64 alineado por trozo). */
const TROZO_BASE64 = 3 * 65536 // 192 KB

/**
 * Serializa un FormData a los bytes multipart reales que el navegador
 * habría enviado. El constructor de Request genera el boundary y el
 * content-type correspondiente (mismo estándar que WebView2/Chromium).
 */
async function serializarMultipart(
  url: string,
  method: string,
  formData: FormData,
): Promise<{ bytes: Uint8Array; contentType: string }> {
  // Request exige URL absoluta; el host es irrelevante (solo serializa).
  const req = new Request(`https://bridge.invalid${url.startsWith('/') ? url : `/${url}`}`, {
    method,
    body: formData,
  })
  const contentType = req.headers.get('content-type') ?? 'multipart/form-data'
  const bytes = new Uint8Array(await req.arrayBuffer())
  return { bytes, contentType }
}

/** Bytes → base64 por trozos (sin desbordar la pila de llamadas). */
function aBase64(bytes: Uint8Array): string {
  const partes: string[] = []
  for (let i = 0; i < bytes.length; i += TROZO_BASE64) {
    const fin = Math.min(i + TROZO_BASE64, bytes.length)
    // fromCharCode con spread limitado a 16 KB por llamada
    let trozo = ''
    const SPREAD = 16 * 1024
    for (let j = i; j < fin; j += SPREAD) {
      trozo += String.fromCharCode(...bytes.subarray(j, Math.min(j + SPREAD, fin)))
    }
    partes.push(btoa(trozo))
  }
  return partes.join('')
}

/**
 * Envía un fetch POST/PATCH/PUT con cuerpo FormData al servidor a
 * través del motor Rust, preservando el multipart byte a byte.
 *
 * Devuelve la misma forma que api_request; si la red cae, lanza
 * TypeError('Failed to fetch') — exactamente como un fetch caído,
 * para que la capa de errores del frontend actúe igual que en web.
 */
export async function apiRequestMultipart(
  url: string,
  method: string,
  formData: FormData,
): Promise<ApiProxyResult> {
  const { bytes, contentType } = await serializarMultipart(url, method, formData)

  // 1) Registrar el buffer en el motor (el content-type viaja en «mime»).
  const uploadId = await invoke<number>('upload_begin', {
    nombre: 'fetch-multipart',
    mime: contentType,
    totalBytes: bytes.length,
  })

  try {
    // 2) Trozos base64 (misma maquinaria que el módulo Adjuntos).
    for (let i = 0; i < bytes.length; i += TROZO_BASE64) {
      await invoke('upload_chunk', {
        uploadId,
        chunkBase64: aBase64(bytes.subarray(i, Math.min(i + TROZO_BASE64, bytes.length))),
      })
    }

    // 3) Proxy al servidor con los bytes + content-type intactos.
    return await invoke<ApiProxyResult>('upload_api_request', {
      uploadId,
      method: method.toUpperCase(),
      path: url,
    })
  } catch (error) {
    // Liberar el buffer del motor si el envío no llegó a completarse.
    try {
      await invoke('upload_abort', { uploadId })
    } catch {
      /* el buffer ya pudo ser liberado — ignorar */
    }
    console.warn('[desktop-bridge] api_request (multipart) falló:', error)
    throw new TypeError('Failed to fetch')
  }
}

/**
 * ¿Este fetch lleva un cuerpo FormData que el puente debe redirigir?
 * (solo escrituras a rutas /api/* — las lecturas no llevan cuerpo).
 */
export function esFetchMultipart(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
): init is RequestInit & { body: FormData } {
  if (typeof FormData === 'undefined') return false
  const body = init?.body
  if (!(body instanceof FormData)) return false
  const url =
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return url.startsWith('/api/')
}
