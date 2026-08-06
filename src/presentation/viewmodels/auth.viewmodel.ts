// ===================================================================
// VIEWMODEL: Autenticación (Zustand store)
// ===================================================================
// Gestiona el estado de autenticación del lado del cliente.
// Mantiene sincronizada la sesión con el backend mediante llamadas
// a las API routes.
// ===================================================================

'use client'

import { create } from 'zustand'
import type { SesionUsuario, UsuarioPublico, RolUsuario } from '@/domain/types'

interface AuthState {
  // Sesión actual (null si no autenticado).
  sesion: SesionUsuario | null
  // Indica si se está verificando la sesión al cargar la página.
  cargando: boolean
  // Lista de usuarios activos para la pantalla de acceso.
  usuariosAcceso: UsuarioPublico[]
  // Cargando lista de usuarios.
  cargandoUsuarios: boolean

  // Acciones del viewmodel.
  cargarSesion: () => Promise<void>
  cargarUsuariosAcceso: () => Promise<void>
  iniciarSesion: (usuarioId: string, pin: string) => Promise<{ ok: boolean; error?: string }>
  cerrarSesion: () => Promise<void>
  seleccionarEjercicio: (ejercicioId: string, ejercicioAnio: number) => void
}

export const useAuthViewModel = create<AuthState>((set, get) => ({
  sesion: null,
  cargando: true,
  usuariosAcceso: [],
  cargandoUsuarios: false,

  /**
   * Verifica si hay una sesión activa consultando el backend.
   * Se ejecuta al cargar la página.
   */
  cargarSesion: async () => {
    try {
      set({ cargando: true })
      const res = await fetch('/api/auth/session', { cache: 'no-store' })
      if (!res.ok) {
        set({ sesion: null })
        return
      }
      const data = await res.json()
      set({ sesion: data.sesion ?? null })
    } catch {
      set({ sesion: null })
    } finally {
      set({ cargando: false })
    }
  },

  /**
   * Carga la lista de usuarios activos para la pantalla de acceso.
   */
  cargarUsuariosAcceso: async () => {
    try {
      set({ cargandoUsuarios: true })
      const res = await fetch('/api/auth/usuarios', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      set({ usuariosAcceso: data.usuarios ?? [] })
    } finally {
      set({ cargandoUsuarios: false })
    }
  },

  /**
   * Autentica al usuario con su ID y PIN.
   * Devuelve { ok: true } si tuvo éxito, o { ok: false, error } si falló.
   */
  iniciarSesion: async (usuarioId, pin) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuarioId, pin }),
      })
      const data = await res.json()
      if (!res.ok) {
        return { ok: false, error: data.error ?? 'Error al iniciar sesión' }
      }
      set({ sesion: data.sesion as SesionUsuario })
      return { ok: true }
    } catch {
      return { ok: false, error: 'Error de conexión. Intente nuevamente.' }
    }
  },

  /**
   * Cierra la sesión y limpia el estado del cliente.
   */
  cerrarSesion: async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      set({ sesion: null })
    }
  },

  /**
   * Cambia el ejercicio contable activo en la sesión actual.
   * Esto afecta el aislamiento de datos: solo se muestran los registros
   * del ejercicio seleccionado.
   */
  seleccionarEjercicio: (ejercicioId, ejercicioAnio) => {
    const actual = get().sesion
    if (!actual) return
    set({
      sesion: {
        ...actual,
        ejercicioId,
        ejercicioAnio,
      },
    })
    // Nota: el cambio se persistirá en el servidor cuando se realice
    // una operación que requiera el ejercicio. Por simplicidad de la v1,
    // se mantiene solo en el cliente; en una próxima iteración se puede
    // agregar un endpoint /api/auth/ejercicio para persistirlo.
  },
}))

// Hook de conveniencia para verificar permisos por rol.
export function useTienePermiso(rolesPermitidos: RolUsuario[]): boolean {
  const sesion = useAuthViewModel((s) => s.sesion)
  return sesion ? rolesPermitidos.includes(sesion.rol) : false
}
