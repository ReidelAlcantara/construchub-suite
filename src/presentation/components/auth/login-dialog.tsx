// ===================================================================
// COMPONENTE: Login — glassmorphism premium con neón
// ===================================================================

'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ShieldCheck, Loader2, UserCircle } from 'lucide-react'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { WelcomeScreen } from '@/presentation/components/splash/welcome-screen'
import { toast } from 'sonner'
import type { UsuarioPublico } from '@/domain/types'

interface LoginDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LoginDialog({ open, onOpenChange }: LoginDialogProps) {
  const [bienvenida, setBienvenida] = useState<{ nombre: string; ejercicioAnio: number | null } | null>(null)

  return (
    <>
      {/* Pantalla de bienvenida post-login (overlay global) */}
      <AnimatePresence>
        {bienvenida && (
          <WelcomeScreen
            nombre={bienvenida.nombre}
            ejercicioAnio={bienvenida.ejercicioAnio}
            duracion={2200}
            onComplete={() => setBienvenida(null)}
          />
        )}
      </AnimatePresence>

      <Dialog open={open && !bienvenida} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md p-0 overflow-hidden gap-0 glass-strong border-primary/20 rounded-3xl">
          {/* Glow decorativo en la parte superior */}
          <div className="absolute -top-20 left-1/2 -translate-x-1/2 h-40 w-40 rounded-full blur-3xl opacity-20 pointer-events-none" style={{ background: 'var(--primary)' }} />
          {open && !bienvenida && (
            <LoginDialogContent
              key={`login-${open}`}
              onOpenChange={onOpenChange}
              onLoginExitoso={(nombre, ejercicioAnio) => {
                // Cerrar el diálogo Y mostrar la pantalla de bienvenida
                onOpenChange(false)
                setBienvenida({ nombre, ejercicioAnio })
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function LoginDialogContent({
  onOpenChange,
  onLoginExitoso,
}: {
  onOpenChange: (open: boolean) => void
  onLoginExitoso: (nombre: string, ejercicioAnio: number | null) => void
}) {
  const { usuariosAcceso, cargarUsuariosAcceso, iniciarSesion, cargandoUsuarios } = useAuthViewModel()

  const [usuarioSel, setUsuarioSel] = useState<UsuarioPublico | null>(null)
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)

  const cargar = useCallback(() => { cargarUsuariosAcceso() }, [cargarUsuariosAcceso])
  useEffect(() => { cargar() }, [cargar])

  const handleAcceder = async () => {
    if (!usuarioSel || pin.length < 4) return
    setEnviando(true)
    const resultado = await iniciarSesion(usuarioSel.id, pin)
    setEnviando(false)
    if (resultado.ok) {
      toast.success(`Bienvenido, ${usuarioSel.nombre}`)
      // Disparar pantalla de bienvenida con el año del ejercicio
      onLoginExitoso(usuarioSel.nombre, resultado.sesion?.ejercicioAnio ?? null)
    } else {
      toast.error(resultado.error ?? 'No se pudo iniciar sesión')
      setPin('')
    }
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && pin.length >= 4 && !enviando) handleAcceder()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, enviando, usuarioSel])

  return (
    <>
      <DialogHeader className="px-6 pt-6 pb-4 border-b border-border/30">
        <div className="flex items-center gap-3">
          {usuarioSel && (
            <Button variant="ghost" size="icon" className="h-8 w-8 -ml-2" onClick={() => { setUsuarioSel(null); setPin('') }} aria-label="Volver a la lista de usuarios">
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </Button>
          )}
          <div>
            <DialogTitle className="text-lg font-display">
              {usuarioSel ? 'Ingrese su PIN' : 'Seleccione su usuario'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {usuarioSel ? `${usuarioSel.nombre} · ${usuarioSel.rol}` : 'Acceso restringido a usuarios autorizados'}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="p-6">
        <AnimatePresence mode="wait">
          {!usuarioSel && (
            <motion.div
              key="lista"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {cargandoUsuarios ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Cargando usuarios...</p>
                </div>
              ) : usuariosAcceso.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-sm text-muted-foreground">No hay usuarios activos.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {usuariosAcceso.map((usuario) => (
                    <button
                      key={usuario.id}
                      onClick={() => setUsuarioSel(usuario)}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl glass border-glow hover:bg-card/60 transition-all text-left group"
                    >
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center font-bold text-xs text-primary-foreground group-hover:scale-110 transition-transform">
                        {usuario.nombre.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{usuario.nombre}</p>
                        <p className="text-xs text-muted-foreground/70">
                          {usuario.rol === 'DUEÑO' ? 'Dueño de la plataforma' : usuario.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Usuario'}
                        </p>
                      </div>
                      <UserCircle className="h-5 w-5 text-muted-foreground/30 group-hover:text-primary transition-colors" />
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {usuarioSel && (
            <motion.div
              key="pin"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-center gap-6 py-4"
            >
              <div className="relative">
                <div className="h-20 w-20 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center font-display text-2xl font-bold text-primary-foreground animate-pulse-neon">
                  {usuarioSel.nombre.charAt(0).toUpperCase()}
                </div>
              </div>

              <div className="text-center">
                <p className="font-display font-medium text-lg">{usuarioSel.nombre}</p>
                <p className="text-xs text-muted-foreground/70 mt-0.5">
                  {usuarioSel.rol === 'DUEÑO' ? 'Dueño de la plataforma' : usuarioSel.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Usuario'}
                </p>
              </div>

              <div className="flex flex-col items-center gap-2">
                <InputOTP maxLength={8} value={pin} onChange={setPin} autoFocus>
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                  </InputOTPGroup>
                </InputOTP>
                <p className="text-xs text-muted-foreground/60 mt-2">Ingrese su PIN de 4 a 8 dígitos</p>
              </div>

              <Button
                onClick={handleAcceder}
                disabled={pin.length < 4 || enviando}
                className="btn-shimmer w-full h-12 rounded-2xl bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-all"
              >
                {enviando ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Verificando...</>
                ) : (
                  <><ShieldCheck className="mr-2 h-4 w-4" />Acceder</>
                )}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}
