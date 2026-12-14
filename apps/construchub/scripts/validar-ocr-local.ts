// ===================================================================
// VALIDACIÓN MANUAL del OCR real (NO forma parte de la suite:
// descarga los modelos de idioma la primera vez, ~15 MB).
// Ejecutar: npx tsx scripts/validar-ocr-local.ts [ruta-de-imagen.png]
// (por defecto usa tool-results/cronograma-prueba.png si existe).
// ===================================================================
import { createWorker } from 'tesseract.js'
import { mejorarTextoOCR } from '@suite/modulo-construchub/domain/importacion-inteligente'
import { parsearFilasTexto } from '@suite/modulo-construchub/domain/cronograma-actividades'

const RUTA = process.argv[2] ?? '/home/z/my-project/ConstrucHub/tool-results/cronograma-prueba.png'

async function main() {
  console.log(`— Creando worker (spa+eng) para «${RUTA}»…`)
  const worker = await createWorker('spa+eng', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') {
        process.stdout.write(`\r  reconociendo… ${Math.round(m.progress * 100)} %   `)
      }
    },
  })
  const { data } = await worker.recognize(RUTA)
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
