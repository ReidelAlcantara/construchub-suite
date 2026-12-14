'use client'

// ===================================================================
// USAR ERRORES FORMULARIO — hook de validación inline (Sprint 3 · Capa 4)
// Plan UI Nivel Dios · docs/UI-NIVEL-DIOS.md
// ===================================================================
// Patrón único de errores para los flujos de alta:
//   1. El usuario envía el formulario → `validar()` recibe las reglas
//      ya evaluadas (cada regla aporta `error` solo si falla).
//   2. Los errores se muestran inline bajo cada campo con
//      CampoFormulario y el primer campo inválido recibe el foco.
//   3. `limpiar(campo)` borra el error en cuanto el usuario edita
//      ese campo (feedback inmediato, sin volver a molestar).
//
// Decisiones:
//   · Validación al enviar (no al teclear): evita regañar al usuario
//     mientras aún está completando el formulario.
//   · Cero dependencias nuevas: la evaluación de reglas vive en cada
//     formulario porque conoce sus dominios (p. ej. "la cantidad no
//     puede exceder el disponible del inventario").
// ===================================================================

import { useCallback, useState } from 'react'

export interface ReglaCampo {
  /** Clave del campo (misma clave que usa CampoFormulario `error={errores.xxx}`). */
  campo: string
  /** Mensaje a mostrar; `undefined` = el campo es válido. */
  error?: string
  /** id del control; el primero con error recibe el foco. */
  id?: string
}

export function useErroresFormulario() {
  const [errores, setErrores] = useState<Record<string, string>>({})

  /**
   * Valida el formulario con las reglas dadas. Devuelve `true` si
   * todo es válido (y entonces el llamador puede guardar). Si hay
   * errores, los registra y enfoca el primer control inválido.
   */
  const validar = useCallback((reglas: ReglaCampo[]) => {
    const nuevos: Record<string, string> = {}
    let primerIdInvalido: string | null = null
    for (const regla of reglas) {
      if (regla.error) {
        nuevos[regla.campo] = regla.error
        if (!primerIdInvalido && regla.id) primerIdInvalido = regla.id
      }
    }
    setErrores(nuevos)
    if (primerIdInvalido) {
      document.getElementById(primerIdInvalido)?.focus()
    }
    return Object.keys(nuevos).length === 0
  }, [])

  /** Borra el error de un campo cuando el usuario lo edita. */
  const limpiar = useCallback((campo: string) => {
    setErrores((prev) => {
      if (!(campo in prev)) return prev
      const copia = { ...prev }
      delete copia[campo]
      return copia
    })
  }, [])

  const limpiarTodo = useCallback(() => setErrores({}), [])

  return { errores, validar, limpiar, limpiarTodo }
}
