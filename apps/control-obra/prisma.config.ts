// Configuración del CLI de Prisma 7 (generate / db push / migrate / studio).
// La URL de conexión vive en la variable de entorno DATABASE_URL (.env local,
// ignorado por git; en Vercel va en los secretos del entorno).
//
// NOTA: se lee con process.env (y no con el helper env() de @prisma/config)
// a propósito: env() falla al cargar si la variable no existe, y entornos que
// NO tocan la base (CI generando el cliente con `prisma generate`) no tienen
// por qué tener DATABASE_URL. La URL vacía solo molestaría en comandos que
// conectan de verdad (db push / migrate / studio), que siempre corren con
// .env o con los secretos de Vercel. (Mismo criterio que ConstrucHub/PreconsNav.)
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? "",
  },
});
