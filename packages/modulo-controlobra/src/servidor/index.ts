// ===================================================================
// SUBPATH './servidor' — núcleo PURO del servidor de sync (F-D.4)
// ===================================================================
// El corazón LWW de push/pull (RepoSync + reglas de F-B.6) viaja en el
// paquete para que la app raíz (secreto de servicio, F-0.1) y el shell
// (sesión de plataforma, F-D.4) ejecuten EXACTAMENTE las mismas reglas
// contra sus propios clientes Prisma. Sin drivers: RepoSync es la
// frontera (el repositorio en memoria de las pruebas lo demuestra).
// ===================================================================
export * from './logica'
