'use client'

/**
 * Navegación de Control de Obra sobre el router de Next (F-D.2).
 *
 * El contrato es el del router propio que sustituye (`navigate(to)`
 * con rutas '/obras', '/obras/{id}', '/obras/{id}/importar/contrato'…,
 * con o sin '#'), así que las NUEVE vistas no cambiaron una línea de
 * navegación: solo el andamiaje pasa de location.hash al router real.
 *
 * F-D.4 (módulo montable): el destino se prefija con la base de montaje
 * (rutaInterna) — en la app raíz es '' (URLs históricas intactas) y en
 * el shell '/obra'. Un solo punto de cambio: las vistas no se tocan.
 */
import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { rutaInterna } from './rutas'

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
      router.push(rutaInterna(destino === '' ? '/obras' : destino))
      window.scrollTo({ top: 0 })
    },
    [router],
  )
}
