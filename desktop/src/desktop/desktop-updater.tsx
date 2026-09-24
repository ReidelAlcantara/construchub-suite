// ===================================================================
// ACTUALIZADOR DESKTOP — Canal estable (GitHub Releases)
// ===================================================================
// Comprueba actualizaciones contra el repo público
// ConstrucHub-Desktop al iniciar y cada 6 horas. Las releases están
// firmadas criptográficamente (minisign): la clave pública vive en
// tauri.conf.json y la privada solo en los secrets de GitHub.
//
// Flujo (canal único "estable", según decisión del dueño):
//   1. Detección silenciosa al iniciar.
//   2. Descarga + instalación automática (con toast informativo).
//   3. Relanzamiento de la app.
// ===================================================================

import { useEffect } from 'react'
import { check, type Update } from '@tauri-apps/plugin-updater'
import { relaunch } from '@tauri-apps/plugin-process'
import { toast } from 'sonner'

const INTERVALO_COMPROBACION = 6 * 60 * 60 * 1000 // 6 h

export function DesktopUpdater() {
  useEffect(() => {
    let instalando = false

    const instalar = async (update: Update) => {
      if (instalando) return
      instalando = true
      try {
        toast(`Descargando ConstrucHub ${update.version}…`, {
          description: 'La aplicación se reiniciará automáticamente al terminar.',
        })
        await update.downloadAndInstall()
        await relaunch()
      } catch (err) {
        instalando = false
        console.error('[updater] Error al instalar la actualización:', err)
        toast.error('No se pudo instalar la actualización', {
          description: 'Se reintentará al reiniciar la aplicación.',
        })
      }
    }

    const comprobar = async () => {
      try {
        const update = await check()
        if (update) {
          console.info(
            `[updater] Nueva versión disponible: ${update.version} (actual: ${update.currentVersion})`,
          )
          await instalar(update)
        }
      } catch (err) {
        // Sin conexión o endpoint no disponible aún — silencioso.
        console.info('[updater] Sin actualizaciones o sin conexión:', err)
      }
    }

    void comprobar()
    const id = setInterval(() => void comprobar(), INTERVALO_COMPROBACION)
    return () => clearInterval(id)
  }, [])

  return null
}
