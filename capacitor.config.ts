// ===================================================================
// CONFIGURACIÓN DE CAPACITOR
// ===================================================================
// Permite empaquetar la aplicación web como APK nativo para Android.
// El paquete es com.ada.construchub según requerimiento del dueño.
//
// Para generar el APK:
// 1. Compilar la app: bun run build
// 2. Sincronizar: bunx cap sync
// 3. Abrir Android Studio: bunx cap open android
// 4. Generar APK desde Android Studio (Build > Build APK)
// ===================================================================

import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.ada.construchub',
  appName: 'ConstrucHub',
  webDir: 'out', // Directorio de salida del build estático
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    // Para desarrollo, se puede habilitar live reload:
    // cleartext: true
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystoreAlias: undefined,
    },
    backgroundColor: '#0a0a0a',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#0a0a0a',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      androidSpinnerStyle: 'large',
      iosSpinnerStyle: 'small',
      spinnerColor: '#f59e0b',
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0a0a0a',
    },
  },
}

export default config
