# ConstrucHub Desktop

> App de escritorio oficial de [ConstrucHub](https://github.com/ReidelAlcantara/ConstrucHub) — gestión integral para la construcción turística.
> Construida con **Tauri 2** + React 19, con **persistencia 100% local** (SQLite) y **sincronización bidireccional** con la base de datos en producción.

![Plataforma](https://img.shields.io/badge/plataforma-Windows-blueviolet)
![Tauri](https://img.shields.io/badge/Tauri-2.x-orange)
![Licencia](https://img.shields.io/badge/licencia-privada-lightgrey)

## ✨ Qué es

El mismo ConstrucHub que conoces en la web, ahora como aplicación nativa de escritorio para Windows. Reutiliza el 100% del frontend de la web (misma UI, mismos módulos) y añade un motor Rust de sincronización que la hace funcionar **completamente sin conexión**:

- 📴 **Modo 100% local**: todas las lecturas se sirven desde un espejo SQLite local. La app abre y funciona aunque no haya internet.
- 🔄 **Sincronización bidireccional**: los cambios hechos offline se encolan en un *outbox* persistente y se empujan al servidor (FIFO, con reintentos); los cambios del resto del equipo se descargan periódicamente.
- 🛡️ **Auditoría de sincronización**: cada login, push, pull y conflicto queda registrado en `audit_log`.
- ⬆️ **Auto-actualización interna**: la app comprueba este repo (releases firmados criptográficamente) al iniciar y cada 6 horas, y se actualiza sola.
- 🔐 **Misma autenticación**: login con PIN contra el backend de producción; la cookie de sesión se persiste localmente.

## 🏗️ Arquitectura

```
┌──────────────────────────────────────────────┐
│  Webview (React 19 + Vite)                   │
│  El MISMO SPA de la web (presentation/…)     │
│  fetch('/api/…') → interceptor → invoke()    │
└──────────────────┬───────────────────────────┘
                   │ comando api_request
┌──────────────────▼───────────────────────────┐
│  Motor Rust (proxy.rs + sync.rs + db.rs)     │
│                                              │
│  GET online  → servidor + caché SQLite       │
│  GET offline → caché local (stale)           │
│  POST/PATCH  → servidor (lógica de negocio)  │
│  POST offline→ outbox SQLite persistente     │
│                                              │
│  Bucle: ping → push (FIFO) → pull → evento   │
└──────────────────┬───────────────────────────┘
                   │ HTTPS + cookie JWT
┌──────────────────▼───────────────────────────┐
│  ConstrucHub web (Vercel + Neon Postgres)    │
└──────────────────────────────────────────────┘
```

**Decisiones de diseño clave:**

| Decisión | Razón |
|---|---|
| El servidor sigue siendo la fuente de verdad para escrituras | La lógica de negocio (recálculo de totales, descuento de inventario, validaciones) vive en la API; replicarla en el desktop duplicaría bugs |
| Espejo por respuestas (no por tablas) | Las respuestas del servidor se guardan tal cual → cero divergencia de estructura entre web y desktop |
| Outbox FIFO con estados `pendiente / error` | Las rechazadas por el servidor (4xx) no se reintentan en bucle: quedan con el mensaje de error para revisión |
| 401 en push → marcar y esperar re-login | El login exitoso reencola automáticamente lo que falló por sesión expirada |
| Cambio de usuario → caché y outbox limpios | Ningún dato u operación cruza entre cuentas |

## 📦 Instalación (usuario final)

1. Descarga el instalador más reciente desde [**Releases**](https://github.com/ReidelAlcantara/ConstrucHub-Desktop/releases/latest):
   - `ConstrucHub_1.0.0_x64-setup.exe` (NSIS, recomendado — soporta auto-actualización)
   - o `ConstrucHub_1.0.0_x64_en-US.msi` (MSI)
2. Instala y abre. Inicia sesión con tu usuario y PIN habitual.
3. Listo — la app se actualizará sola cuando publiquemos versiones nuevas.

## 🛠️ Desarrollo

Requisitos: Node 22+, Rust stable, y las [dependencias de Tauri 2](https://tauri.app/start/prerequisites/) para tu SO.

```bash
npm install
npm run tauri dev     # desarrollo con hot-reload
npm run tauri build   # build local (NSIS + MSI + artefactos updater)
```

La URL del servidor se configura en `src-tauri/src/proxy.rs` (`SERVIDOR_POR_DEFECTO`) y puede cambiarse en runtime con el comando `set_server_url`.

## 🚀 Releases y auto-actualización

- Al etiquetar `v*` (o disparar el workflow manualmente), GitHub Actions compila Windows x64, **firma los artefactos del updater** con la clave minisign (secrets `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`) y publica el release con `latest.json`.
- La app comprueba `releases/latest` al iniciar y cada 6 h, descarga, instala y se relanza sola.
- ⚠️ La clave privada de firma **no está en este repo** (vive solo en los secrets de GitHub). Sin ella no se pueden publicar actualizaciones válidas.

## 📁 Estructura

```
├── src/                    # Frontend (portado del repo web)
│   ├── desktop/            #   puente fetch→Rust, updater, tokens de fuentes
│   ├── presentation/       #   vistas + viewmodels (MVVM, sin cambios de lógica)
│   ├── components/ui/      #   shadcn/ui (subconjunto usado)
│   ├── lib/                #   offline-store respaldado por SQLite, api-fetch, format
│   └── App.tsx             #   orquestador (splash → login → dashboard)
└── src-tauri/
    ├── src/proxy.rs        # api_request: caché + red + cookies + login/logout
    ├── src/sync.rs         # bucle bidireccional (push FIFO + pull + eventos)
    ├── src/db.rs           # SQLite: response_cache, outbox, audit_log, sync_state
    └── tauri.conf.json     # ventana, CSP, updater (pubkey), bundling
```
