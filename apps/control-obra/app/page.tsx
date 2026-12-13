// ===================================================================
// RUTA: / — arranque con splash (2 s) → lista de obras
// ===================================================================
// Port del comportamiento del App de Vite (F-D.2); F-D.4 consume la
// vista desde el paquete montable. Los enlaces profundos directos no
// pasan por el splash — van a su ruta de archivo.
// ===================================================================
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Splash, rutaInterna } from '@suite/modulo-controlobra'

export default function Arranque() {
  const router = useRouter()
  const [listo, setListo] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setListo(true), 2000)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (listo) router.push(rutaInterna('/obras'))
  }, [listo, router])

  return <Splash onDone={() => {}} />
}
