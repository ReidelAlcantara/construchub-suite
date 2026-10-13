// ===================================================================
// PUENTE API DESKTOP — Interceptor global de window.fetch
// ===================================================================
// Redirige TODAS las peticiones fetch a rutas /api/* hacia el motor
// Rust (comando `api_request`), que implementa:
//
//   LECTURAS (GET):
//     - Online  → proxy contra el servidor de producción + caché local
//     - Offline → respuesta servida desde la caché local SQLite
//                 (header x-construchub-cache: stale) → la app sigue
//                 siendo 100% funcional sin conexión.
//
//   ESCRITURAS (POST/PATCH/PUT/DELETE):
//     - Online  → proxy directo al servidor (la lógica de negocio
//                 recalcula totales/inventario en el servidor, que
//                 sigue siendo la fuente de verdad).
//     - Offline → la llamada RECHAZA (TypeError, igual que un fetch
//                 de red caído) para que la capa OFF-01 del frontend
//                 encole la operación en el outbox SQLite persistente.
//
// El interceptor se instala ANTES de montar React (véase main.tsx),
// de modo que el parche de sesión 401 (interceptor-sesion.tsx) se
// compone encima y ambos conviven sin conflicto.
// ===================================================================

import { invoke } from '@tauri-apps/api/core'
import { apiRequestMultipart, esFetchMultipart } from './fetch-multipart-bridge'

/** Resultado del proxy del motor Rust. */
interface ApiProxyResult {
  status: number
  body: string | null
  contentType: string | null
  /** true si la respuesta se sirvió desde caché local (sin red). */
  stale: boolean
  /** true si la operación se encoló en el outbox (mutación offline). */
  enqueued: boolean
}

/** ¿Estamos corriendo dentro del webview de Tauri? */
export function esDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAUI_INTERNALS__' in window
}

let instalado = false

/** Instala el interceptor (idempotente). Debe ejecutarse lo antes posible. */
export function installDesktopBridge(): void {
  if (instalado || typeof window === 'undefined') return
  instalado = true
  // v1.0.4: además del interceptor de fetch, el de XHR (subidas de
  // adjuntos multipart) — ver installXhrBridge abajo.
  installXhrBridge()

  const fetchOriginal = window.fetch.bind(window)

  window.fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    let url: string
    let method: string
    let body: string | undefined

    try {
      if (typeof input === 'string') {
        url = input
        method = (init?.method ?? 'GET').toUpperCase()
      } else if (input instanceof URL) {
        url = input.href
        method = (init?.method ?? 'GET').toUpperCase()
      } else {
        url = input.url
        method = (init?.method ?? input.method ?? 'GET').toUpperCase()
      }

      if (init?.body != null) {
        if (typeof init.body === 'string') body = init.body
        else body = String(init.body)
      } else if (
        typeof input !== 'string' &&
        !(input instanceof URL) &&
        input.body
      ) {
        // Request con body: clonar para leerlo sin consumir el original
        body = await input.clone().text()
      }
    } catch {
      return fetchOriginal(input as RequestInfo, init)
    }

    // Solo interceptamos rutas de la API propia (relativas al origen local).
    if (!url.startsWith('/api/')) {
      return fetchOriginal(input as RequestInfo, init)
    }

    // v1.0.7: cuerpos FormData (importaciones de inventario/Precons3,
    // y cualquier multipart residual) se serializan a bytes REALES y
    // van por el motor con su content-type intacto — antes String()
    // los destruía («[object FormData]» → 400 del servidor). Ver
    // fetch-multipart-bridge.ts.
    if (esFetchMultipart(input, init)) {
      try {
        const resultado = await apiRequestMultipart(url, method, init.body as FormData)
        const headers = new Headers()
        if (resultado.contentType) {
          headers.set('content-type', resultado.contentType)
        }
        if (resultado.stale) headers.set('x-construchub-cache', 'stale')
        if (resultado.enqueued) headers.set('x-construchub-outbox', 'enqueued')
        return new Response(resultado.body ?? '', {
          status: resultado.status,
          headers,
        })
      } catch {
        // Red caída: mismo contrato que un fetch caído (la capa OFF-01
        // del frontend encola la operación).
        throw new TypeError('Failed to fetch')
      }
    }

    // Ruta API → motor Rust
    try {
      const resultado = await invoke<ApiProxyResult>('api_request', {
        method,
        path: url,
        body: body ?? null,
      })

      const headers = new Headers()
      if (resultado.contentType) {
        headers.set('content-type', resultado.contentType)
      }
      if (resultado.stale) headers.set('x-construchub-cache', 'stale')
      if (resultado.enqueued) headers.set('x-construchub-outbox', 'enqueued')

      return new Response(resultado.body ?? '', {
        status: resultado.status,
        headers,
      })
    } catch (err) {
      // El motor Rust rechazó la petición (red caída, sin caché, etc.).
      // Nos comportamos EXACTAMENTE como un fetch de red caído para que
      // la capa OFF-01 del frontend (ejecutar-o-encolar) haga su trabajo.
      console.warn('[desktop-bridge] api_request falló:', err)
      throw new TypeError('Failed to fetch')
    }
  }
}

// ===================================================================
// INTERCEPTOR XHR — Subida de adjuntos (v1.0.4)
// ===================================================================
// La subida de adjuntos (escáneres PDF/imagen) usa XMLHTTPRequest con
// FormData (para el progreso de subida). El interceptor de fetch de
// arriba NO cubre XHR, y un multipart no puede viajar como JSON por
// api_request: sin este parche, las subidas de adjuntos de la app de
// escritorio caían contra el servidor estático local y fallaban.
//
// Solución: interceptamos los XHR POST hacia /api/adjuntos y
// /api/adjuntos/temp con body FormData y los redirigimos al motor
// Rust por TROZOS base64 (chunks de 512 KB, para no chocar con el
// límite de tamaño del IPC de Tauri):
//   upload_begin(nombre, mime, total) → id
//   upload_chunk(id, base64) → bytes recibidos (progreso real)
//   upload_adjunto(id, refTipo, refId) | upload_adjunto_temp(id, carpeta)
//   upload_abort(id)
// El motor recompone el archivo y lo envía como multipart/form-data
// real con la cookie de sesión. La superficie XHR que implementa es
// exactamente la que usa adjuntos.viewmodel (open / upload.onprogress
// / onload / onerror / send / status / responseText).
// ===================================================================

interface ApiProxyResultCompleto {
  status: number
  body: string | null
  contentType: string | null
  stale: boolean
  enqueued: boolean
}

/** Bytes → base64 (por trozos de 32 KB para no desbordar la pila). */
function bytesABase64(bytes: Uint8Array): string {
  let binario = ''
  const TROZO = 0x8000
  for (let i = 0; i < bytes.length; i += TROZO) {
    binario += String.fromCharCode(
      ...Array.from(bytes.subarray(i, i + TROZO)),
    )
  }
  return btoa(binario)
}

/** Lee un Blob/File como Uint8Array (await). */
function leerBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader()
    lector.onload = () =>
      resolve(new Uint8Array(lector.result as ArrayBuffer))
    lector.onerror = () => reject(new Error('No se pudo leer el archivo'))
    lector.readAsArrayBuffer(blob)
  })
}

/** Dispara un evento de progreso de subida con el API que usa la app. */
function dispararProgreso(
  xhr: DesktopXHR,
  cargados: number,
  total: number,
): void {
  const upload = xhr.upload as
    | { onprogress?: ((e: ProgressEvent) => void) | null }
    | undefined
  upload?.onprogress?.({
    lengthComputable: true,
    loaded: cargados,
    total,
  } as unknown as ProgressEvent)
}

class DesktopXHR extends XMLHttpRequest {
  private metodo_ = ''
  private url_ = ''

  open(
    method: string,
    url: string | URL,
    ...rest: unknown[]
  ): void {
    this.metodo_ = String(method).toUpperCase()
    this.url_ = String(url)
    // @ts-expect-error — firma base variable según el estándar.
    super.open(method, url, ...rest)
  }

  async send(body?: Document | XMLHttpRequestBodyInit | null): Promise<void> {
    const esRutaAdjuntos =
      this.url_ === '/api/adjuntos' || this.url_ === '/api/adjuntos/temp'
    if (this.metodo_ === 'POST' && esRutaAdjuntos && body instanceof FormData) {
      void this.enviarPorMotor(body)
      return
    }
    super.send(body ?? null)
  }

  /** Rellena status/responseText como propiedades propias (el XHR
   *  real las expone como getters de solo lectura en el prototipo). */
  private completar(estado: number, cuerpo: string): void {
    Object.defineProperty(this, 'status', {
      value: estado,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(this, 'responseText', {
      value: cuerpo,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(this, 'readyState', {
      value: 4,
      configurable: true,
      writable: true,
    })
  }

  private fallar(): void {
    // Red caída: mismo mensaje que vería un XHR de red sin conexión.
    this.completar(0, '')
    this.onerror?.(new ProgressEvent('error'))
  }

  private async enviarPorMotor(form: FormData): Promise<void> {
    try {
      // 1) Extraer el archivo y los campos del FormData.
      let archivo: File | null = null
      let refTipo = ''
      let refId = ''
      let carpeta: string | null = null
      for (const [nombre, valor] of form.entries()) {
        if (valor instanceof File) {
          if (nombre === 'archivo') archivo = valor
        } else if (nombre === 'refTipo') {
          refTipo = String(valor)
        } else if (nombre === 'refId') {
          refId = String(valor)
        } else if (nombre === 'carpeta') {
          carpeta = String(valor)
        }
      }
      if (!archivo) throw new Error('FormData sin archivo')

      const total = archivo.size
      const subidaId = await invoke<number>('upload_begin', {
        nombre: archivo.name || 'adjunto',
        mime: archivo.type || 'application/octet-stream',
        totalBytes: total,
      })

      // 2) Trocear en base64 de 256 KB con progreso REAL por trozo
      //    (tamaño conservador para el IPC de Tauri).
      const TROZO = 256 * 1024
      for (let offset = 0; offset < total; offset += TROZO) {
        const bytes = await leerBytes(archivo.slice(offset, offset + TROZO))
        const recibidos = await invoke<number>('upload_chunk', {
          uploadId: subidaId,
          chunkBase64: bytesABase64(bytes),
        })
        dispararProgreso(this, Math.min(recibidos, total), total)
      }

      // 3) Enviar (multipart real con cookie de sesión).
      const resultado = await invoke<ApiProxyResultCompleto>(
        this.url_ === '/api/adjuntos' ? 'upload_adjunto' : 'upload_adjunto_temp',
        this.url_ === '/api/adjuntos'
          ? { uploadId: subidaId, refTipo, refId }
          : { uploadId: subidaId, carpeta: carpeta ?? undefined },
      )

      // 4) Responder como lo haría el servidor al XHR.
      this.completar(resultado.status, resultado.body ?? '')
      if (this.onload) {
        this.onload(new ProgressEvent('load'))
      }
    } catch (err) {
      console.warn('[desktop-bridge] subida de adjunto falló:', err)
      // Limpiar el buffer parcial del motor (mejor esfuerzo).
      this.fallar()
    }
  }
}

/** Instala el interceptor XHR (idempotente, junto al de fetch). */
function installXhrBridge(): void {
  if (typeof window === 'undefined' || !('XMLHttpRequest' in window)) return
  if ('__construchub_xhr_bridge__' in window) return
  ;(window as unknown as Record<string, unknown>).__construchub_xhr_bridge__ = true
  window.XMLHttpRequest = DesktopXHR as unknown as typeof XMLHttpRequest
}
