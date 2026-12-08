/**
 * Router minimalista basado en hash (#/obras/:id/...) — cero dependencias.
 * Funciona offline y en escritorio (Tauri/Electron o navegador instalado como PWA).
 */
import { useEffect, useState, useCallback } from 'react'

export type Route =
  | { name: 'splash' }
  | { name: 'obras' }
  | { name: 'obra-nueva' }
  | { name: 'configuracion' }
  | { name: 'obra'; id: string; tab?: 'resumen' | 'partidas' | 'suplementos' | 'certificaciones' | 'estadisticas' | 'normativa' }
  | { name: 'importar'; id: string; tipo?: 'contrato' | 'suplemento' | 'certificacion' | 'normativa' }
  | { name: 'reporte'; id: string }

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '').replace(/\/$/, '')
  const parts = clean.split('/').filter(Boolean)
  if (parts.length === 0) return { name: 'splash' }
  if (parts[0] === 'obras' && parts.length === 1) return { name: 'obras' }
  if (parts[0] === 'obras' && parts[1] === 'nueva') return { name: 'obra-nueva' }
  if (parts[0] === 'config') return { name: 'configuracion' }
  if (parts[0] === 'obras' && parts.length >= 2) {
    const id = parts[1]
    if (parts[2] === 'importar') return { name: 'importar', id, tipo: parts[3] as any }
    if (parts[2] === 'reporte') return { name: 'reporte', id }
    const tab = (parts[2] as any) || 'resumen'
    return { name: 'obra', id, tab }
  }
  return { name: 'splash' }
}

export function useRoute(): [Route, (to: string) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash))
  useEffect(() => {
    const onHash = () => setRoute(parseHash(location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const navigate = useCallback((to: string) => {
    location.hash = to.startsWith('#') ? to : `#${to}`
    window.scrollTo({ top: 0 })
  }, [])
  return [route, navigate]
}
