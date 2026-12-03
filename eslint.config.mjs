// ESLint 9 (flat config) con las reglas base de Next.js
// eslint-config-next exporta directamente un array de flat configs
import next from "eslint-config-next";

export default [
  {
    // Archivos generados y seed de datos no se lintean
    // (src/generated/** = cliente Prisma generado con `prisma generate`)
    ignores: ["node_modules/**", ".next/**", "public/data/**", "src/generated/**"],
  },
  ...next,
];
