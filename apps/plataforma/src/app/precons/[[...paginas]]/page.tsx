// ===================================================================
// RUTA: /precons/[[...paginas]] — las páginas del módulo (F-D.3)
// ===================================================================
// El mapa de rutas del módulo montado: las MISMAS páginas que
// apps/preconsnav sirve en su raíz, aquí bajo /precons (NEXT_PUBLIC_
// PRECONS_BASE prefija los enlaces internos via rutaInterna).
// El índice del módulo (/precons) también cae aquí: por eso el
// catch-all es OPCIONAL ([[...]]) — el requerido [...] no matchea
// la URL sin segmentos y el índice quedaba en 404 (hallazgo real
// en producción; el e2e del índice lo impide desde aquí).
// ===================================================================
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import type { Metadata } from 'next'
import {
  Ajustes,
  Bienvenida,
  Buscador,
  FichaPorQuery,
  Navegador,
  Novedades,
  PortadaCarga,
  leerChangelog,
} from '@suite/modulo-preconsnav'

type Pagina = '' | 'buscar' | 'navegar' | 'novedades' | 'ajustes' | 'renglon'

const TITULOS: Record<Pagina, string> = {
  '': 'PreconsNav',
  buscar: 'Buscar',
  navegar: 'Navegar',
  novedades: 'Novedades',
  ajustes: 'Ajustes',
  renglon: 'Renglón',
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ paginas?: string[] }>
}): Promise<Metadata> {
  const { paginas } = await params
  const primera = (paginas?.[0] ?? '') as Pagina
  return { title: TITULOS[primera] ?? 'PreconsNav' }
}

export default async function PaginaPrecons({
  params,
}: {
  params: Promise<{ paginas?: string[] }>
}) {
  const { paginas } = await params
  const primera = paginas?.[0] ?? ''
  const resto = paginas?.slice(1) ?? []

  if (resto.length > 0) notFound()

  switch (primera as Pagina) {
    case '':
      return <Bienvenida />
    case 'buscar':
      return (
        <PortadaCarga>
          <Buscador />
        </PortadaCarga>
      )
    case 'navegar':
      return (
        <PortadaCarga>
          <Navegador />
        </PortadaCarga>
      )
    case 'novedades':
      return (
        <PortadaCarga>
          <Novedades changelog={leerChangelog()} />
        </PortadaCarga>
      )
    case 'ajustes':
      return (
        <PortadaCarga>
          <Ajustes />
        </PortadaCarga>
      )
    case 'renglon':
      return (
        <PortadaCarga>
          <Suspense fallback={null}>
            <FichaPorQuery />
          </Suspense>
        </PortadaCarga>
      )
    default:
      notFound()
  }
}
