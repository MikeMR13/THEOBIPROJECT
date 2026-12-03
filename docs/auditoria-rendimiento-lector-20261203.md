# Auditoría de rendimiento · Lector (`/leer/…`)
Fecha: 3 dic 2026 · Rama: `test/integracion-fases1-5-preferencias-20261020` (6792b63)
Alcance: `src/reader.js`, `blocks.js`, `public-collaboration-credits.js`, `sw.js`, base de datos (planes, `pg_stat_statements`, registros).
Complementa `AUDITORIA-RENDIMIENTO.md` (17 oct), que cubría sobre todo el inicio y el arranque.

## Resumen
El lector en el navegador ya está bien optimizado (copia guardada de la ficha, texto pedido en paralelo, prelectura del siguiente capítulo, caché por capítulo).
**El cuello de botella está en la base de datos.** La consulta que trae la lista de capítulos tarda **2.1 s de media**. Revisa los 1,779 capítulos del sitio y evalúa la seguridad (RLS) uno por uno, y además corre en **cada** apertura del lector.
Para visitantes sin cuenta, el límite es de **3 s**. El máximo registrado fue 2,999 ms, y hubo **108 consultas canceladas por tiempo** en las últimas 24 h. El registro no dice cuáles fueron, así que la relación con esta consulta es probable pero no está confirmada.
Cuando falla, el lector muestra «Serie no encontrada». Además, cada capítulo nuevo en **cualquier** obra hace más lenta esta consulta en todas.

## Hallazgos (medidos)

| # | Problema | Medición | Impacto | Estado |
|---|---|---|---|---|
| 1 | Lista de capítulos: la RLS (`chapter_readable` + `in_team`) se evalúa por fila sobre **todo** `chapters` (seq scan), porque el filtro va por `series.slug` | 2,131 ms media · 2,654 llamadas · máx 2,999 ms (límite anon 3 s) | **Crítico** | RPC `reader_chapters` → **9.7 ms**, mismo resultado (1,724 = 1,724 filas como anon, 0 diferencias) |
| 2 | Con la ficha guardada, `attachPublicCredits` (RPC de créditos) se esperaba **antes** de pedir el texto: un viaje de red extra en serie en cada apertura | 26,483 llamadas a `series_public_credits` | Alto | Ya no bloquea: los créditos se pintan al llegar |
| 3 | Capítulos largos: el navegador maqueta el capítulo entero al abrir y en cada paso del control de tamaño | 2,927 bloques, CPU x4: 388 ms al abrir y 311 ms por paso del control | Alto en móvil (capítulos >400 bloques) | `content-visibility:auto` solo en capítulos largos: **36 ms** y **30 ms** |
| 4 | Progreso: se manda al servidor tras cada pausa de 1.2 s al desplazarse | 3,477 escrituras para 48 filas | Medio (peticiones y batería) | Solo si cambió el párrafo y máx. cada 10 s; al salir siempre |
| 5 | «Descargar volumen» pide los capítulos uno por uno, en serie | 30 capítulos = 30 viajes seguidos | Medio | En tandas de 15 |
| 6 | `reading_progress` tiene dos índices únicos idénticos: cada guardado escribe dos veces | Asesor de Supabase | Bajo | `drop index` en la migración |
| 7 | `schedule` se filtra por `series_id` y solo tiene índice por `at` | Asesor de Supabase | Bajo (hoy) | Índice `(series_id, at)` en la migración |

Capítulo promedio (224 bloques, 58 KB de HTML), CPU x4: generar el HTML tarda 7 ms y maquetar 32 ms. No necesita cambios.

## Estado (3 dic 2026, 12:50)
- **Supabase (producción): aplicado.** `reader_chapters` v2 (devuelve también `status` y `publish_at`, que usa `main`), índice duplicado fuera, índice `schedule(series_id, at)`. Verificado: mismos capítulos que la RLS como visitante (1,724) y como miembro de equipo (1,778).
- **`main` (lo que está en producción):** rama `perf/lector-rendimiento-20261203`, pendiente de PR y merge. En `main` los créditos ya no bloqueaban, así que lleva los hallazgos 1, 3, 4 y 5. Pasan 19 pruebas del lector, más `check`, `optimize-check`, `verify`, `phase3-check` y el build. Se ajustaron 3 pruebas que leen el código: `phase6-regression`, `reader-phase2-speed` y `pwa-offline`. `performance-phase5-budget` ya fallaba en `main` antes de este cambio.
- **Rama de validación:** commits 827456d y 53bffca.
- Hasta que se haga el merge a `main`, producción sigue usando la consulta lenta. La función nueva ya está lista y no cambia nada por sí sola.

## Qué se entrega
- `20261203_lector_rendimiento.sql`: función `reader_chapters(p_slug)` (SECURITY DEFINER). Es copia exacta de `private.chapter_readable`, pero calcula `in_team` y el acceso una vez por obra y `volume_open` una vez por volumen. Incluye además el índice duplicado y el índice de `schedule`.
- `lector-rendimiento.patch` (`src/reader.js`, `src/reader-a11y.css`): hallazgos 1–5. Si la RPC aún no existe, el lector usa la consulta anterior, así que el orden del despliegue no rompe nada.
- `bench-lector.mjs`: medición reproducible en Chrome sin interfaz.

Verificado: `npm run check`, `optimize-check`, `verify` (fases visuales 1–4), `phase3-check`, `integration-check` con build: todo OK.
**No probado en navegador contra Supabase real.** Después de desplegar, conviene abrir un capítulo con y sin cuenta, y revisar que los créditos de colaboración aparezcan.

## Cómo aplicarlo (sin costo)
1. SQL Editor de Supabase → pegar `20261203_lector_rendimiento.sql` → Run.
2. `git apply lector-rendimiento.patch` en la rama de validación → push. Vercel compila igual que siempre.
3. Comprobar en `pg_stat_statements` que la consulta de capítulos ya no aparece arriba y que `reader_chapters` está en ~10 ms.

## Pendiente (no incluido)
- **El mismo problema de RLS en otras pantallas:** las consultas de capítulos con `status = 'published'` (catálogo y lanzamientos) tardan ~2.2 s de media (450 + 254 + 142 llamadas). La solución es la misma: una RPC por pantalla o filtrar por `series_id`.
- `cleanInline` crea un `<template>` por párrafo con formato: 130 ms en el capítulo más grande con CPU x4. Se podría sanear una sola vez al guardar en el Estudio.
- Políticas con `auth.uid()` sin `(select …)` y políticas duplicadas en `reading_progress`, `read_chapters`, `annotations`, `reader_prefs` y `comments` (asesor de Supabase). Hoy el impacto es bajo porque las tablas son pequeñas.
- Agrupar por cuadro (`requestAnimationFrame`) el control de tamaño en capítulos normales (33 ms por paso en móvil).
