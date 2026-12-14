'use client'

// ===================================================================
// MOTION — gramática de movimiento global (Sprint 2 · Capa 6)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// Fuente única para duraciones, curvas y stagger de TODA la app.
// Espejo JS de los tokens --motion-* / --ease-out-expo definidos en
// globals.css (Capa 0), para que el motion de framer-motion y el de
// CSS transiciones usen la MISMA gramática:
//   hover 150ms · entrada 200ms · página 300ms · stagger 30ms
// Regla de accesibilidad: prefers-reduced-motion ⇒ sin movimiento
// (duración 0). Además, <MotionConfig reducedMotion="user"> en
// providers.tsx desactiva transforms a nivel global.
// ===================================================================

import { useReducedMotion } from 'framer-motion'

type Bezier = [number, number, number, number]

/** Duraciones en SEGUNDOS (framer-motion) — espejo de --motion-* (ms) */
export const DURACION = {
  hover: 0.15,
  entrada: 0.2,
  pagina: 0.3,
} as const

/** Curva de salida estándar (expo-out) — espejo de --ease-out-expo */
export const EASING: Bezier = [0.16, 1, 0.3, 1]

/** Retardo entre elementos hermanos de una lista (stagger) */
export const STAGGER = 0.03

/** Hook de conveniencia: ¿el usuario prefiere movimiento reducido? */
export function useMotionReducido(): boolean {
  return useReducedMotion() ?? false
}

/** Transición de cambio de página/vista — 300ms expo-out */
export function transicionPagina(reducido: boolean) {
  return reducido ? { duration: 0 } : { duration: DURACION.pagina, ease: EASING }
}

/** Transición de entrada de un elemento — 200ms expo-out */
export function transicionEntrada(reducido: boolean) {
  return reducido ? { duration: 0 } : { duration: DURACION.entrada, ease: EASING }
}

/** Transición de hover/micro-interacción — 150ms */
export function transicionHover(reducido: boolean) {
  return reducido ? { duration: 0 } : { duration: DURACION.hover, ease: EASING }
}

/** Delay de stagger con tope (evita esperas largas en listas de 50+) */
export function delayStagger(indice: number, reducido: boolean) {
  return reducido ? 0 : Math.min(indice, 12) * STAGGER
}

/**
 * Variantes compartidas para listas: contenedor con staggerChildren
 * + hijos fade-up. Uso:
 *   const { contenedor, item } = variantesLista(reducido)
 *   <motion.div variants={contenedor} initial="hidden" animate="visible">
 *     <motion.div variants={item}>…</motion.div>
 *   </motion.div>
 */
export function variantesLista(reducido: boolean) {
  if (reducido) {
    return { contenedor: undefined, item: undefined }
  }
  return {
    contenedor: {
      hidden: {},
      visible: { transition: { staggerChildren: STAGGER } },
    },
    item: {
      hidden: { opacity: 0, y: 10 },
      visible: {
        opacity: 1,
        y: 0,
        transition: { duration: DURACION.entrada, ease: EASING },
      },
    },
  }
}
