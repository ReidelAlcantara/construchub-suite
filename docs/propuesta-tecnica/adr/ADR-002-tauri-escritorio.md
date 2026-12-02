# ADR-002: Tauri 2 para la aplicación de escritorio Windows

**Estado:** Propuesto (Sección 1) · **Fecha:** 2026-12-02 · **Decisor:** GLM 5.3, aprobación pendiente del orquestador

## Contexto

El orquestador exige aplicación de escritorio para Windows con Tauri 2.0 o superior. El usuario final (presupuestista cubano) puede tener hardware modesto y conexión lenta para descargar instaladores.

## Decisión

**Tauri 2.0+** empaquetando el frontend Next.js (salida estática), con:

- `tauri-plugin-sqlite` para la base de datos local en escritorio (equivalente a IndexedDB en web).
- Instaladores **NSIS (.exe)** y **MSI (WiX)** para máxima compatibilidad.
- **Auto-actualización** con `tauri-plugin-updater` apuntando al repo público de releases (GitHub Releases como servidor de versiones — gratis y confiable).
- Publicación de binarios + checksums SHA-256 en `ReidelAlcantara/preconsnav-releases`.

## Justificación

- Binarios ~10 MB (vs ~150 MB de Electron): descarga rápida en redes lentas, instalación liviana en disco y RAM.
- WebView2 viene preinstalado en Windows 10/11 (la inmensa mayoría de los equipos actuales).
- Auto-updater oficial: actualizaciones incrementales de la app sin reinstalar.
- Requisito explícito del orquestador (Tauri 2.0+), y mi experiencia lo respalda como la mejor opción para este caso.

## Consecuencias

- Requiere Rust en el toolchain de CI (GitHub Actions lo instala sin costo dentro de los minutos gratuitos).
- La app debe funcionar con los datos pre-empaquetados cuando no hay red (offline-first lo cubre).

## Alternativas descartadas

- **Electron:** 15× más pesado, mayor RAM, actualizaciones más frágiles; nada que ofrezca y Tauri no para este caso.
- **.NET (WPF/WinUI) nativo:** excelente para Windows, pero rompería el requisito de un solo repo/código multiplataforma.
