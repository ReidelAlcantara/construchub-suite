// ===================================================================
// CONFIGURACIÓN DE CAPACITOR
// ===================================================================
// Permite empaquetar la aplicación web como APK nativo para Android.
// El paquete es com.ada.construchub según requerimiento del dueño.
//
// Para generar el APK:
// 1. Instalar dependencias de Capacitor:
//    bun add -D @capacitor/cli
//    bun add @capacitor/core @capacitor/android @capacitor/splash-screen @capacitor/status-bar
// 2. Compilar la app: bun run build
// 3. Sincronizar: bunx cap sync
// 4. Abrir Android Studio: bunx cap open android
// 5. Generar APK desde Android Studio (Build > Build APK)
//
// Nota: El tipo CapacitorConfig se define inline para NO requerir
// @capacitor/cli en el build web (se instala solo cuando se va a
// empaquetar el APK).
// ===================================================================

// Tipo mínimo necesario para validar la configuración.
// Equivalente al CapacitorConfig oficial sin la dependencia.
interface CapacitorConfig {
  appId: string
  appName: string
  webDir: string
  bundledWebRuntime?: boolean
  server?: {
    androidScheme?: string
    cleartext?: boolean
  }
  android?: {
    buildOptions?: {
      keystorePath?: string
      keystoreAlias?: string
    }
    backgroundColor?: string
  }
  plugins?: Record<string, unknown>
}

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
