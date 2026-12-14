// ===================================================================
// PRUEBA DE HUMO: cabeceraPDF con el logo de la Oficina Isla (v1.36.0)
// ===================================================================
// Genera un PDF de prueba con la cabecera corporativa y verifica que
// jsPDF puede embeber el JPEG base64 del logo. No toca BD.
// ===================================================================
import jsPDF from 'jspdf'
import { cabeceraPDF, pieDePagina } from '@suite/modulo-construchub/presentation/components/compartidos/pdf-kit'
import { LOGO_OFICINA_ISLA } from '@suite/modulo-construchub/presentation/components/compartidos/logo-marca'
import { writeFileSync } from 'fs'

const doc = new jsPDF({ unit: 'mm', format: 'a4' })
const y = cabeceraPDF(doc, {
  titulo: 'Informe de Prueba de Marca',
  subtitulo: 'Logo Oficina Isla en la cabecera · v1.36.0',
  meta: ['Prueba de humo', new Date().toISOString().slice(0, 10)],
})
doc.setFont('helvetica', 'normal')
doc.setFontSize(10)
doc.text('Si ve el logo arriba a la izquierda (chip blanco sobre banda oscura), la prueba pasa.', 15, y + 10)
pieDePagina(doc, { informe: 'Prueba de marca' })
writeFileSync('/home/z/my-project/tool-results/prueba-logo.pdf', Buffer.from(doc.output('arraybuffer')))

// Verificaciones
const uri = LOGO_OFICINA_ISLA
const b64 = uri.split(',')[1] ?? ''
const bytes = Buffer.from(b64, 'base64')
console.log('Logo data URI:', uri.slice(0, 30), '…')
console.log('Bytes decodificados:', bytes.length, `(${(bytes.length / 1024).toFixed(1)} KB)`)
console.log('Firma JPEG:', bytes[0] === 0xff && bytes[1] === 0xd8 ? 'OK (FFD8)' : 'INVÁLIDA')
const size = ((doc as unknown as { internal: { pageSize: { getWidth(): number } } }).internal.pageSize.getWidth())
console.log('Página generada:', size, 'mm de ancho')
console.log('PDF escrito en tool-results/prueba-logo.pdf:', doc.getNumberOfPages(), 'página(s)')
console.log(bytes.length > 1000 && bytes[0] === 0xff ? 'PRUEBA DE MARCA OK' : 'FALLO')
