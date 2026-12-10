// ===================================================================
// TEST: Técnica de serialización FormData → multipart real (puente desktop)
// ===================================================================
// El puente desktop (api-bridge.ts) intercepta window.fetch y solo sabe
// mandar strings al comando api_request de Rust. Para arreglar la subida
// de anexos del módulo Expedientes (acta de inicio, contrato, ofertas,
// representantes, libro de obra — TODAS usan fetch+FormData) planeamos:
//
//   1. detectar init.body instanceof FormData
//   2. serializarlo a bytes multipart REALES vía new Request(url, {body})
//      (el estándar genera el boundary y el content-type)
//   3. trocear a base64 → upload_begin/upload_chunk → nuevo comando
//      upload_api_request que hace el proxy con los bytes + content-type
//
// Este test valida el paso 2 en Node 24 (undici expone las MISMAS APIs
// estándar que el WebView2/Chromium del desktop: FormData, Request,
// arrayBuffer, headers).
// Ejecutar: npx tsx scripts/test-formdata-bridge.ts  (o node directo)
// ===================================================================

let fallos = 0
function ok(cond: boolean, mensaje: string) {
  if (!cond) {
    fallos++
    console.error(`  ✗ FALLO: ${mensaje}`)
  } else {
    console.log(`  ✓ ${mensaje}`)
  }
}

console.log('=== TESTS: serialización FormData → multipart (puente desktop) ===\n')

// --- 1. El FormData se serializa a bytes multipart reales ---
{
  const fd = new FormData()
  fd.append('tipo', 'ACTA_INICIO')
  fd.append('titulo', 'Acta de inicio de los trabajos')
  fd.append('descripcion', 'Con anotaciones')
  fd.append('fecha', '2026-10-13')
  const contenidoPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  fd.append('archivo', new Blob([contenidoPdf], { type: 'application/pdf' }), 'acta-inicio.pdf')

  // MISMA técnica que usará el puente: Request genera el multipart
  const req = new Request('http://bridge.local/api/expedientes/abc/documentos', {
    method: 'POST',
    body: fd,
  })
  const ct = req.headers.get('content-type') ?? ''
  const bytes = new Uint8Array(await req.arrayBuffer())
  const texto = new TextDecoder().decode(bytes)

  ok(ct.startsWith('multipart/form-data; boundary='), `content-type multipart con boundary (${ct.slice(0, 48)}…)`)
  ok(bytes.length > 100, `el cuerpo tiene bytes reales (${bytes.length} B)`)
  ok(texto.includes('name="tipo"'), 'el campo tipo viaja en el multipart')
  ok(texto.includes('ACTA_INICIO'), 'el valor ACTA_INICIO viaja en el multipart')
  ok(texto.includes('name="titulo"') && texto.includes('Acta de inicio de los trabajos'), 'el título viaja')
  ok(texto.includes('name="archivo"'), 'el campo archivo viaja')
  ok(texto.includes('filename="acta-inicio.pdf"'), 'el filename del PDF viaja')
  ok(texto.includes('Content-Type: application/pdf'), 'el mime del archivo viaja')
  // El binario del PDF (%PDF-) debe estar DENTRO del cuerpo
  let idxPdf = -1
  for (let i = 0; i + 4 <= bytes.length; i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46) {
      idxPdf = i
      break
    }
  }
  ok(idxPdf > 0, 'el binario %PDF- está embebido en el cuerpo')
}

// --- 2. FormData con archivos GRANDES (10 MB, el máximo de la API) ---
{
  const grande = new Uint8Array(10 * 1024 * 1024).fill(0x41)
  const fd = new FormData()
  fd.append('archivo', new Blob([grande], { type: 'application/pdf' }), 'grande.pdf')
  const t0 = Date.now()
  const req = new Request('http://bridge.local/api/x', { method: 'POST', body: fd })
  const ct = req.headers.get('content-type') ?? ''
  const bytes = new Uint8Array(await req.arrayBuffer())
  const t1 = Date.now()
  ok(bytes.length > 10 * 1024 * 1024, `10 MB serializan a ${(bytes.length / 1048576).toFixed(1)} MB multipart`)
  ok(ct.startsWith('multipart/form-data; boundary='), 'content-type correcto también con 10 MB')
  console.log(`    (serialización de 10 MB en ${t1 - t0} ms)`)

  // Base64 por trozos (como el puente) sin desbordar la pila:
  // spread limitado a 16 KB por llamada + trozos MÚLTIPLO DE 3 para
  // que cada btoa() produzca base64 alineado y el join decodifique
  const CHUNK = 3 * 65536 // 192 KB, divisible por 3
  const SPREAD = 16 * 1024
  const partes: string[] = []
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const fin = Math.min(i + CHUNK, bytes.length)
    let trozo = ''
    for (let j = i; j < fin; j += SPREAD) {
      trozo += String.fromCharCode(...bytes.subarray(j, Math.min(j + SPREAD, fin)))
    }
    partes.push(trozo)
  }
  const b64 = partes.map((p) => btoa(p)).join('')
  ok(b64.length === Math.ceil(bytes.length / 3) * 4, `base64 por trozos completo (${(b64.length / 1048576).toFixed(1)} MB)`)
  const vuelta = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  ok(vuelta.length === bytes.length && vuelta[0] === bytes[0] && vuelta[vuelta.length - 1] === bytes[bytes.length - 1], 'el base64 round-trip íntegro')
}

// --- 3. El comportamiento VIEJO del puente (lo que falla hoy) ---
{
  const fd = new FormData()
  fd.append('tipo', 'ACTA_INICIO')
  // El puente actual hace String(init.body):
  const s = String(fd)
  ok(s === '[object FormData]', `el puente ACTUAL manda "${s}" — así el servidor responde 400`)
}

// --- 4. Detección del caso (lo que hará el puente nuevo) ---
{
  const fd = new FormData()
  const esFormData =
    typeof FormData !== 'undefined' && fd instanceof FormData
  ok(esFormData, 'instanceof FormData detecta el cuerpo a redirigir')
  const noEsFormData =
    !(new Blob(['x']) instanceof FormData) &&
    !((('plain') as unknown as object) instanceof FormData)
  ok(noEsFormData, 'Blob y string NO se confunden con FormData')
}

console.log(
  fallos === 0
    ? '\nTODOS LOS TESTS PASARON ✓ — la técnica es viable para el puente desktop'
    : `\n${fallos} FALLO(S) — revisar antes de implementar`,
)
process.exit(fallos === 0 ? 0 : 1)

export {}
