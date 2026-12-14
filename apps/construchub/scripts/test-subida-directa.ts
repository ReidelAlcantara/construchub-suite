// ===================================================================
// TEST: subida directa a Cloudinary — validaciones del cliente (v1.43.2)
// ===================================================================
// Valida la lógica pura de src/lib/subida-directa.ts (mensajes y
// límites) sin red. La firma exacta (timestamp+folder) se valida en el
// propio servidor al firmar; el flujo XHR se prueba en integración.
// Ejecutar: bun scripts/test-subida-directa.ts
// ===================================================================

import {
  TAMANIO_MAX_SUBIDA,
  MIME_PERMITIDOS_SUBIDA,
  validarArchivoParaSubida,
} from '@suite/modulo-construchub/lib/subida-directa'

let fallos = 0
function ok(cond: boolean, mensaje: string) {
  if (!cond) {
    fallos++
    console.error(`  ✗ FALLO: ${mensaje}`)
  } else {
    console.log(`  ✓ ${mensaje}`)
  }
}

console.log('=== TESTS: subida directa (validaciones cliente) ===\n')

// --- Límites ---
ok(TAMANIO_MAX_SUBIDA === 10 * 1024 * 1024, 'máximo de 10 MB')
ok(MIME_PERMITIDOS_SUBIDA.includes('application/pdf'), 'PDF permitido')
ok(MIME_PERMITIDOS_SUBIDA.includes('image/gif'), 'GIF permitido (paridad con las rutas)')
ok(!MIME_PERMITIDOS_SUBIDA.includes('application/msword' as never), 'DOC bloqueado')

// --- validarArchivoParaSubida ---
function archivoFake(tipo: string, bytes: number): File {
  return new File([new Uint8Array(Math.min(bytes, 1024))], 'a.pdf', { type: tipo })
}

{
  const pdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'acta.pdf', {
    type: 'application/pdf',
  })
  ok(validarArchivoParaSubida(pdf) === null, 'un PDF pequeño pasa la validación')
}
{
  const vacio = new File([], 'vacio.pdf', { type: 'application/pdf' })
  const msg = validarArchivoParaSubida(vacio)
  ok(typeof msg === 'string' && msg.includes('vacío'), 'archivo vacío → mensaje claro')
}
{
  const msg = validarArchivoParaSubida(archivoFake('application/msword', 512))
  ok(typeof msg === 'string' && msg.includes('Tipo no permitido'), 'tipo raro → mensaje claro')
}
{
  const msg = validarArchivoParaSubida(archivoFake('', 512))
  ok(typeof msg === 'string' && msg.includes('desconocido'), 'mime vacío → no explota')
}

// --- El límite de Vercel que motivó el fix (documentado en el test) ---
{
  // 6 MB: antes → 413 FUNCTION_PAYLOAD_TOO_LARGE (plataforma); ahora
  // el archivo va directo a Cloudinary y solo aplica el límite de 10 MB.
  const grande = archivoFake('application/pdf', 0)
  Object.defineProperty(grande, 'size', { value: 6 * 1024 * 1024 })
  ok(validarArchivoParaSubida(grande) === null, '6 MB pasa (antes lo mataba Vercel en 4.5 MB)')
  const enorme = archivoFake('application/pdf', 0)
  Object.defineProperty(enorme, 'size', { value: 11 * 1024 * 1024 })
  const msg = validarArchivoParaSubida(enorme)
  ok(typeof msg === 'string' && msg.includes('11.0 MB') && msg.includes('máximo es 10 MB'), '11 MB → mensaje con tamaño y máximo claros')
}

console.log(
  fallos === 0
    ? '\nTODOS LOS TESTS PASARON ✓'
    : `\n${fallos} FALLO(S)`,
)
process.exit(fallos === 0 ? 0 : 1)
