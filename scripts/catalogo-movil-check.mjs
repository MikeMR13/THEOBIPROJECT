// Catálogo en el teléfono (auditoría 9 dic 2026): vista rápida, Atrás, página en la URL,
// zoom de iOS y etiquetas. Sirve el build local con Supabase ficticio; nunca toca producción.
// Motor: WebKit por omisión (Safari). OBI_BROWSER=chromium para correrlo con Chromium.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';
import * as pw from 'playwright';

assert(existsSync('dist/app.js') && existsSync('dist/index.html'), 'Compilar antes de esta prueba');
const lab = readFileSync('scripts/performance-full-routes-lab-check.mjs', 'utf8');
let mock = lab.slice(lab.indexOf('function fakeCreateClient(){'), lab.indexOf('\nfunction instrument(){'));
assert(mock.includes('select(){return q}'), 'Contrato del simulador cambió');
mock = mock.replace('neq(){return q},gt(){return q}', 'neq(){return q},ilike(){return q},gt(){return q}');
// Respuestas con retraso: el ranking semanal llega después del primer dibujo, como en producción.
mock = mock.replace('then(ok,bad){return Promise.resolve(q.result()).then(ok,bad)}',
  'then(ok,bad){const d=(Q.delay&&Q.delay[name])||0;return new Promise(r=>setTimeout(()=>r(q.result()),d)).then(ok,bad)}');
// Contador de consultas a «series» para comprobar la caché de sesión.
mock = mock.replace('function table(name){', "function table(name){if(name==='series')window.__seriesCalls=(window.__seriesCalls||0)+1;");
mock += '\nexport { fakeCreateClient as createClient };\n';

const G = ['Fantasía', 'Romance', 'Acción', 'Isekai', 'Comedia', 'Drama', 'Misterio', 'Escolar'];
const series = Array.from({ length: 62 }, (_, i) => ({
  id: 's' + i, team_id: 't' + (i % 4), slug: 'obra-' + i, title: 'Novela ' + i, short: 'Corta', original: 'Original ' + i,
  author: 'Autor ' + (i % 9), synopsis: 'Sinopsis de prueba. '.repeat(30), genres: [G[i % 8]], tags: [], theme: { color: '#a48c46' },
  cover_path: null, cover_thumb_path: null, translation_status: ['active', 'paused', 'completed'][i % 3], original_status: 'publishing',
  work_type: 'Novela ligera', published: true, adult: false, views: 1000 - i, teams: { name: 'Grupo ' + (i % 4), slug: 'g' + (i % 4), color: '#a48c46' },
  chapters: [{ count: 10 + i }], volumes: [{ count: 1 }]
}));
const now = Date.now();
const latest = series.map((s, i) => ({ series_id: s.id, num: 3, publish_at: new Date(now - i * 36e5).toISOString() }));
const ranks = series.slice(0, 20).map((s, i) => ({ series_id: s.id, pos: i + 1, score: 99 - i, list: 'leidas', period: 'semana' }));
const fixture = { series, latest, ranks, volumes: [], settings: { id: 1, seasons: {} },
  feed: { series, latest, rkW: ranks, rkH: ranks, top10: ranks, nextRel: [], featured: [], reviews: [], ann: [] }, delay: { rankings: 600 } };

let origin = '';
const root = resolve('dist'), index = readFileSync('dist/index.html', 'utf8');
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  const js = body => { res.setHeader('Content-Type', 'application/javascript'); res.end(body); };
  if (path === '/config.js') return js('window.OBI_CONFIG=' + JSON.stringify({ url: origin, key: 'sb_publishable_fake', preview: true }) + ';');
  if (path === '/supabase.js') return js(mock);
  if (path === '/sw.js') return js('');
  if (!extname(path)) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(index); }
  const file = resolve(root, '.' + path);
  if (!file.startsWith(root + '/') || !existsSync(file)) { res.statusCode = 404; return res.end(''); }
  const mime = { '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
  res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream'); res.end(readFileSync(file));
});

const engine = pw[process.env.OBI_BROWSER || 'webkit'];
let browser;
try {
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  origin = 'http://127.0.0.1:' + server.address().port;
  browser = await engine.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: process.env.OBI_BROWSER === 'chromium' ? true : undefined, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.addInitScript(d => {
    window.OBI_FIXTURE = d; window.__gridPaints = 0;
    // Cuenta los repintados completos de la lista (reemplazo de las tarjetas).
    document.addEventListener('DOMContentLoaded', () => new MutationObserver(ms => {
      if (ms.some(m => m.target.id === 'cat-grid' && m.addedNodes.length)) window.__gridPaints++;
    }).observe(document.body, { childList: true, subtree: true }));
  }, fixture);
  await page.route('https://**/*', r => r.abort());
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const titlesOnScreen = () => page.$$eval('#cat-grid .ui-fc .t', els => els.filter(e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).map(e => e.textContent.trim()));

  // Con tema de temporada (en producción en diciembre), season.js inyecta en <head>, después de
  // styles.css, «html[data-season] #app{position:relative;z-index:1}». Se toma la regla exacta de
  // season.js y se inyecta igual (al final de <head>, con data-season en <html>), para que la prueba
  // falle si el arreglo pierde contra ella por especificidad u orden.
  const seasonSrc = readFileSync('src/season.js', 'utf8');
  const seasonRule = (seasonSrc.match(/html\[data-season\] #app[^{]*\{[^}]*\}/) || [])[0];
  assert(seasonRule && /z-index:1\b/.test(seasonRule), 'No se encontró la regla de temporada de #app en season.js');
  await page.addInitScript(rule => document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.dataset.season = 'invierno';
    setTimeout(() => { const st = document.createElement('style'); st.id = 'obi-sea-css-test'; st.textContent = rule; document.head.appendChild(st); }, 0);
  }), seasonRule);
  await page.goto(origin + '/catalogo');
  await page.waitForSelector('#cat-grid .ui-fc');
  await page.waitForTimeout(1200);
  assert.equal(await page.$eval('#app', e => getComputedStyle(e).zIndex), '1', 'La prueba debe correr con #app en z-index 1, como con temporada');
  assert(await page.evaluate(() => document.head.lastElementChild?.id === 'obi-sea-css-test' || !!document.getElementById('obi-sea-css-test')), 'Falta la regla de temporada inyectada');

  // 0. Un dibujo inicial y uno con los datos secundarios, no seis.
  const paints = await page.evaluate(() => window.__gridPaints);
  assert(paints <= 2, `La lista se pintó ${paints} veces al cargar; deben ser 2 como máximo`);

  // 1. Sin zoom de iOS: búsqueda y orden con letra de 16 px o más.
  for (const sel of ['#cat-q', '#cat-quick-sort']) {
    const px = parseFloat(await page.$eval(sel, e => getComputedStyle(e).fontSize));
    assert(px >= 16, `${sel} mide ${px}px; iOS hace zoom por debajo de 16 px`);
  }
  // 2. La etiqueta del Top 10 sigue al ranking que se cargó (semanal).
  assert.match(await page.$eval('#cat-top-lbl', e => e.textContent), /de la semana/, 'La casilla Top 10 debe decir «de la semana»');

  // 2b. Pantalla útil: la primera obra arriba de y=300, fichas compactas y sin caja vacía de filtros.
  const firstTop = await page.$eval('#cat-grid .ui-fc', e => e.getBoundingClientRect().top);
  assert(firstTop < 300, `La primera obra empieza en y=${Math.round(firstTop)}; debe quedar arriba de 300`);
  const tileH = await page.$$eval('#cat-grid .obi-work-tile', els => Math.max(...els.slice(0, 6).map(e => e.getBoundingClientRect().height)));
  assert(tileH <= 200, `Ficha de ${Math.round(tileH)} px; en móvil debe medir 200 px o menos`);
  const off = page.locator('#cat-grid .obi-offline-btn').first();
  assert.match(await off.getAttribute('aria-label'), /Guardar obra/, 'El botón redondo conserva su nombre accesible');
  // Portadas en 2 columnas incluso a 320 px.
  await page.setViewportSize({ width: 320, height: 700 });
  await page.click('.ui-cat-quick-view [data-view=portadas]'); await page.waitForTimeout(200);
  const cols = (await page.$eval('#cat-grid', e => getComputedStyle(e).gridTemplateColumns)).split(' ').length;
  assert(cols >= 2, `Portadas a 320 px muestra ${cols} columna(s)`);
  await page.click('.ui-cat-quick-view [data-view=fichero]');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);

  // 3. Página en la URL; cambiar de vista no la reinicia.
  // Clic directo: la paginación queda al final de la página, junto a la barra inferior fija.
  const nextPage = () => page.locator('#cat-pages [data-page=next]').evaluate(b => b.click());
  await nextPage(); await nextPage();
  assert.equal(new URL(page.url()).searchParams.get('p'), '3', 'La página 3 debe quedar en la URL');
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200); // la barra compacta oculta la vista al desplazarse
  await page.click('.ui-cat-quick-view [data-view=portadas]'); await page.click('.ui-cat-quick-view [data-view=fichero]');
  assert.equal(new URL(page.url()).searchParams.get('p'), '3', 'Cambiar de vista no debe volver a la página 1');

  // 4. Vista rápida por encima de la barra inferior y con sus acciones visibles.
  const tile = page.locator('#cat-grid a.ui-fc').nth(6);
  await tile.scrollIntoViewIfNeeded();
  const want = (await tile.locator('.t').textContent()).trim();
  await tile.tap();
  await page.waitForSelector('.ui-qv:not([hidden]) .ui-qvc');
  await page.waitForTimeout(400);
  const covered = await page.$$eval('.ui-qvc .acts > *', els => els.map(e => {
    const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { t: e.textContent.trim(), ok: !!hit && e.contains(hit) && r.bottom <= innerHeight };
  }));
  assert(covered.length && covered.every(x => x.ok), 'Acciones tapadas en la vista rápida: ' + JSON.stringify(covered));
  const topHit = await page.evaluate(() => { const c = document.querySelector('.ui-qvc'), r = c.getBoundingClientRect(), y = Math.max(r.top + 8, 8); const hit = document.elementFromPoint(innerWidth / 2, y); return !!hit && (c.contains(hit) || hit.classList.contains('ui-qv')); });
  assert(topHit, 'La cabecera tapa la parte superior de la vista rápida');

  // 5. Tab no sale de la hoja.
  for (let i = 0; i < 10; i++) await page.keyboard.press('Tab');
  assert(await page.evaluate(() => !!document.activeElement?.closest('.ui-qvc')), 'El foco salió de la vista rápida');

  // 6. Atrás cierra la hoja y se queda en el catálogo, en la misma página.
  await page.goBack(); await page.waitForTimeout(400);
  assert.equal(new URL(page.url()).pathname, '/catalogo', 'Atrás con la vista rápida abierta salió del catálogo');
  assert(await page.locator('.ui-qv').isHidden(), 'Atrás debe cerrar la vista rápida');
  assert.equal(new URL(page.url()).searchParams.get('p'), '3');

  // 7. Ficha desde la vista rápida y regreso: misma página, misma obra a la vista y hoja abierta otra vez.
  await tile.tap(); await page.waitForSelector('.ui-qv:not([hidden]) .ui-qvc');
  await page.locator('.ui-qvc a[href^="/serie/"]').tap();
  await page.waitForURL(u => u.pathname.startsWith('/serie/'));
  await page.waitForTimeout(600);
  await page.goBack();
  await page.waitForSelector('.ui-qv:not([hidden]) .ui-qvc', { timeout: 8000 });
  assert.equal(new URL(page.url()).searchParams.get('p'), '3', 'Al volver de la ficha se perdió la página');
  assert.equal((await page.$eval('#qv-t', e => e.textContent)).trim(), want, 'La hoja reabierta debe ser de la misma obra');
  await page.goBack(); await page.waitForTimeout(800);
  assert(await page.locator('.ui-qv').isHidden(), 'El segundo Atrás debe cerrar la hoja');
  assert((await titlesOnScreen()).includes(want), `«${want}» debe seguir a la vista al volver`);

  // 8. El botón × cierra sin dejar un Atrás vacío.
  await tile.tap(); await page.waitForSelector('.ui-qv:not([hidden]) .ui-qvc');
  const depth = await page.evaluate(() => history.length);
  await page.locator('.ui-qx').tap(); await page.waitForTimeout(300);
  assert(await page.locator('.ui-qv').isHidden());
  assert.equal(await page.evaluate(() => history.state?.obiQv || ''), '', 'Tras cerrar con × no debe quedar la hoja en el historial actual');
  assert.equal(await page.evaluate(() => history.length), depth, 'El historial no debe crecer al cerrar');

  // 9. Bloqueo de scroll real (iOS): la página queda fija bajo la vista rápida y vuelve al mismo punto.
  await tile.scrollIntoViewIfNeeded();
  const yOpen = await page.evaluate(() => scrollY);
  await tile.tap(); await page.waitForSelector('.ui-qv:not([hidden]) .ui-qvc');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).position), 'fixed', 'La vista rápida debe fijar la página');
  await page.locator('.ui-qx').tap(); await page.waitForTimeout(300);
  { const yNow = await page.evaluate(() => scrollY); assert(Math.abs(yNow - yOpen) <= 6, `Al cerrar la vista rápida debe volver al mismo punto (${yOpen} → ${yNow})`); }

  // 10. Filtros como hoja inferior: ✓ visible, «Ver N obras», Atrás la cierra y filtros activos sobre la lista.
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
  await page.locator('#cat-quick-filters').tap(); await page.waitForTimeout(300);
  const sheet = await page.$eval('.ui-cat-advanced', e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { pos: cs.position, bottom: Math.round(r.bottom), z: +cs.zIndex }; });
  assert.equal(sheet.pos, 'fixed', 'En el teléfono, Filtros debe abrirse como hoja');
  assert(sheet.bottom <= 844 && sheet.z > 80, 'La hoja debe quedar completa y por encima de la barra inferior: ' + JSON.stringify(sheet));
  const sheetHits = await page.evaluate(() => { const sh = document.querySelector('.ui-cat-advanced'), r = sh.getBoundingClientRect(); return [r.top + 10, r.bottom - 10].map(y => { const h = document.elementFromPoint(innerWidth / 2, y); return !!h && sh.contains(h); }); });
  assert(sheetHits.every(Boolean), 'La hoja de filtros queda tapada por la cabecera o la barra inferior');
  const genre = page.locator('#cat-filters [data-g]').first();
  await genre.tap();
  assert.equal(await genre.evaluate(e => getComputedStyle(e, '::before').content), '"✓ "', 'Un género incluido debe mostrar ✓');
  const applyTxt = await page.$eval('#cat-apply', e => e.textContent);
  assert.match(applyTxt, /^Ver \d+ obras?$/, 'El botón de la hoja debe decir «Ver N obras»: ' + applyTxt);
  await page.goBack(); await page.waitForTimeout(400);
  assert.equal(new URL(page.url()).pathname, '/catalogo', 'Atrás con Filtros abiertos salió del catálogo');
  assert(!(await page.$eval('#cat-filters', d => d.open)), 'Atrás debe cerrar la hoja de filtros');
  assert(await page.locator('#cat-active [data-act]').count() >= 1, 'Los filtros activos deben verse sobre la lista');
  await page.locator('#cat-quick-filters').tap(); await page.waitForTimeout(300);
  await page.locator('#cat-apply').tap(); await page.waitForTimeout(500);
  assert(!(await page.$eval('#cat-filters', d => d.open)), '«Ver N obras» debe cerrar la hoja');
  const gridTop = await page.$eval('#cat-active', e => e.getBoundingClientRect().top);
  const barBottom = await page.$eval('.ui-cat-quickbar', e => e.getBoundingClientRect().bottom);
  assert(gridTop >= barBottom - 2, `Los filtros activos quedaron bajo la barra fija (y=${Math.round(gridTop)}, barra=${Math.round(barBottom)})`);
  assert(gridTop >= 0 && gridTop < 400, `Tras «Ver N obras» los filtros activos y resultados deben quedar a la vista (y=${Math.round(gridTop)})`);
  await page.locator('#cat-active [data-act]').first().tap(); await page.waitForTimeout(300);
  assert.equal(await page.locator('#cat-active [data-act]').count(), 0, 'Tocar un filtro activo debe quitarlo');

  // 11. Caché de sesión: volver al catálogo no vuelve a pedir la lista completa.
  assert(await page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem('obi-cat-v1:anon')).rows.length; } catch { return 0; } }) === series.length, 'Falta la caché de sesión del catálogo');
  await page.locator('nav.ob-tab a[href="/"]').tap(); await page.waitForTimeout(800);
  const before = await page.evaluate(() => window.__seriesCalls || 0);
  await page.locator('nav.ob-tab a[href="/catalogo"]').tap();
  await page.waitForSelector('#cat-grid .ui-fc'); await page.waitForTimeout(300);
  const listCalls = (await page.evaluate(() => window.__seriesCalls || 0)) - before;
  assert(listCalls === 0, `Volver al catálogo hizo ${listCalls} consulta(s) a series; debe usar la caché`);

  assert.equal(errors.length, 0, 'Errores JavaScript: ' + errors.join(' | '));
  await ctx.close();
  console.log(`✓ Catálogo móvil (${process.env.OBI_BROWSER || 'webkit'}): vista rápida visible, Atrás la cierra, página en la URL, sin zoom de iOS, Top 10 al día, filtros en hoja, un solo repintado, caché de sesión`);
} finally {
  await browser?.close();
  server.close();
}
