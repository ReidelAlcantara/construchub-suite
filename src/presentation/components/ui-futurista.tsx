// ===================================================================
// COMPONENTE: Contenedores y elementos futuristas reutilizables
// ===================================================================
// Diseño visual novedoso para ConstrucHub:
// - Glassmorphism (vidrio esmerilado con backdrop-blur)
// - Gradientes sutiles con colores cálidos (ámbar/naranja)
// - Bordes con glow al hover
// - Animaciones suaves con framer-motion
// ===================================================================

'use client'

import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

// -------------------------------------------------------------------
// GlassCard: tarjeta con efecto glassmorphism
// -------------------------------------------------------------------
interface GlassCardProps {
  children: ReactNode
  className?: string
  glow?: 'primary' | 'accent' | 'none'
  hover?: boolean
}

export function GlassCard({
  children,
  className,
  glow = 'none',
  hover = false,
}: GlassCardProps) {
  const glowClass = {
    primary: 'hover:shadow-[0_0_30px_-5px_var(--primary)] hover:border-primary/40',
    accent: 'hover:shadow-[0_0_30px_-5px_var(--accent)] hover:border-accent/40',
    none: '',
  }[glow]

  return (
    <div
      className={cn(
        'relative rounded-2xl border border-border bg-card/40 backdrop-blur-md',
        'transition-all duration-300',
        hover && glowClass,
        className,
      )}
    >
      {children}
    </div>
  )
}

// -------------------------------------------------------------------
// GradientText: texto con gradiente
// -------------------------------------------------------------------
interface GradientTextProps {
  children: ReactNode
  className?: string
  variant?: 'primary' | 'accent' | 'mixed'
}

export function GradientText({
  children,
  className,
  variant = 'mixed',
}: GradientTextProps) {
  const gradient = {
    primary: 'from-primary to-accent',
    accent: 'from-accent to-primary',
    mixed: 'from-primary via-accent to-primary',
  }[variant]

  return (
    <span
      className={cn(
        'bg-gradient-to-r bg-clip-text text-transparent',
        gradient,
        className,
      )}
    >
      {children}
    </span>
  )
}

// -------------------------------------------------------------------
// GlowBadge: badge con efecto glow
// -------------------------------------------------------------------
interface GlowBadgeProps {
  children: ReactNode
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info'
  className?: string
}

export function GlowBadge({
  children,
  variant = 'default',
  className,
}: GlowBadgeProps) {
  const variants = {
    default: 'bg-primary/10 text-primary border-primary/30',
    success: 'bg-green-500/10 text-green-500 border-green-500/30',
    warning: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/30',
    danger: 'bg-destructive/10 text-destructive border-destructive/30',
    info: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
  }[variant]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border',
        variants,
        className,
      )}
    >
      {children}
    </span>
  )
}

// -------------------------------------------------------------------
// SectionTitle: título de sección con decoración futurista
// -------------------------------------------------------------------
interface SectionTitleProps {
  icon?: ReactNode
  title: string
  subtitle?: string
  action?: ReactNode
}

export function SectionTitle({
  icon,
  title,
  subtitle,
  action,
}: SectionTitleProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
      <div className="flex items-center gap-3">
        {icon && (
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 flex items-center justify-center">
            {icon}
          </div>
        )}
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  )
}

// -------------------------------------------------------------------
// StatCard: tarjeta de estadística con icono
// -------------------------------------------------------------------
interface StatCardProps {
  icon: ReactNode
  label: string
  value: string | number
  sublabel?: string
  variant?: 'primary' | 'accent' | 'blue' | 'red' | 'green'
}

export function StatCard({
  icon,
  label,
  value,
  sublabel,
  variant = 'primary',
}: StatCardProps) {
  const colors = {
    primary: 'bg-primary/10 text-primary',
    accent: 'bg-accent/10 text-accent',
    blue: 'bg-blue-500/10 text-blue-500',
    red: 'bg-destructive/10 text-destructive',
    green: 'bg-green-500/10 text-green-500',
  }[variant]

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-card/40 backdrop-blur-sm p-4 flex items-center gap-3"
    >
      <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0', colors)}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
          {label}
        </p>
        <p className="font-display text-lg font-bold truncate">{value}</p>
        {sublabel && (
          <p className="text-[10px] text-muted-foreground truncate">{sublabel}</p>
        )}
      </div>
    </motion.div>
  )
}

// -------------------------------------------------------------------
// FloatingButton: botón con efecto hover elevado
// -------------------------------------------------------------------
interface FloatingButtonProps {
  children: ReactNode
  onClick?: () => void
  className?: string
  variant?: 'primary' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}

export function FloatingButton({
  children,
  onClick,
  className,
  variant = 'primary',
  size = 'md',
}: FloatingButtonProps) {
  const variants = {
    primary:
      'bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-lg shadow-primary/20',
    outline: 'border-2 border-primary/50 text-primary hover:bg-primary/10',
    ghost: 'text-muted-foreground hover:text-foreground hover:bg-muted',
  }[variant]

  const sizes = {
    sm: 'h-9 px-3 text-sm',
    md: 'h-11 px-5 text-sm',
    lg: 'h-12 px-6 text-base',
  }[size]

  return (
    <motion.button
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all',
        variants,
        sizes,
        className,
      )}
    >
      {children}
    </motion.button>
  )
}

// -------------------------------------------------------------------
// AnimatedBackground: fondo decorativo futurista
// -------------------------------------------------------------------
export function AnimatedBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
      <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
      <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-64 w-64 rounded-full bg-primary/5 blur-3xl" />
    </div>
  )
}
