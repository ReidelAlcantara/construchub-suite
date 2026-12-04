# Control de Obra Cuba 🏗️

**App offline-first de control de obra y certificaciones PRECONS III para el inversionista (Cuba).**

El inversionista registra sus obras, importa el presupuesto de contrato y los
suplementos que presenta el constructor (Excel PRECONS III), y va importando
certificaciones. La app descuenta automáticamente los saldos y alerta cuando el
constructor excede los volúmenes contratados: *“en esta certificación se pasan
N actividades, que representan X CUP”*.

## Características

- 📥 **Importadores inteligentes** de Excel PRECONS III: detectan columnas por
  fuzzy matching (sin posiciones fijas), múltiples listados por archivo,
  renglones certificables vs suministros anidados, y validan contra los totales
  del propio archivo (±2%).
- 🧮 **Descuento automático** de certificaciones con cantidades acumuladas
  (semántica PRECONS) y techo por código RC (contrato + suplementos sumados).
- ⚠️ **Detección de excesos** por actividad y en valor (CUP), con snapshot
  congelado por certificación y listado de actividades no presupuestadas.
- 📴 **Offline-first**: todo funciona sin internet (IndexedDB/Dexie); la cola
  de sincronización empuja/tira de Neon cuando hay red.
- 🏢 **Multi-obra**: separación completa por obra, filtro por constructor,
  búsqueda, KPIs por obra y globales.
- ✨ **UI glass ultramoderna** (React 19 + Tailwind, design system propio),
  splash de bienvenida, wizard de importación en 3 pasos.
- 📱 **PWA instalable** en Windows (Edge/Chrome), Android e iOS.

## Stack

React 19 · TypeScript · Vite 6 · Tailwind CSS 3 · Dexie 4 (IndexedDB) ·
SheetJS · Vercel (serverless) · Neon Postgres · Vitest · GitHub Actions.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 24 tests (incluye los Excel PRECONS III reales)
npm run typecheck
npm run build
```

## Documentación

- [`AGENTS.md`](AGENTS.md) — directrices del repo y reglas de dominio.
- [`docs/BIBLIA-DE-DESARROLLO.md`](docs/BIBLIA-DE-DESARROLLO.md) — registro del proceso.
- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) — decisiones técnicas.
- [`docs/IMPORTADORES.md`](docs/IMPORTADORES.md) — formato PRECONS III y matching.
- [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md) — Vercel + Neon + CI/CD.

## Autoría

- **Autor**: Reidel Alcantara Castellano
- **Coautor**: ZCode (agente IA)

> Uso privado del inversionista. Código confidencial.
