// ===================================================================
// RUTA: /obra — arranque con splash (2 s) → /obra/obras
// ===================================================================
// El mismo comportamiento de la app raíz (F-D.2), prefijado por la
// base de montaje: los enlaces profundos van directos a su ruta.
// ===================================================================
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Splash, rutaInterna } from '@suite/modulo-controlobra'

export default function ArranqueObra() {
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
