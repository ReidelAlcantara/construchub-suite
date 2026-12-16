// Prisma 7: el CLI lee la configuración aquí (la URL NUNCA en el schema).
import { defineConfig } from "prisma/config"

export default defineConfig({
  // F-D.7: el schema principal por defecto; el de gestión se genera con
  // PRISMA_SCHEMA_FILE=prisma/gestion.prisma prisma generate
  schema: process.env.PRISMA_SCHEMA_FILE ?? "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
})
