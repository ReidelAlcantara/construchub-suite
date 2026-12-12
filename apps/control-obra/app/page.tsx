// ===================================================================
// RUTA: / — arranque con splash (2 s) → lista de obras
// ===================================================================
// Port del comportamiento del App de Vite: primera carga muestra el
// splash ~2 s y pasa a #/obras; los enlaces profundos directos no
// pasaban por splash y aquí tampoco (van a su ruta de archivo).
// ===================================================================
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Splash from '@/views/Splash'

export default function Arranque() {
  const router = useRouter()
  const [listo, setListo] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setListo(true), 2000)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (listo) router.push('/obras')
  }, [listo, router])

  return <Splash onDone={() => {}} />
}
