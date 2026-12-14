// ===================================================================
// VIEWMODEL: Gestión de Usuarios (panel administrativo)
// ===================================================================
// Expone operaciones para crear, actualizar y eliminar usuarios.
// Utiliza TanStack Query para cacheo, revalidación y manejo de
// estados de carga/error.
// ===================================================================

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { RolUsuario } from '../../domain/types'
import { rutaInterna } from '../../rutas'

// Clave de cache para la lista de usuarios.
const USUARIOS_KEY = ['usuarios'] as const

/**
 * Hook para listar usuarios activos (con permisos administrativos).
 */
export function useUsuarios() {
  return useQuery({
    queryKey: USUARIOS_KEY,
    queryFn: async () => {
      const res = await fetch(rutaInterna('/api/usuarios'), { cache: 'no-store' })
      if (!res.ok) {
        throw new Error('Error al cargar usuarios')
      }
      const data = await res.json()
      return data.usuarios as Array<{ id: string; nombre: string; rol: RolUsuario }>
    },
  })
}

/**
 * Hook para crear un nuevo usuario.
 */
export function useCrearUsuario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { nombre: string; pin: string; rol: RolUsuario }) => {
      const res = await fetch(rutaInterna('/api/usuarios'), { cache: 'no-store', 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al crear usuario')
      }
      return data.usuario
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: USUARIOS_KEY })
      // También invalidamos la lista pública de acceso.
      qc.invalidateQueries({ queryKey: ['usuarios-acceso'] })
    },
  })
}

/**
 * Hook para actualizar un usuario existente.
 */
export function useActualizarUsuario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      nombre?: string
      pin?: string
      pinActual?: string
      rol?: RolUsuario
      activo?: boolean
    }) => {
      const res = await fetch(rutaInterna(`/api/usuarios/${input.id}`), { cache: 'no-store', 
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al actualizar usuario')
      }
      return data.usuario
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: USUARIOS_KEY })
      qc.invalidateQueries({ queryKey: ['usuarios-acceso'] })
    },
  })
}

/**
 * Hook para eliminar un usuario.
 */
export function useEliminarUsuario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(rutaInterna(`/api/usuarios/${id}`), { cache: 'no-store',  method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error ?? 'Error al eliminar usuario')
      }
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: USUARIOS_KEY })
      qc.invalidateQueries({ queryKey: ['usuarios-acceso'] })
    },
  })
}
