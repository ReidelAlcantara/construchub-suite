// ===================================================================
// VIEWMODEL: Autenticación (Zustand store)
// ===================================================================
// Gestiona el estado de autenticación del lado del cliente.
// Mantiene sincronizada la sesión con el backend mediante llamadas
// a las API routes.
// ===================================================================

'use client'

import { create } from 'zustand'
import type { SesionUsuario, UsuarioPublico, RolUsuario } from '../../domain/types'
import { rutaInterna } from '../../rutas'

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
  iniciarSesion: (usuarioId: string, pin: string) => Promise<{ ok: boolean; error?: string; sesion?: SesionUsuario }>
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
      const res = await fetch(rutaInterna('/api/auth/session'), { cache: 'no-store' })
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
      const res = await fetch(rutaInterna('/api/auth/usuarios'), { cache: 'no-store' })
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
      const res = await fetch(rutaInterna('/api/auth/login'), { cache: 'no-store', 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuarioId, pin }),
      })
      const data = await res.json()
      if (!res.ok) {
        return { ok: false, error: data.error ?? 'Error al iniciar sesión' }
      }
      const sesion = data.sesion as SesionUsuario
      set({ sesion })
      return { ok: true, sesion }
    } catch {
      return { ok: false, error: 'Error de conexión. Intente nuevamente.' }
    }
  },

  /**
   * Cierra la sesión y limpia el estado del cliente.
   */
  cerrarSesion: async () => {
    try {
      await fetch(rutaInterna('/api/auth/logout'), { method: 'POST' })
    } finally {
      set({ sesion: null })
    }
  },

  /**
   * Cambia el ejercicio contable activo en la sesión actual.
   * Esto afecta el aislamiento de datos: solo se muestran los registros
   * del ejercicio seleccionado.
   *
   * Persiste el cambio en el servidor (actualiza la cookie JWT) para
   * que las siguientes peticiones API usen el ejercicio correcto.
   */
  seleccionarEjercicio: async (ejercicioId, ejercicioAnio) => {
    const actual = get().sesion
    if (!actual) return

    // Optimistic update: cambiamos el estado local inmediatamente
    // para una UX fluida, y luego persistimos en el servidor.
    set({
      sesion: {
        ...actual,
        ejercicioId,
        ejercicioAnio,
      },
    })

    // BUG-04: avisar al resto de la app de que el ejercicio cambió.
    // use-sync-manager (montado en el shell) escucha este evento y
    // purga TODA la caché de TanStack Query — antes los informes
    // mostraban datos del año anterior hasta 5 minutos (staleTime)
    // y los paneles ya montados no refrescaban nunca.
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('construchub:ejercicio-cambiado'))
    }

    try {
      const res = await fetch(rutaInterna('/api/auth/ejercicio'), { cache: 'no-store', 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ejercicioId }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        // Revertir en caso de error.
        set({ sesion: actual })
        throw new Error(data.error ?? 'Error al cambiar ejercicio')
      }
    } catch {
      // Revertir en caso de error de red.
      set({ sesion: actual })
    }
  },
}))

// Hook de conveniencia para verificar permisos por rol.
export function useTienePermiso(rolesPermitidos: RolUsuario[]): boolean {
  const sesion = useAuthViewModel((s) => s.sesion)
  return sesion ? rolesPermitidos.includes(sesion.rol) : false
}
