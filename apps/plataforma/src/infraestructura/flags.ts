// ===================================================================
// FLUJOS FD — banderas de funcionalidad por flujo (F-E · FD-8..12)
// -------------------------------------------------------------------
// El plan de la Fase 2 exige que CADA flujo de datos de la fase F-E
// viva tras una bandera de funcionalidad, para poder revertirlo por
// flujo sin tocar código: «Cada flujo queda tras una bandera de
// funcionalidad (feature flag) para poder revertirlo por flujo».
//
// Mecanismo: la variable NEXT_PUBLIC_FLAGS_FD (fijada en el
// next.config.ts del shell — todos los flujos de F-E por defecto)
// enumera los flujos activos como «FD-1,FD-2,…». Para revertir un
// flujo basta retirarlo de la variable de entorno del proyecto Vercel
// y redesplegar: las rutas del servidor dejan de responderlo y el
// cliente deja de renderizarlo (los módulos leen la MISMA variable).
//
// Duplicado a propósito en @suite/modulo-construchub y
// @suite/modulo-controlobra (mismo contrato): cada paquete se
// mantiene montable por su cuenta.
// ===================================================================

/** Los flujos de datos de la fase F-E (FD-5 y FD-6 viven en F-F). */
export const FLUJOS_FASE_E = [
  'FD-1',
  'FD-2',
  'FD-3',
  'FD-4',
  'FD-7',
  'FD-8',
  'FD-9',
  'FD-10',
  'FD-11',
  'FD-12',
] as const

const LISTA_DEFECTO = FLUJOS_FASE_E.join(',')

/** ¿El flujo FD está habilitado en este despliegue? (servidor). */
export function fdHabilitado(fd: string): boolean {
  const lista = (process.env.NEXT_PUBLIC_FLAGS_FD ?? LISTA_DEFECTO)
    .toUpperCase()
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return lista.includes(fd.toUpperCase())
}

/** Respuesta estándar cuando el flujo está revertido (apagado). */
export function flujoRevertido(): Response {
  return Response.json(
    { error: 'Flujo de datos deshabilitado en este despliegue' },
    { status: 404 },
  )
}
