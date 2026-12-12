-- ===================================================================
-- F-D.3 — BASELINE DE IDENTIDAD del shell (plataforma)
-- ===================================================================
-- El MISMO DDL de la migración 20261212000000_auth_plataforma de
-- apps/construchub (F-D.1): las tablas físicas plataforma_* son UNA
-- sola identidad compartida por construchub y el shell. En la base de
-- producción ya están aplicadas (el build de construchub corre
-- migrate deploy); este baseline permite a la plataforma migrar una
-- base NUEVA (E2E/local) desde cero. El resolve de producción queda
-- documentado en el README (mismas tablas, ningún duplicado).
-- ===================================================================
-- ===================================================================
-- F-D.1 — IDENTIDAD DE PLATAFORMA (Better Auth, adaptador Prisma/Neon)
-- ===================================================================
-- Tablas canónicas de Better Auth con prefijo plataforma_ para
-- convivir con las legacy Usuario/Sesion en el esquema público de la
-- base de ConstrucHub hasta la consolidación de F-D.6 (esquema auth).
--
-- Los MODELOS Prisma llevan los nombres canónicos de Better Auth
-- (user/account/session/verification/twoFactor — el adaptador 1.7.30
-- resuelve delegates por nombre) y los CAMPOS los canónicos camelCase
-- con @map a snake_case en las columnas; las tablas físicas son
-- plataforma_* para convivir con las legacy en el esquema público.
--
-- El alta de usuarios de plataforma es SOLO administrativa (alta en
-- /api/usuarios/[id] con credencialesPlataforma); la señal pública de
-- registro está deshabilitada (disableSignUp). La migración de cada
-- usuario es gradual: el PIN legacy sigue válido (pinHash espejado).

CREATE TABLE "plataforma_user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "rol" TEXT NOT NULL DEFAULT 'USUARIO',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "usuario_legado_id" TEXT,
    "pinHash" TEXT,
    "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "plataforma_user_pkey" PRIMARY KEY ("id")
);

-- Credenciales: providerId 'credential' (correo+contraseña), la
-- contraseña vive hasheada (scrypt de Better Auth) en "password".
CREATE TABLE "plataforma_account" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMP(3),
    "refresh_token_expires_at" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plataforma_account_pkey" PRIMARY KEY ("id")
);

-- Sesiones de plataforma: 7 días con refresco diario (paridad con el
-- JWT legacy de ConstrucHub, para que la migración no cambie lo que
-- el usuario percibe).
CREATE TABLE "plataforma_session" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plataforma_session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "plataforma_verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plataforma_verification_pkey" PRIMARY KEY ("id")
);

-- Secretos TOTP del plugin twoFactor (2FA opcional de F-D.1).
CREATE TABLE "plataforma_two_factor" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "backup_codes" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "failed_verification_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),

    CONSTRAINT "plataforma_two_factor_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "plataforma_user_email_key" ON "plataforma_user"("email");
CREATE UNIQUE INDEX "plataforma_user_usuario_legado_id_key" ON "plataforma_user"("usuario_legado_id");
CREATE INDEX "plataforma_user_usuario_legado_id_idx" ON "plataforma_user"("usuario_legado_id");
CREATE UNIQUE INDEX "plataforma_account_provider_id_account_id_key" ON "plataforma_account"("provider_id", "account_id");
CREATE INDEX "plataforma_account_user_id_idx" ON "plataforma_account"("user_id");
CREATE UNIQUE INDEX "plataforma_session_token_key" ON "plataforma_session"("token");
CREATE INDEX "plataforma_session_user_id_idx" ON "plataforma_session"("user_id");
CREATE INDEX "plataforma_verification_identifier_idx" ON "plataforma_verification"("identifier");
CREATE INDEX "plataforma_two_factor_user_id_idx" ON "plataforma_two_factor"("user_id");

ALTER TABLE "plataforma_account" ADD CONSTRAINT "plataforma_account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "plataforma_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "plataforma_session" ADD CONSTRAINT "plataforma_session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "plataforma_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "plataforma_two_factor" ADD CONSTRAINT "plataforma_two_factor_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "plataforma_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
