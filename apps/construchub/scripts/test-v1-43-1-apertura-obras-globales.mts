// ===================================================================
// REPRODUCCIÓN (DOM real): crash «This page couldn't load» al abrir
// una obra global recién creada — v1.43.0 en producción
// ===================================================================
// Monta ObrasList → ObraDetalle en happy-dom con fetch simulado
// (respuestas exactas de la API para una obra global nueva) y deja
// correr efectos + queries + re-render, como haría el navegador.
// Una excepción de render aquí = la pantalla «This page couldn't
// load» de Next.js en producción (la app no tiene error.tsx).
// ===================================================================

import { Window } from 'happy-dom'

// ---- 1. Globals de navegador ANTES de importar la app ----
const win = new Window()
const props = [
  'document', 'navigator', 'localStorage', 'location',
  'HTMLFormElement', 'HTMLInputElement', 'HTMLTextAreaElement',
  'HTMLSelectElement', 'HTMLButtonElement', 'HTMLAnchorElement',
  'HTMLDivElement', 'HTMLSpanElement', 'HTMLImageElement',
  'HTMLLabelElement', 'HTMLParagraphElement', 'HTMLOptionElement',
  'HTMLUListElement', 'HTMLLIElement', 'HTMLCanvasElement',
  'HTMLTableElement', 'HTMLTableRowElement', 'HTMLTableCellElement',
  'HTMLStyleElement', 'HTMLLinkElement', 'HTMLMetaElement',
  'CharacterData', 'Text', 'Comment', 'DocumentFragment',
  'CustomEvent', 'Event', 'EventTarget', 'MutationObserver',
  'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame',
  'HTMLElement', 'Element', 'Node', 'SVGElement', 'FileReader', 'Blob',
  'URL', 'File', 'FormData', 'XMLHttpRequest', 'AbortController',
  'IntersectionObserver', 'ResizeObserver', 'history', 'screen',
] as const
for (const p of props) {
  try {
    const v = (win as any)[p]
    if (v !== undefined) (globalThis as any)[p] = v
  } catch {
    // navigator y otros getters de solo lectura: se omiten
  }
}
;(globalThis as any).window = win
;(globalThis as any).self = win
if (!(globalThis as any).matchMedia) {
  ;(globalThis as any).matchMedia = () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  })
}

// ---- 2. Mock de fetch: API de una obra global recién creada ----
type Res = { status: number; body: unknown }

const OBRA_GLOBAL = {
  id: 'obra-g1',
  nombre: 'Hotel Prueba Global',
  instalacionHotelera: 'Instalación Prueba',
  cadenaHotelera: 'Cadena Prueba',
  habitacionesTotales: 0,
  usuarioId: 'u1',
  nombreResponsable: 'Reidel',
  totalObjetosEnEjercicio: 0,
  createdAt: '2026-10-12T20:00:00.000Z',
  updatedAt: '2026-10-12T20:00:00.000Z',
  nombreUltimaEdicion: null,
  ultimaEdicionEn: null,
  ejercicioAnio: null,
  habitacionesFueraOrden: 0,
  cronograma: {
    fechaInicio: null,
    fechaFin: null,
    terminada: false,
    fechaFinReal: null,
    totalObjetos: 0,
    objetosTerminados: 0,
    objetosConPlazo: 0,
  },
}

const RESPUESTAS: Record<string, Res> = {
  'GET /api/obras': { status: 200, body: { obras: [OBRA_GLOBAL] } },
  'GET /api/obras/obra-g1/objetos': { status: 200, body: { objetos: [] } },
  'GET /api/obras/obra-g1/habitaciones-fuera-orden': {
    status: 200,
    body: { habitaciones: [] },
  },
  'GET /api/obras/obra-g1/cronograma-consolidado': {
    status: 200,
    body: {
      consolidado: {
        objetos: [],
        conPlan: 0,
        objetosCriticos: 0,
        objetosAtencion: 0,
        totalAtrasadas: 0,
        totalCriticasAtrasadas: 0,
        totalAlertasDanger: 0,
        totalAlertasWarning: 0,
        avanceFisico: null,
        inicioPlan: null,
        finPlan: null,
        finPronostico: null,
        desvioPlazoDias: null,
        resumen: 'Sin cronogramas',
      },
    },
  },
  'POST /api/obras/obra-g1/apertura': { status: 201, body: { ok: true } },
  'POST /api/obras/obra-g1/bloqueo': { status: 201, body: { ok: true } },
  'DELETE /api/obras/obra-g1/bloqueo': { status: 200, body: { ok: true } },
  'GET /api/ejercicios': {
    status: 200,
    body: {
      ejercicios: [
        { id: 'e2026', anio: 2026, nombre: 'Ejercicio 2026', activo: true, cerrado: false },
        { id: 'e2025', anio: 2025, nombre: 'Ejercicio 2025', activo: false, cerrado: true },
      ],
    },
  },
}

const llamadas: string[] = []
;(globalThis as any).fetch = async (input: any, init?: any) => {
  const url = typeof input === 'string' ? input : input?.url ?? ''
  const method = (init?.method ?? 'GET').toUpperCase()
  llamadas.push(`${method} ${url}`)
  const clave = Object.keys(RESPUESTAS).find((k) => {
    const [m, ruta] = k.split(' ')
    return m === method && url.split('?')[0] === ruta
  })
  if (clave) {
    const r = RESPUESTAS[clave]
    return new Response(JSON.stringify(r.body), {
      status: r.status,
      headers: { 'content-type': 'application/json' },
    })
  }
  console.log(`[mock] 500 no mapeado: ${method} ${url}`)
  return new Response(JSON.stringify({ error: 'mock: no mapeado' }), {
    status: 500,
  })
}

// ---- 3. Entorno React act() + todo dentro de un IIFE asíncrono ----
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

async function main() {
  const React = await import('react')
  const { act } = React
  const { createRoot } = await import('react-dom/client')
  // Provider de la MISMA instancia de react-query que usa la app
  const { QueryProvider } = await import('@suite/modulo-construchub/presentation/providers')

  const { useAuthViewModel } = await import(
    '@/presentation/viewmodels/auth.viewmodel'
  )

  useAuthViewModel.setState({
    sesion: {
      usuarioId: 'u1',
      nombre: 'Reidel',
      rol: 'DUEÑO',
      ejercicioId: 'e2026',
      ejercicioAnio: 2026,
    } as any,
    cargando: false,
  })

  const { ObrasList } = await import(
    '@/presentation/components/obras/obras-list'
  )

  const container = win.document.createElement('div')
  win.document.body.appendChild(container)

  const errores: string[] = []
  process.on('uncaughtException', (e) =>
    errores.push('uncaught: ' + (e as Error).stack),
  )
  process.on('unhandledRejection', (e: any) =>
    errores.push('rejection: ' + String(e?.stack ?? e)),
  )

  const esperar = async (ms: number) => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, ms))
    })
  }

  let root: any
  try {
    await act(async () => {
      root = createRoot(container)
      root.render(
        React.createElement(
          QueryProvider,
          null,
          React.createElement(ObrasList, {
            obraIdSeleccionada: null,
            onSeleccionarObra: () => {},
            objetoIdSeleccionado: null,
            onSeleccionarObjeto: () => {},
          }),
        ),
      )
    })
    await esperar(300)
    console.log(`FASE 1 (lista) · render OK · ${container.innerHTML.length} chars`)

    // === ABRIR la obra global (detalle) ===
    await act(async () => {
      root.render(
        React.createElement(
          QueryProvider,
          null,
          React.createElement(ObrasList, {
            obraIdSeleccionada: 'obra-g1',
            onSeleccionarObra: () => {},
            objetoIdSeleccionado: null,
            onSeleccionarObjeto: () => {},
          }),
        ),
      )
    })
    await esperar(600)
    console.log(
      `FASE 2 (obra abierta) · render OK · ${container.innerHTML.length} chars`,
    )
  } catch (e) {
    console.log('💥 CRASH DE RENDER:')
    console.log('   ', (e as Error).message)
    console.log(
      '    ' + (e as Error).stack?.split('\n').slice(0, 14).join('\n    '),
    )
  }

  if (errores.length) {
    console.log('\n💥 ERRORES NO CONTROLADOS:')
    for (const e of errores.slice(0, 5))
      console.log('   ' + e.split('\n').slice(0, 8).join('\n   '))
  } else {
    console.log('\n(sin errores no controlados)')
  }

  const texto = container.textContent?.replace(/\s+/g, ' ').slice(0, 400)
  console.log('\n[texto visible]', texto)
  console.log('\n[llamadas fetch]')
  for (const l of llamadas) console.log('  ' + l)

  process.exit(0)
}

main().catch((e) => {
  console.error('💥 ERROR GLOBAL:', e)
  process.exit(1)
})
