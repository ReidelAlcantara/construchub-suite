// ===================================================================
// VALIDACIÓN MANUAL del OCR real (NO forma parte de la suite:
// descarga los modelos de idioma la primera vez, ~15 MB).
// Ejecutar: npx tsx scripts/validar-ocr-local.ts
// ===================================================================
import { createWorker } from 'tesseract.js'
import { mejorarTextoOCR } from '../src/domain/importacion-inteligente'
import { parsearFilasTexto } from '../src/domain/cronograma-actividades'

async function main() {
  console.log('— Creando worker (spa+eng)…')
  const worker = await createWorker('spa+eng', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') {
        process.stdout.write(`\r  reconociendo… ${Math.round(m.progress * 100)} %   `)
      }
    },
  })
  const { data } = await worker.recognize('/home/z/my-project/ConstrucHub/tool-results/cronograma-prueba.png')
  await worker.terminate()
  console.log('\n— TEXTO OCR CRUDO —')
  console.log(data.text)
  console.log('— TEXTO LIMPIO —')
  const limpio = mejorarTextoOCR(data.text)
  console.log(limpio)
  console.log('— FILAS PARSEADAS —')
  console.log(JSON.stringify(parsearFilasTexto(limpio), null, 1))
}

void main()
