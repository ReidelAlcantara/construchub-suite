# PreconsNav 🏗️

> **Navegador moderno del PRECONS III para presupuestistas de la construcción en Cuba.** Organiza la información actualizada del Sistema de Precios de Construcción y Montaje (PRECONS III, Resolución 173/2025 — MICONS) en una jerarquía clara — Sobre Grupo → Grupo → Sub Grupo → Código/Descripción — para que el presupuestista no tenga que manejar los códigos manualmente.

**Estado del proyecto:** Sección 1 — Investigación y Propuesta Técnica (en curso). Ver la [biblia del desarrollo](docs/Estado%20de%20Desarrollo.md) para el registro completo.

## ¿Por qué PreconsNav?

El PRECONS III es obligatorio desde 2025 para todas las personas jurídicas y naturales vinculadas a procesos constructivos con entidades estatales en Cuba. Los presupuestistas hoy navegan las tablas oficiales (PDF por sobregrupo, hojas de cálculo o el viejo PRECODI descontinuado) de forma manual, sin búsqueda moderna, sin funcionamiento sin conexión y sin una experiencia móvil decente. PreconsNav trae esa experiencia al siglo XXI:

- 🔍 **Búsqueda instantánea** por código, descripción o palabras clave, con filtros por jerarquía.
- 📂 **Navegación jerárquica** fiel al concepto PRECODI: Sobre Grupo → Grupo → Sub Grupo → Renglón (código, descripción, u/m, C. Directo, C.M, C.H, C.E).
- 📴 **Offline-first**: la base de datos PRECONS III vive en el dispositivo (IndexedDB/SQLite); la app funciona sin red desde el primer arranque.
- 🔄 **Sincronización inteligente**: cuando hay red, descarga actualizaciones de la base (diffs versionados) sin interrumpir al usuario.
- 📱 **Multiplataforma con un solo código**: Web PWA instalable + Mini App de Telegram + Escritorio Windows (Tauri 2).

## Plataformas

| Plataforma | Tecnología | Estado |
|---|---|---|
| Web (PWA desde el inicio) | Next.js 16 (App Router) + PWA | Planificada (Fase 1) |
| Mini App de Telegram | Telegram Mini Apps SDK sobre el mismo frontend | Planificada |
| Escritorio Windows | Tauri 2.0+ ( WebView2) | Planificada |

## Stack tecnológico (propuesta — detalle en `docs/propuesta-tecnica/`)

- **Framework:** Next.js 16 (App Router, TypeScript estricto)
- **UI:** Tailwind CSS 4 + shadcn/ui (componentes accesibles y ligeros)
- **Datos locales:** IndexedDB vía Dexie.js (web/PWA/Telegram) con capa adaptadora SQLite (Tauri) — patrón Repository para un solo código de dominio
- **Datos remotos:** Neon (PostgreSQL plan gratuito) vía Next.js API/Server Actions
- **ORM:** Prisma (Neon) con seeds versionados del PRECONS III
- **Sincronización:** cola de descargas con detección de red (online/offline events) + versionado de paquetes de datos
- **Hosting:** Vercel (plan Hobby)
- **Escritorio:** Tauri 2.0+ empaquetando el mismo frontend Next.js (salida estática para Tauri + servidor ligero cuando corresponda)
- **CI/CD:** GitHub Actions (lint/test/build, deploy Vercel, releases de escritorio)

## Estructura del repositorio

```
preconsnav/
├── AGENTS.md                  ← Lineamientos de desarrollo del proyecto
├── README.md                  ← Este archivo
├── CHANGELOG.md               ← Registro de versiones (enlazado desde la app)
├── docs/
│   ├── Estado de Desarrollo.md   ← Biblia del proyecto: registro de cada interacción
│   ├── investigacion/            ← Análisis de PRECODI, PRECONS III, contexto
│   ├── propuesta-tecnica/        ← Propuesta técnica completa y ADRs
│   └── flujos-trabajo/           ← Documentación de los GitHub Actions
└── (código de la app: src/, src-tauri/, public/ — llega en la Fase 1 de desarrollo)
```

## Desarrollo (cuando exista código)

```bash
npm install        # instalar dependencias
npm run dev        # servidor de desarrollo (web)
npm run tauri dev  # app de escritorio (requiere Rust + Tauri CLI)
```

## Descargas

Los instaladores de escritorio (Windows) y paquetes web se publican en el repo público de releases: **[ReidelAlcantara/preconsnav-releases](https://github.com/ReidelAlcantara/preconsnav-releases)**.

## Autores

- **Reidel Alcantara Castellano** — orquestador del proyecto y dueño del producto ([@ReidelAlcantara](https://github.com/ReidelAlcantara))
- **GLM 5.3** — agente de desarrollo (z.ai) — toda la técnica y el código

## Licencia

MIT (ver `LICENSE` cuando se añada el código).

---

*Proyecto conjunto orquestado por Reidel Alcantara Castellano y desarrollado por GLM 5.3. Registro completo del proceso en [`docs/Estado de Desarrollo.md`](docs/Estado%20de%20Desarrollo.md).*
