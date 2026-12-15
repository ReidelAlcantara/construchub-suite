// ===================================================================
// LOGGER ESTRUCTURADO
// ===================================================================
// Reemplaza console.error/console.log en API routes con un logger
// que respeta el entorno:
//   - En desarrollo: log legible en consola con colores.
//   - En producción: JSON estructurado compatible con Sentry/Datadog.
//
// Uso:
//   import { logger } from '@gestion/lib/logger'
//   logger.error('Mensaje', { contexto: 'valor', err })
//   logger.info('Evento normal')
//   logger.warn('Advertencia')
//
// Para integrar con Sentry en el futuro:
//   if (process.env.NODE_ENV === 'production' && process.env.SENTRY_DSN) {
//     Sentry.captureMessage(...)
//   }
// ===================================================================

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogEntry {
  level: LogLevel
  message: string
  timestamp: string
  [key: string]: unknown
}

const isProd = process.env.NODE_ENV === 'production'

const COLORS: Record<LogLevel, string> = {
  debug: '\x1b[36m', // cyan
  info: '\x1b[32m', // green
  warn: '\x1b[33m', // yellow
  error: '\x1b[31m', // red
}
const RESET = '\x1b[0m'

function emit(level: LogLevel, message: string, meta?: Record<string, unknown>) {
  const timestamp = new Date().toISOString()

  if (isProd) {
    // En producción: JSON estructurado en una sola línea
    const entry: LogEntry = {
      level,
      message,
      timestamp,
      ...meta,
    }
    // Prettier: solo una línea, fácil de parsear
    const line = JSON.stringify(entry)

    // En Vercel, console.log va a los logs de la función serverless
    if (level === 'error') {
      process.stderr.write(line + '\n')
    } else {
      process.stdout.write(line + '\n')
    }
    return
  }

  // En desarrollo: formato legible con colores
  const prefix = `${COLORS[level]}[${level.toUpperCase()}]${RESET} ${timestamp}`
  const metaStr = meta && Object.keys(meta).length > 0
    ? ' ' + JSON.stringify(meta)
    : ''

  const line = `${prefix} ${message}${metaStr}`
  if (level === 'error') {
    console.error(line)
  } else if (level === 'warn') {
    console.warn(line)
  } else {
    console.log(line)
  }
}

export const logger = {
  debug(message: string, meta?: Record<string, unknown>) {
    if (process.env.DEBUG || !isProd) {
      emit('debug', message, meta)
    }
  },

  info(message: string, meta?: Record<string, unknown>) {
    emit('info', message, meta)
  },

  warn(message: string, meta?: Record<string, unknown>) {
    emit('warn', message, meta)
  },

  error(message: string, meta?: Record<string, unknown>) {
    emit('error', message, meta)
  },

  /**
   * Conveniencia para loguear errores capturados en try/catch.
   * Extrae automáticamente message, stack y name del Error.
   */
  exception(message: string, err: unknown, extra?: Record<string, unknown>) {
    const meta: Record<string, unknown> = { ...extra }
    if (err instanceof Error) {
      meta.err = {
        name: err.name,
        message: err.message,
        stack: err.stack,
      }
    } else if (typeof err === 'string') {
      meta.err = { message: err }
    } else {
      meta.err = { message: String(err) }
    }
    emit('error', message, meta)
  },
}
