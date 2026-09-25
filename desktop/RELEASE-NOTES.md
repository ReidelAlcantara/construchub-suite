# ConstrucHub Desktop v1.0.1

Actualización de la app de escritorio con todo lo incorporado a la plataforma desde v1.0.0.

## Novedades

- **Modalidad de conteo de días del cronograma**: los plazos se cuentan ahora con **sábados hábiles por defecto** (solo domingos y feriados descansan) — la práctica del sector construcción. Selector en la cabecera de las secciones del cronograma (objeto y obra) con tres modalidades: Sábados hábiles, Lunes a viernes y Días calendario. La preferencia se recuerda en el equipo.
- **Informe del objeto con cronograma completo**: la sección "Cronograma de ejecución" del informe (v1.20.0/v1.21.0 de la web) llega al desktop: estado, fechas, avance del plazo y alertas — contados con la modalidad elegida, y la exportación a PDF muestra la regla aplicada.
- **Cronograma consolidado de la obra**: la sección de solo lectura en el detalle de la obra (inicio más antiguo, plazo más lejano, terminada cuando todos los objetos lo están) con selector de modalidad.
- **Capa 1 · UI Nivel Dios — primitivos de marca**: botones con gradiente violeta y glow de elevación (nueva variante "neon" en acciones hero como el acceso con PIN), campos con focus ring de marca y halo suave, y tarjetas con acabado glassmorphism. Contraste AA conservado.
- Tokens de los Sprints 1-4 del sistema de diseño (elevación, tipografía, motion, números tabulares) sincronizados al cliente de escritorio.

## Notas de instalación

- **Instalador recomendado: NSIS (.exe)** — soporta la auto-actualización interna.
- El instalador MSI se ofrece como alternativa.
- **Si tienes la v1.0.0 instalada**: esta versión está firmada con un par de claves nuevo (el anterior se rotó por seguridad). La auto-actualización desde v1.0.0 requiere **una reinstalación manual única** — descarga e instala este .exe encima; a partir de aquí, las futuras versiones volverán a actualizarse solas.
