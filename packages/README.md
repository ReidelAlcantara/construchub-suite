# packages/

Paquetes compartidos de la suite, extraídos en la fase F-C del plan. Cada uno es un
workspace de pnpm con su propio `package.json` y pruebas; todas las apps los consumen
sin cambiar su comportamiento visible (F-C.5).

| Paquete | Contenido | Fase |
|---|---|---|
| `precons-datos/` | Tipos y acceso de lectura al PRECONS III (2→3→4→5-7 dígitos, `versionBase`, tombstones) | F-C.1 |
| `sync/` | Motor de sincronización con dos modos: diff-pull (catálogos) y cola LWW (transaccionales) | F-C.2 |
| `ui/` | Tokens de diseño glass/neón (claro/oscuro) y componentes base | F-C.3 |
| `auth/` | Envoltorio de Better Auth (cliente servidor + tipos) | F-C.4 |
| `config/` | ESLint 9 + Prettier + TypeScript estricto + Tailwind 4 compartidos | F-B.7 |

Las carpetas se crean en su fase; este README es el único archivo de los cinco
paquetes del plan hasta entonces. Excepción temporal: `prueba/` existe desde F-A.2
como paquete de verificación del andamiaje (turbo run verde con caché) y se retira
en F-A.3.
