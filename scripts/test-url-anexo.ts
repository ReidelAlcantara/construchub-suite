// ===================================================================
// TEST: validación de URL de anexos (v1.43.2) — lógica pura
// ===================================================================
import { urlAnexoValida } from '../src/lib/validar-url-anexo'

let fallos = 0
function ok(cond: boolean, mensaje: string) {
  if (!cond) {
    fallos++
    console.error(`  ✗ FALLO: ${mensaje}`)
  } else {
    console.log(`  ✓ ${mensaje}`)
  }
}

ok(urlAnexoValida(null) === true, 'null → válido (sin anexo)')
ok(urlAnexoValida(undefined) === true, 'undefined → válido (sin anexo)')
ok(urlAnexoValida('') === true, 'vacía → válido (sin anexo)')
ok(urlAnexoValida('https://res.cloudinary.com/demo/image/upload/v1/acta.pdf') === true, 'URL Cloudinary válida')
ok(urlAnexoValida('https://res.cloudinary.com/construchub/expedientes/documentos/a.pdf') === true, 'URL Cloudinary con carpeta')
ok(urlAnexoValida('http://res.cloudinary.com/demo/a.pdf') === false, 'http (no https) → rechazada')
ok(urlAnexoValida('https://evil.com/fake.pdf') === false, 'dominio arbitrario → rechazada')
ok(urlAnexoValida('https://res.cloudinary.com/fake.evil.com/a.pdf') === false, 'subdominio malicioso → rechazada')
ok(urlAnexoValida('javascript:alert(1)') === false, 'javascript: → rechazada')
ok(urlAnexoValida('https://res.cloudinary.com//x') === false, 'cloud sin ruta → rechazada')

if (fallos > 0) {
  console.error(`\n${fallos} FALLO(S)`)
  process.exit(1)
}
console.log('\nTODOS LOS TESTS PASARON ✓')
