// ===================================================================
// HELPERS DE RESPUESTA API TIPADOS
// ===================================================================
// Aseguran que todas las API routes devuelvan una estructura
// consistente, mejorando el end-to-end type safety entre el server
// y los viewmodels del cliente.
//
// Convención:
//   - Éxito: { ok: true, data: T }
//   - Error: { ok: false, error: { message, code?, details? } }
//
// Uso en route handlers:
//   import { apiSuccess, apiError } from '@gestion/lib/api-response'
//   return apiSuccess(data)              // 200
//   return apiSuccess(nuevo, 201)        // 201 created
//   return apiError('No encontrado', 404)
//   return apiError('Validación fallida', 400, { field: 'nombre' })
// ===================================================================

import { NextResponse } from 'next/server'
import type { ApiSuccess, ApiError } from '@suite/modulo-construchub/lib/api-fetch'

export function apiSuccess<T>(
  data: T,
  status: number = 200,
  headers?: HeadersInit,
): NextResponse<ApiSuccess<T>> {
  const body: ApiSuccess<T> = { ok: true, data }
  return NextResponse.json(body, { status, headers })
}

export function apiError(
  message: string,
  status: number = 400,
  details?: Record<string, unknown>,
  code?: string,
): NextResponse<ApiError> {
  const body: ApiError = {
    error: message,
    ...(code ? { code } : {}),
    ...(details ? { details } : {}),
  }
  return NextResponse.json(body, { status })
}

/**
 * Helper para errores de validación (400).
 */
export function apiValidationError(
  errors: Record<string, string>,
): NextResponse<ApiError> {
  return apiError('Error de validación', 400, errors, 'VALIDATION_ERROR')
}

/**
 * Helper para errores 401 (sin sesión).
 */
export function apiUnauthorized(
  message: string = 'Debe iniciar sesión',
): NextResponse<ApiError> {
  return apiError(message, 401, undefined, 'UNAUTHORIZED')
}

/**
 * Helper para errores 403 (sin permisos).
 */
export function apiForbidden(
  message: string = 'No tiene permisos para esta acción',
): NextResponse<ApiError> {
  return apiError(message, 403, undefined, 'FORBIDDEN')
}

/**
 * Helper para errores 404 (no encontrado).
 */
export function apiNotFound(
  message: string = 'Recurso no encontrado',
): NextResponse<ApiError> {
  return apiError(message, 404, undefined, 'NOT_FOUND')
}

/**
 * Helper para errores 500 (interno del servidor).
 */
export function apiServerError(
  message: string = 'Error interno del servidor',
  details?: Record<string, unknown>,
): NextResponse<ApiError> {
  return apiError(message, 500, details, 'INTERNAL_ERROR')
}
