# ConstrucHub

> Plataforma de gestión integral para el sector de la construcción turística en Cuba.

Aplicación web progresiva (PWA) construida con **Next.js 16** + **TypeScript** + **PostgreSQL (Neon)**, lista para empaquetarse como APK nativo con **Capacitor**.

## ✨ Características principales

- **Clean Architecture + MVVM**: separación estricta de capas (dominio, datos, presentación, infraestructura).
- **Aislamiento de datos por ejercicios contables** (años): cada registro se asocia a un ejercicio y las consultas siempre filtran por él.
- **Tres roles de usuario**: Dueño (acceso total), Administrador (gestión operativa), Usuario (solo sus datos).
- **Autenticación con PIN**: PIN hasheado con bcrypt, sesión JWT en cookie HTTP-only.
- **PWA instalable**: manifest, service worker, íconos.
- **Preparada para APK**: configuración de Capacitor lista (`com.ada.construchub`).
- **Comentarios en español**: todo el código está documentado en español.

## 🏗️ Arquitectura

```
src/
├── app/                    # Next.js App Router (puntos de entrada HTTP)
│   ├── api/                # API Routes (controllers)
│   │   ├── auth/           #   - login, logout, session, lista usuarios
│   │   ├── usuarios/       #   - CRUD usuarios (admin)
│   │   └── ejercicios/     #   - CRUD ejercicios contables
│   ├── layout.tsx          # Layout raíz con providers
│   └── page.tsx            # Página principal (landing o dashboard)
│
├── domain/                 # CAPA DE DOMINIO (sin dependencias externas)
│   ├── types.ts            #   - Entidades y tipos compartidos
│   ├── repositories/       #   - Interfaces de repositorios (contratos)
│   └── usecases.ts         #   - Casos de uso (lógica de negocio)
│
├── data/                   # CAPA DE DATOS (implementaciones con Prisma)
│   └── repositories/       #   - Implementaciones concretas
│
├── infrastructure/         # CAPA DE INFRAESTRUCTURA (cross-cutting)
│   ├── auth/               #   - Hashing bcrypt, JWT, gestión de sesión
│   ├── container.ts        #   - Composición de dependencias (DI)
│   └── config/             #   - Configuraciones
│
└── presentation/           # CAPA DE PRESENTACIÓN (MVVM)
    ├── viewmodels/         #   - ViewModels (Zustand + TanStack Query)
    ├── views/              #   - Vistas (components por feature)
    └── components/         #   - Componentes UI reutilizables
        ├── landing/        #     - Hero, módulos, diferenciales, footer
        ├── auth/           #     - Diálogo de login
        ├── dashboard/      #     - Shell y home del dashboard
        └── admin/          #     - Panel administrativo de usuarios
```

## 🛠️ Stack tecnológico

| Capa | Tecnología |
|------|------------|
| Framework | Next.js 16 (App Router) |
| Lenguaje | TypeScript 5 |
| Estilos | Tailwind CSS 4 + shadcn/ui |
| Base de datos | PostgreSQL (Neon) + Prisma ORM |
| Auth | bcryptjs + jsonwebtoken |
| Estado cliente | Zustand |
| Estado servidor | TanStack Query |
| Animaciones | Framer Motion |
| PWA / APK | Web Manifest + Service Worker + Capacitor |

## 🚀 Puesta en marcha

### Requisitos previos

- Node.js 20+ o Bun
- Una base de datos PostgreSQL (Neon, Supabase o local)

### Instalación

```bash
# 1. Instalar dependencias
bun install

# 2. Configurar variables de entorno
cp .env.example .env.local
# Editar .env.local con tu URL de Neon y JWT_SECRET

# 3. Generar el cliente de Prisma
bun run db:generate

# 4. Crear las tablas en la base de datos
bun run db:push

# 5. Ejecutar el seed (crea al Dueño y el ejercicio 2026)
bun run db:seed

# 6. Iniciar el servidor de desarrollo
bun run dev
```

### Credenciales iniciales

| Usuario | PIN | Rol |
|---------|-----|-----|
| Reidel Alcantara | 8504 | Dueño |

## 📦 Despliegue en Vercel

1. Conectar el repositorio GitHub en Vercel.
2. Configurar las variables de entorno en el dashboard de Vercel:
   - `DATABASE_URL`: URL de Neon PostgreSQL
   - `JWT_SECRET`: secreto aleatorio fuerte (mínimo 32 caracteres)
3. El build command (`next build`) está configurado en `package.json`.
4. El comando `bun run db:seed` debe ejecutarse una vez tras el primer deploy.

## 📱 Generación del APK

La app está preparada para empaquetarse como APK nativo con Capacitor:

```bash
# 1. Instalar dependencias de Capacitor (cuando se vaya a generar APK)
bun add -D @capacitor/cli
bun add @capacitor/core @capacitor/android @capacitor/splash-screen @capacitor/status-bar

# 2. Compilar la versión estática
bun run build

# 3. Añadir plataforma Android
bunx cap add android

# 4. Sincronizar assets
bunx cap sync

# 5. Abrir en Android Studio y generar APK
bunx cap open android
```

El `appId` es `com.ada.construchub` (definido en `capacitor.config.ts`).

## 🔒 Seguridad

- Los PINs **nunca** se almacenan en claro: se hashean con bcrypt (salt 10 rondas).
- Las sesiones usan **JWT en cookies HTTP-only** (no accesibles desde JavaScript).
- **CSRF protection**: cookies con `sameSite=lax`.
- **Aislamiento de datos**: cada consulta filtra por `usuarioId` y `ejercicioId`.
- **Validación de entrada**: todas las API routes validan con Zod-equivalentes nativos.
- **.env** está en `.gitignore` — las credenciales nunca se commitean.

## 📋 Roadmap

- [x] Landing page moderna
- [x] Autenticación con PIN
- [x] Panel administrativo de usuarios
- [x] Selector de ejercicio contable
- [x] Aislamiento de datos por año
- [ ] Módulo de Obras (en progreso)
- [ ] Módulo de Movimientos financieros
- [ ] Módulo de Reportes e indicadores
- [ ] Módulo de Documentos (Vercel Blob)
- [ ] Empaquetado APK final

## 📝 Licencia

Propietaria — © Reidel Alcantara. Todos los derechos reservados.
