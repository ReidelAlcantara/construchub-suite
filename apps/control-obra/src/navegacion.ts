/**
 * Navegación de Control de Obra sobre el router de Next (F-D.2).
 *
 * El contrato es el del router propio que sustituye (`navigate(to)`
 * con rutas '/obras', '/obras/{id}', '/obras/{id}/importar/contrato'…,
 * con o sin '#'), así que las NUEVE vistas no cambiaron una línea de
 * navegación: solo el andamiaje pasa de location.hash al router real.
 */
'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'

/** Hook de navegación con el contrato del router histórico de la app.
 * Prefijo `use` (no «usar»): es el que react-hooks/rules-of-hooks
 * reconoce como hook; el resto del nombre sigue en español. */
export function useNavegacion() {
  const router = useRouter()
  return useCallback(
    (to: string) => {
      // El router propio aceptaba '#/obras…' (hash) y '/obras…'; el hash
      // desaparece con las rutas de archivo.
      const destino = to.replace(/^#/, '')
      router.push(destino === '' ? '/obras' : destino)
      window.scrollTo({ top: 0 })
    },
    [router],
  )
}
