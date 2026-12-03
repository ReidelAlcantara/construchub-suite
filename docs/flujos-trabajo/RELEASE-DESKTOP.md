# Release Escritorio (`.github/workflows/release-desktop.yml`)

Construye la app de escritorio **PreconsNav para Windows** (Tauri 2) y la publica en el
repo público de releases: [ReidelAlcantara/preconsnav-releases](https://github.com/ReidelAlcantara/preconsnav-releases).

## Qué produce

| Artefacto | Descripción |
|---|---|
| `PreconsNav_X.Y.Z_x64-setup.exe` | Instalador **NSIS** (recomendado; instalación por usuario, sin permisos de administrador) |
| `PreconsNav_X.Y.Z_x64-setup.exe.sig` | Firma minisign del instalador (para el auto-updater) |
| `PreconsNav_X.Y.Z_x64_en-US.msi` | Instalador **WiX MSI** (alternativo para despliegues corporativos) |
| `SHA256SUMS.txt` | Checksums SHA-256 de los instaladores |
| `actualizaciones/latest.json` | Manifiesto del auto-updater (en la rama main del repo de releases) |

## Disparo

- **Manual** (pestaña Actions → "Release Escritorio" → Run workflow).
- **Automático** al empujar un tag `v*` al repo principal.

La etiqueta de la release se toma de la `version` de `package.json` (fuente única de
verdad, sincronizada con `src-tauri/tauri.conf.json` y `public/manifest.webmanifest`).

## Cómo funciona por dentro

1. `windows-latest` instala Node 22 + Rust estable (con caché de crates).
2. `npm ci` (el postinstall corre `prisma generate`; no toca ninguna base de datos).
3. `npx tauri build` ejecuta a su vez `npm run build:desktop` →
   `herramientas/ingesta/build-desktop.mjs` → `next build` con `NEXT_OUTPUT=export`
   (esconde `src/app/api` como `_api` durante el build: las API routes son del
   despliegue web). El resultado estático (`out/`) se empaqueta en el binario junto a
   los datos PRECONS.
4. La firma del updater se genera con el secret `TAURI_SIGNING_PRIVATE_KEY` (la clave
   pública vive en `src-tauri/tauri.conf.json → plugins.updater.pubkey`).
5. Checksums SHA-256 + `gh release create/upload` en el repo de releases con el PAT
   del secret `REPO_RELEASES_TOKEN` (idempotente: re-ejecutar sube encima con
   `--clobber`).
6. `actualizaciones/latest.json` se publica/actualiza en la rama main del repo de
   releases (API de contenidos). El auto-updater de la app lo lee desde
   `raw.githubusercontent.com` (endpoint configurado en `tauri.conf.json`).

## Secretos requeridos (repo principal, GitHub Secrets)

| Secret | Uso |
|---|---|
| `TAURI_SIGNING_PRIVATE_KEY` | Firma minisign del artefacto del updater (la clave se generó **sin contraseña**) |
| `REPO_RELEASES_TOKEN` | PAT con `contents: read/write` sobre `ReidelAlcantara/preconsnav-releases` |

> **Nota del orquestador:** conviene crear un PAT dedicado (solo acceso al repo de
> releases) en lugar de usar un token personal de sección; los tokens de sección se
> rotan en cada cierre y el secret quedaría muerto. La clave privada del updater debe
> guardarse fuera del repo; perderla rompería la cadena de actualizaciones.

## El auto-updater dentro de la app

`src-tauri/src/main.rs` comprueba silenciosamente al arrancar (offline = sin aviso).
Si hay versión nueva, pregunta con un diálogo nativo ("Instalar ahora / Más tarde") y,
al aceptar, descarga el instalador firmado, lo verifica y reinicia. Las actualizaciones
de DATOS no dependen de esto: el escritorio también sincroniza la base PRECONS por
diffs contra la web de producción (ADR-005).
