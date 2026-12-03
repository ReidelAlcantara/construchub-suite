// Configuración del CLI de Prisma 7 (migraciones / db push / studio).
// La URL de conexión vive en la variable de entorno DATABASE_URL (.env local,
// ignorado por git; en Vercel/CI va en los secretos del entorno).
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DATABASE_URL"),
  },
});
