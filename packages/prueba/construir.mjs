import { mkdirSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
writeFileSync('dist/salida.txt', 'ConstruHub Suite — verificación de Turborepo (F-A.2)\n')
console.log('build de verificación completado: dist/salida.txt')
