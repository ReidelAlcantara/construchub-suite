// ESLint 9 (flat) — extiende la config compartida de la suite (F-B.7:
// packages/config, variante Next). Las reglas desactivadas llegaron
// HEREDADAS con la importación de F-A.3: el repo original nunca corrió
// lint en CI y su base de código está llena de esos patrones; se
// conservan como deuda documentada en vez de reescribir producción de
// golpe (F-B.8, el arnés de pruebas, es la vía para irlas pagando).
// A la lista original se suma set-state-in-effect: las reglas del
// compilador de react-hooks v6 (vienen con el core-web-vitals de
// eslint-config-next 16) marcan 7 usos legados de "cargar estado al
// montar", 2 de ellos en componentes vendidos de shadcn/ui (carousel,
// use-mobile).
import { nextConfig } from "@suite/config/eslint/next";

export default nextConfig({
  // Los mismos ignores que traía el config heredado.
  ignores: [
    "node_modules/**",
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "examples/**",
    "skills",
    "desktop/**",
  ],
  rules: {
    // TypeScript rules
    "@typescript-eslint/no-explicit-any": "off",
    "@typescript-eslint/no-unused-vars": "off",
    "@typescript-eslint/no-non-null-assertion": "off",
    "@typescript-eslint/ban-ts-comment": "off",
    "@typescript-eslint/prefer-as-const": "off",
    "@typescript-eslint/no-unused-disable-directive": "off",

    // React rules
    "react-hooks/exhaustive-deps": "off",
    "react-hooks/purity": "off",
    "react-hooks/set-state-in-effect": "off",
    "react/no-unescaped-entities": "off",
    "react/display-name": "off",
    "react/prop-types": "off",
    "react-compiler/react-compiler": "off",

    // Next.js rules
    "@next/next/no-img-element": "off",
    "@next/next/no-html-link-for-pages": "off",

    // General JavaScript rules
    "prefer-const": "off",
    "no-unused-vars": "off",
    "no-console": "off",
    "no-debugger": "off",
    "no-empty": "off",
    "no-irregular-whitespace": "off",
    "no-case-declarations": "off",
    "no-fallthrough": "off",
    "no-mixed-spaces-and-tabs": "off",
    "no-redeclare": "off",
    "no-undef": "off",
    "no-unreachable": "off",
    "no-useless-escape": "off",
  },
});
