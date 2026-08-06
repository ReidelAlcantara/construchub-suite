// ===================================================================
// COMPONENTE: Pantalla de Acceso (Login)
// ===================================================================
// Modal de pantalla completa con dos pasos:
// 1. Selección de usuario de la lista de usuarios activos.
// 2. Entrada del PIN mediante input-otp.
//
// El contenido se remonta con key cuando open pasa a true, lo que
// reinicia el estado del formulario sin usar setState en effect.
// ===================================================================

'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, X, ShieldCheck, Loader2, UserCircle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { useAuthViewModel } from '@/presentation/viewmodels/auth.viewmodel'
import { toast } from 'sonner'
import type { UsuarioPublico } from '@/domain/types'

interface LoginDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LoginDialog({ open, onOpenChange }: LoginDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden gap-0">
        {/* key={open} fuerza el remount cuando el modal se abre/cierra.
            Al remontar, todo el estado interno se reinicia automáticamente,
            sin necesidad de llamar setState dentro de useEffect. */}
        {open && (
          <LoginDialogContent
            key={`login-${open}`}
            onOpenChange={onOpenChange}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

// -------------------------------------------------------------------
// Componente interno: contenido del modal de login.
// Se monta fresco cada vez que el modal se abre.
// -------------------------------------------------------------------
function LoginDialogContent({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const { usuariosAcceso, cargarUsuariosAcceso, iniciarSesion, cargandoUsuarios } =
    useAuthViewModel()

  // Usuario seleccionado (paso 1 → paso 2).
  const [usuarioSel, setUsuarioSel] = useState<UsuarioPublico | null>(null)
  // PIN ingresado.
  const [pin, setPin] = useState('')
  // Estado de envío.
  const [enviando, setEnviando] = useState(false)

  // Cargar usuarios al montar (efecto secundario de red, no de estado).
  const cargar = useCallback(() => {
    cargarUsuariosAcceso()
  }, [cargarUsuariosAcceso])

  useEffect(() => {
    cargar()
  }, [cargar])

  // Manejar envío del PIN.
  const handleAcceder = async () => {
    if (!usuarioSel || pin.length < 4) return
    setEnviando(true)
    const resultado = await iniciarSesion(usuarioSel.id, pin)
    setEnviando(false)

    if (resultado.ok) {
      toast.success(`Bienvenido, ${usuarioSel.nombre}`)
      onOpenChange(false)
    } else {
      toast.error(resultado.error ?? 'No se pudo iniciar sesión')
      setPin('')
    }
  }

  return (
    <>
      <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {usuarioSel && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => {
                  setUsuarioSel(null)
                  setPin('')
                }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <div>
              <DialogTitle className="text-lg font-display">
                {usuarioSel ? 'Ingrese su PIN' : 'Seleccione su usuario'}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {usuarioSel
                  ? `${usuarioSel.nombre} · ${usuarioSel.rol}`
                  : 'Acceso restringido a usuarios autorizados'}
              </DialogDescription>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => onOpenChange(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </DialogHeader>

      <div className="p-6">
        <AnimatePresence mode="wait">
          {/* Paso 1: Lista de usuarios */}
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
                  <Loader2 className="h-6 w-8 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">
                    Cargando usuarios...
                  </p>
                </div>
              ) : usuariosAcceso.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-sm text-muted-foreground">
                    No hay usuarios activos. Contacte al administrador.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {usuariosAcceso.map((usuario) => (
                    <button
                      key={usuario.id}
                      onClick={() => setUsuarioSel(usuario)}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-left group"
                    >
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center font-bold text-primary group-hover:scale-105 transition-transform">
                        {usuario.nombre.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{usuario.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {usuario.rol === 'DUEÑO'
                            ? 'Dueño de la plataforma'
                            : usuario.rol === 'ADMINISTRADOR'
                            ? 'Administrador'
                            : 'Usuario'}
                        </p>
                      </div>
                      <UserCircle className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* Paso 2: Entrada del PIN */}
          {usuarioSel && (
            <motion.div
              key="pin"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-center gap-6 py-4"
            >
              <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center font-bold text-2xl text-primary">
                {usuarioSel.nombre.charAt(0).toUpperCase()}
              </div>

              <div className="text-center">
                <p className="font-medium text-lg">{usuarioSel.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  {usuarioSel.rol === 'DUEÑO'
                    ? 'Dueño de la plataforma'
                    : usuarioSel.rol === 'ADMINISTRADOR'
                    ? 'Administrador'
                    : 'Usuario'}
                </p>
              </div>

              <div className="flex flex-col items-center gap-2">
                <InputOTP
                  maxLength={8}
                  value={pin}
                  onChange={setPin}
                  autoFocus
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                  </InputOTPGroup>
                </InputOTP>
                <p className="text-xs text-muted-foreground mt-2">
                  Ingrese su PIN de 4 a 8 dígitos
                </p>
              </div>

              <Button
                onClick={handleAcceder}
                disabled={pin.length < 4 || enviando}
                className="w-full h-12 rounded-xl"
              >
                {enviando ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verificando...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Acceder
                  </>
                )}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}
