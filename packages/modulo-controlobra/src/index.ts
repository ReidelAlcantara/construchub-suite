// ===================================================================
// @suite/modulo-controlobra — SUPERFICIE PÚBLICA (F-D.4)
// ===================================================================
// El módulo del inversionista como paquete montable: las 9 vistas, el
// andamiaje de arranque y las librerías de dominio que apps/
// control-obra (raíz, URLs históricas) y apps/plataforma (/obra, bajo
// sesión de plataforma) consumen. La API de sincronización, el esquema
// Prisma y los assets PWA viven en la app que hospeda cada despliegue.
// El núcleo PURO del servidor (logica LWW) se exporta por el subpath
// './servidor' para que ambos despliegues sirvan el MISMO contrato.
// ===================================================================

// Vistas (las mismas nueve de F-D.2, contratos intactos)
export { default as Splash } from './views/Splash'
export { default as Obras } from './views/Obras'
export { default as ObraNueva } from './views/ObraNueva'
export { default as ObraDetalle } from './views/ObraDetalle'
export { default as Importar } from './views/Importar'
export { default as Configuracion } from './views/Configuracion'
export { default as ReporteImprimible } from './views/ReporteImprimible'
export { default as TopBar } from './views/TopBar'
export { default as NovedadesDialog, useNovedades } from './views/NovedadesDialog'

// Andamiaje de arranque (lo monta el layout del huésped)
export { NovedadesGlobal } from './andamiaje/NovedadesGlobal'
export { VigiaAutoSync } from './andamiaje/VigiaAutoSync'
export { default as RegistroSW } from './andamiaje/RegistroSW'

// Navegación y base de montaje
export { useNavegacion } from './navegacion'
export { rutaInterna, BASE_RUTAS } from './rutas'

// Flujos FD de la fase F-E: banderas de funcionalidad por flujo
export * from './flags'

// Librerías de dominio (las pruebas de la app y las vistas las usan)
export * from './changelog'
export * from './domain/catalogo'
export * from './domain/motor'
export * from './domain/comparativa-mo'
export * from './domain/desglose-cert'
export * from './domain/precios-oficiales'
export * from './domain/exportar'
export * from './importador/parser'
export * from './importador/orquestador'
export * from './format'

// Tipos del dominio (Dexie ↔ servidor ↔ vistas)
export type * from './shared/types'
