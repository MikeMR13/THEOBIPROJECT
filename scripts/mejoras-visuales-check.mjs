// Mejoras visuales (dic 2026) · opciones 2, 6, 7, 9 y 10. Pruebas sin backend ni servicios de pago.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dominantFromPixels, accentFrom, workPalette, contrast, fromHex, saveWorkColor, followsCover, DEFAULT_WORK_COLOR } from '../src/cover-color.js';
import { isPlatesSection, storageTail, volFromPath, platesPlan, mergeGallery, loadPlates } from '../src/series-gallery-plates.js';
import { volumeBarModel } from '../src/reader-volume-bar.js';
import { themeForHour, resolveReaderTheme, msToNextSlot, HOUR_THEME } from '../src/reader-hour-theme.js';
import { spineSize, spineTone, fallbackTone, shelfHTML } from '../src/library-spines.js';
import { READER_TEAM_OPTIONS } from '../src/reader-team-defaults.js';

const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const INK = [13, 12, 10];

// ---------- 2 · Color de la obra ----------
{
  const px = (rgb, n) => Array.from({ length: n }, () => [...rgb, 255]).flat();
  // portada azul con bordes blancos y negros: gana el azul, no el blanco ni el negro
  const hex = dominantFromPixels([...px([40, 90, 170], 300), ...px([255, 255, 255], 400), ...px([0, 0, 0], 300)]);
  const [r, g, b] = fromHex(hex); assert(b > r && b > g, 'El color dominante debe ser el azul de la portada: ' + hex);
  // transparentes se ignoran; portada gris devuelve el promedio
  assert.equal(dominantFromPixels(px([200, 20, 20], 0).concat([255, 0, 0, 0])), null);
  assert.match(dominantFromPixels(px([120, 120, 120], 50)), /^#7878/);
  // el acento siempre se lee con texto oscuro encima (≥ 4.5:1), incluso con portadas muy oscuras
  for (const c of ['#0a0a40', '#401010', '#f2c230', '#2f5f86', '#ffffff', '#000000', 'no-color'])
    assert(contrast(fromHex(accentFrom(c)), INK) >= 4.5, 'Contraste AA del acento con ' + c);
  const p = workPalette('#2f5f86');
  for (const k of ['accent', 'deep', 'deeper', 'line', 'soft']) assert.match(p[k], /^#[\da-f]{6}$/);
  assert(contrast(fromHex(p.soft), fromHex(p.deep)) >= 4.5, 'La etiqueta suave se lee sobre el fondo teñido');
  assert(followsCover(undefined) && followsCover({ color_source: 'auto' }) && !followsCover({ color_source: 'manual' }));
  // guardado: lee y mezcla theme (no pisa avisos ni SEO) y filtra por obra y equipo
  const calls = [];
  const sb = { from: t => { assert.equal(t, 'series'); const q = { f: {}, op: null,
    select(c) { q.sel = c; return q; }, update(p) { q.op = 'update'; q.patch = p; return q; }, eq(k, v) { q.f[k] = v; return q; },
    async maybeSingle() { calls.push({ op: q.op || 'select', patch: q.patch, f: { ...q.f } });
      if (!q.op) return { data: { theme: { update_tag: { on: true }, seo: { title: 'x' }, color: '#f2c230' } }, error: null };
      return { data: { id: 's1', theme: q.patch.theme }, error: null }; } }; return q; } };
  const theme = await saveWorkColor({ sb, seriesId: 's1', teamId: 't1', color: '#2F5F86', source: 'auto' });
  assert.deepEqual(theme, { update_tag: { on: true }, seo: { title: 'x' }, color: '#2f5f86', color_source: 'auto' });
  assert(calls.every(c => c.f.id === 's1' && c.f.team_id === 't1'), 'Escritura restringida por obra y equipo');
  await assert.rejects(saveWorkColor({ sb, seriesId: 's1', teamId: 't1', color: 'rojo' }), /no válido/);
  await assert.rejects(saveWorkColor({ sb, seriesId: 's1', teamId: 't1', color: '#123456', source: 'otro' }), /no válido/);
  assert.equal(DEFAULT_WORK_COLOR, '#f2c230');
  const ui = src('ui.js');
  assert(ui.includes("/^(auto|manual)$/.test(s.theme.color_source || '')"), 'Solo se tiñe la ficha con color calculado o elegido');
  assert(ui.includes('.ui-series-hero[data-tint]') && ui.includes('html[data-season] .ui-sh{border-top-color:var(--sea)}'), 'Tinte de ficha y borde de temporada');
  const editor = src('series-cover-editor.js');
  assert(editor.includes('colorFromCover()') && editor.includes("storeColor(value,'manual')"), 'El Estudio calcula al cambiar portada y permite elegir a mano');
  assert(src('studio.js').includes("#s2-work-colors") && src('studio-works-view.js').includes('Colores desde portadas'), 'Botón para calcular todas las obras');
}

// ---------- 10 · Láminas en la Galería ----------
{
  assert(isPlatesSection({ section_type: 'Ilustraciones' }) && isPlatesSection({ title: 'Ilustraciones a color' }) && isPlatesSection({ title: ' ilustración ' }));
  assert(!isPlatesSection({ section_type: 'Capítulo', title: 'Capítulo 1' }) && !isPlatesSection(null));
  const base = 'https://x.supabase.co/storage/v1/object/public/obi-media/';
  assert.equal(storageTail(base + 'T/obras/o/vol-1/a.jpg?x=1'), 'T/obras/o/vol-1/a.jpg');
  assert.equal(storageTail('T/obras/o/vol-1/a.jpg'), 'T/obras/o/vol-1/a.jpg');
  assert.equal(volFromPath('T/obras/o/vol-4.5/a.jpg'), 4.5);
  assert.equal(volFromPath('T/obras/o/galeria/a.jpg'), null);
  const vols = [{ id: 'v2', num: 2 }, { id: 'v1', num: 1 }];
  const chapters = [{ num: 3, vol: 1, volume_id: 'v1', title: 'Ilustraciones' }, { num: 4, vol: 1, volume_id: 'v1', section_type: 'Prólogo' },
    { num: 22, vol: 2, volume_id: 'v2', section_type: 'Ilustraciones' }, { num: 23, vol: 2, volume_id: 'v2', title: 'Ilustraciones 2' }];
  const plan = platesPlan(chapters, vols);
  assert.deepEqual(plan.map(p => [p.volumeId, [...p.nums]]), [['v2', [22, 23]], ['v1', [3]]], 'Sigue el orden de volúmenes de la ficha');
  const rpcCalls = [];
  const sb = { rpc: async (fn, args) => { rpcCalls.push([fn, args.p_volume]);
    const rows = { v1: [{ chapter_num: 3, url: base + 'T/vol-1/p1.jpg' }, { chapter_num: 4, url: base + 'T/vol-1/i.jpg' }],
      v2: [{ chapter_num: 22, url: base + 'T/vol-2/p2.jpg' }, { chapter_num: 25, url: base + 'T/vol-2/x.jpg' }] };
    return { data: rows[args.p_volume], error: null }; } };
  const plates = await loadPlates({ sb, plan });
  assert.deepEqual(rpcCalls.map(c => c[0]), ['volume_images', 'volume_images']);
  assert.deepEqual(plates.map(p => storageTail(p.url)), ['T/vol-2/p2.jpg', 'T/vol-1/p1.jpg'], 'Solo imágenes de las secciones «Ilustraciones»');
  const merged = mergeGallery([{ url: base + 'T/vol-1/p1.jpg', caption: 'del equipo' }, { url: base + 'T/galeria/x.jpg' }], plates);
  assert.deepEqual(merged.map(m => [storageTail(m.url), m.auto]), [['T/vol-1/p1.jpg', false], ['T/galeria/x.jpg', false], ['T/vol-2/p2.jpg', true]], 'Lo del equipo primero y sin duplicados');
  const failing = { rpc: async () => ({ data: null, error: { message: 'x' } }) };
  assert.deepEqual(await loadPlates({ sb: failing, plan }), [], 'Sin permiso o error: no rompe la ficha');
  const ui = src('ui.js');
  assert(ui.includes("import('./series-gallery-plates.js?v=1')") && !ui.includes("from './series-gallery-plates.js"), 'Módulo bajo demanda');
  assert(ui.includes('galleryPlates([])'), 'Si falla la consulta de multimedia, las láminas igual aparecen');
}

// ---------- 6 · Barra del volumen ----------
{
  const chapters = Array.from({ length: 10 }, (_, i) => ({ id: 'c' + i, num: i + 1, title: 'Cap ' + (i + 1) }));
  const images = [{ chapter_num: 1 }, { chapter_num: 1 }, { chapter_num: 2 }, { chapter_num: 9 }].map((x, k) => ({ ...x, url: 'u' + k }));
  const M = volumeBarModel({ chapters, activeId: 'c4', inChapter: .5, images, isDone: c => c.id === 'c7', width: 400 });
  assert.equal(M.n, 10); assert.equal(M.idx, 4); assert.equal(M.pct, .45);
  assert.deepEqual(M.ticks.map(t => t.done).map(Number).join(''), '1111000100', 'Leídos y anteriores en dorado');
  assert.equal(M.total, 4);
  const xs = M.thumbs.map(t => t.x * 400);
  assert(xs.every((x, i) => !i || x - xs[i - 1] >= 36), 'Las miniaturas no se enciman');
  assert(M.thumbs.length < 4, 'En poco espacio se omiten miniaturas');
  assert.equal(volumeBarModel({ chapters: [], activeId: 'x' }).pct, 0);
  const r = src('reader.js');
  assert(r.includes('<div class="rd-vbar" id="rd-vbar"') && r.includes("import('./reader-volume-bar.js?v=1')"), 'La barra vive arriba del Índice y se carga bajo demanda');
  assert(r.includes('onGo: goImage'), 'Las miniaturas usan el visor existente con salto al bloque exacto');
}

// ---------- 7 · Tema automático por hora ----------
{
  const exp = { 0: 'noche', 6: 'noche', 7: 'claro', 12: 'claro', 18: 'claro', 19: 'sepia', 21: 'sepia', 22: 'noche', 23: 'noche', 24: 'noche', '-1': 'noche' };
  for (const [h, t] of Object.entries(exp)) assert.equal(themeForHour(+h), t, 'Hora ' + h);
  assert.equal(resolveReaderTheme('sepia'), 'sepia');
  assert.equal(resolveReaderTheme(HOUR_THEME, new Date(2026, 11, 10, 20, 5)), 'sepia');
  assert.equal(msToNextSlot(new Date(2026, 11, 10, 18, 30)), 30 * 60e3, 'Próximo cambio a las 19:00');
  assert.equal(msToNextSlot(new Date(2026, 11, 10, 23, 0)), 8 * 3600e3, 'Próximo cambio a las 7:00');
  assert(READER_TEAM_OPTIONS.theme.some(([v]) => v === 'hora'), 'El equipo también puede elegirlo como predeterminado');
  const r = src('reader.js');
  assert(r.includes('data-theme="${resolveReaderTheme(p.theme)}" data-theme-pref="${esc(p.theme)}"'), 'Se pinta el tema real y se recuerda la preferencia');
  assert(r.includes('[HOUR_THEME,HOUR_THEME_LABEL]') && src('profile.js').includes("['hora', 'Automático por hora']"), 'Opción en el lector y en Preferencias');
  assert(src('reader-plus.css').includes('.rd[data-theme-pref="hora"]{transition'), 'Cambio suave');
}

// ---------- 9 · Lomos ----------
{
  const a = spineSize('Obra corta', 4), b = spineSize('Obra larga', 300);
  assert(a.w >= 40 && b.w <= 74 && b.w > a.w, 'Más capítulos, lomo más grueso');
  assert.deepEqual(spineSize('Misma', 10), spineSize('Misma', 10), 'Altura estable por título');
  const tone = spineTone('#f2c230');
  assert(contrast(fromHex(tone), [243, 236, 217]) >= 4.5, 'Título claro legible sobre el lomo');
  assert.equal(spineTone('nada'), null); assert.match(fallbackTone('x'), /^#/);
  const html = shelfHTML([{ id: '1', title: 'A <b>', slug: 'a', href: '/leer/a/1', cta: 'Continuar', label: 'En progreso', pct: 100, nr: 3, tot: 3, color: '#2f5f86', colorFixed: true }], esc);
  assert(html.includes('LEÍDA') && html.includes('A &lt;b&gt;') && !html.includes('<b>A <b>'), 'Escapa títulos y marca las leídas');
  assert(html.includes('aria-haspopup="dialog"'), 'Cada lomo abre su menú de acciones');
  const app = src('app.js');
  assert(app.includes('<label>Vista<select id="lb-view"') && app.includes("localStorage.setItem('obi-lb-view'"), 'Selector en la barra y recordado');
  assert(app.includes("import('/library-spines.js?v=1')"), 'Módulo bajo demanda');
}

console.log('Mejoras visuales 2, 6, 7, 9 y 10: color de la obra, láminas en la Galería, barra del volumen, tema por hora y lomos OK');
