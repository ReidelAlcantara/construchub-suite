// ===================================================================
// @suite/modulo-construchub — SUPERFICIE PÚBLICA RAÍZ (F-D.5(b))
// ===================================================================
// El módulo de gestión de ConstrucHub como paquete montable: la capa
// de presentación completa (componentes, viewmodels, proveedores),
// las primitivas UI, el dominio puro y las librerías de cliente.
// apps/construchub (raíz, URLs históricas) lo consume hoy por los
// subpaths de capa ('./presentation/*', './components/*'…); el shell
// (F-D.5(c)) montará sus capas finas bajo /gestion sobre esta misma
// superficie. Las rutas API, el esquema Prisma y la infraestructura
// de servidor viven en la app que hospeda cada despliegue.
// ===================================================================

// Navegación y base de montaje
export { rutaInterna, BASE_RUTAS } from './rutas'

// Flujos FD de la fase F-E: banderas de funcionalidad por flujo
export * from './flags'

// Proveedores globales del módulo (los monta el layout del huésped)
export { QueryProvider, MotionProvider } from './presentation/providers'
