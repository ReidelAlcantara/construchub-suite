/**
 * @suite/modulo-preconsnav — F-D.3.
 *
 * El navegador del PRECONS III como módulo montable: componentes de
 * cliente y librería (rutas internas prefijadas por
 * NEXT_PUBLIC_PRECONS_BASE vía rutaInterna). La app que lo hospeda
 * aporta páginas, API de sincronización (/api/meta + /api/sync) y los
 * datos estáticos de public/data — apps/preconsnav en la raíz (URLs
 * históricas intactas) o apps/plataforma bajo /precons.
 *
 * Los componentes son 'use client' y usan next/link — peer dependency
 * de quien monta.
 */
export * from "./lib/actualizacion"
export * from "./lib/busqueda"
export * from "./lib/changelog"
export * from "./lib/db"
export * from "./lib/markdown"
export * from "./lib/preliminares"
export * from "./lib/sync"
export * from "./lib/tipos"
export * from "./lib/version"
export { Ajustes } from "./components/ajustes"
export { VigiaActualizacion } from "./components/dialogo-actualizacion"
export { default as BarraSuperior } from "./components/barra-superior"
export { Bienvenida } from "./components/bienvenida"
export { Buscador } from "./components/buscador"
export { FichaPorQuery } from "./components/ficha-por-query"
export { FichaRenglon } from "./components/ficha-renglon"
export { HojaPreliminares } from "./components/preliminares"
export { Navegador } from "./components/navegador"
export { Novedades } from "./components/novedades"
export { PortadaCarga } from "./components/portada-carga"
export { ProveedorBase } from "./components/proveedor-base"
export { default as PuenteTelegram } from "./components/puente-telegram"
export { default as RegistroSW } from "./components/registro-sw"
export { default as Sincronizador } from "./components/sincronizador"
export { TablaRenglones } from "./components/navegador"
export { useBase } from "./components/proveedor-base"
