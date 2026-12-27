// La portada central nunca debe quedarse como un libro vacío al cambiar de obra.
// Servidor local con imágenes lentas y rotas; sin red ni servicios de pago.
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ui = readFileSync('src/ui.js', 'utf8'), vitrina = readFileSync('src/home-vitrina.js', 'utf8');
assert(ui.includes('art && art === editorial.cover_path ? editorial.cover_thumb_path || null : null'),
  'El preestreno solo usa la miniatura de su misma portada');
assert(ui.includes('await mounted?.nextReady?.()') && ui.includes('el.__vtStop !== mounted || heroPaused'),
  'El avance automático espera la portada y se cancela si el lector cambió de obra o pausó');
assert(readFileSync('src/import-upload-paths.js', 'utf8').includes("cacheControl:'31536000'"),
  'Las imágenes importadas deben guardarse un año en caché');

const svg = c => `<svg xmlns="http://www.w3.org/2000/svg" width="264" height="396"><rect width="264" height="396" fill="${c}"/></svg>`;
const hits = {};
let report;
const reported = new Promise(ok => { report = ok; });
async function inBrowser() {
  const fails = [], ok = (t, m) => { if (!t) fails.push(m); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  try {
    const { enhanceHomeVitrina } = await import('/home-vitrina.js');
    const hero = document.querySelector('#hero');
    let stop;
    const mount = (rows, i) => {
      stop?.();
      hero.innerHTML = '<div class="ob-txt"><div class="ob-hero-copy"><h2>x</h2></div></div>';
      stop = enhanceHomeVitrina(hero, rows, i, { esc: String, media: s => s });
      return hero.querySelector('.vt-book[aria-current=true] img');
    };
    const loaded = img => img?.complete && img.naturalWidth > 0;
    const row = (id, cover, thumb) => ({ id, title: 'Obra ' + id, slug: 'o' + id, cover_path: cover, cover_thumb_path: thumb });

    // 1. Preestreno/volumen sin miniatura: la vecina ya cargada pasa al centro sin rehacerse.
    const same = [row(1, '/fast/a'), row(2, '/slow/b'), row(3, '/fast/c')];
    mount(same, 0); await wait(900);
    ok(loaded(mount(same, 1)), 'La vecina ya cargada quedó vacía al pasar al centro');

    // 2. Con miniatura: la original se prepara antes; al avanzar ya está lista.
    const thumbs = [row(1, '/fast/d', '/fast/d-t'), row(2, '/slow/e', '/fast/e-t'), row(3, '/slow/f', '/fast/f-t'), row(4, '/fast/g', '/fast/g-t')];
    mount(thumbs, 0); await wait(150);
    const t0 = performance.now(); await stop.nextReady(); const waited = performance.now() - t0;
    ok(waited < 1400, 'La espera no está acotada: ' + waited);
    ok(loaded(mount(thumbs, 1)), 'La original siguiente no estaba preparada');

    // 3. Salto manual a una obra no preparada: miniatura debajo mientras llega la original.
    const far = [...thumbs.slice(0, 3), row(9, '/slow/z', '/fast/z-t')];
    mount(far, 0); await wait(300);
    const jump = mount(far, 3);
    ok(!loaded(jump) && jump.style.backgroundImage.includes('/fast/z-t'), 'Falta la miniatura provisional');
    await wait(900);
    ok(loaded(jump) && !jump.style.backgroundImage, 'La original no sustituyó a la miniatura');

    // 4. Una imagen que nunca responde no detiene el carrusel.
    mount([row(1, '/fast/h'), row(2, '/hang/i'), row(3, '/fast/j')], 0); await wait(100);
    const t1 = performance.now(); await stop.nextReady(); const hung = performance.now() - t1;
    ok(hung > 500 && hung < 1700, 'Espera incorrecta con imagen atascada: ' + hung);

    // 5. Fallo pasajero: un reintento. Fallo permanente: título en vez de libro vacío.
    const flaky = mount([row(1, '/flaky/k'), row(2, '/fast/l')], 0); await wait(2200);
    ok(loaded(flaky), 'No se recuperó tras un fallo pasajero');
    mount([row(1, '/broken/m'), row(2, '/fast/n')], 0); await wait(2200);
    ok(hero.querySelector('.vt-book[aria-current=true] .vt-missing')?.textContent === 'Obra 1', 'Sin título al fallar la portada');
    ok(hero.querySelector('.vt-book[aria-current=true]').tagName === 'A', 'La portada fallida perdió su enlace');
  } catch (e) { fails.push(String(e.stack || e)); }
  await fetch('/report', { method: 'POST', body: JSON.stringify(fails) });
}
const page = `<!doctype html><meta charset="utf-8"><body><main class="ob-page" style="width:1200px"><section id="hero"></section></main><script type="module">(${inBrowser})()</script>`;
const server = createServer(async (req, res) => {
  if (req.url === '/report') { let b = ''; for await (const d of req) b += d; res.end(); return report(JSON.parse(b)); }
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html;charset=utf-8'); return res.end(page); }
  if (req.url === '/home-vitrina.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end(vitrina); }
  const [, kind] = req.url.split('/'); hits[req.url] = (hits[req.url] || 0) + 1;
  if (kind === 'hang') return;
  if (kind === 'broken' || (kind === 'flaky' && hits[req.url] === 1) || !['slow', 'fast', 'flaky'].includes(kind)) { res.statusCode = 503; return res.end(); }
  setTimeout(() => { res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }); res.end(svg('#357')); }, kind === 'slow' ? 500 : 0);
});
const bin = process.env.QA_CHROME || ['chromium', 'google-chrome', 'google-chrome-stable'].map(x => { try { return execFileSync('which', [x], { encoding: 'utf8' }).trim(); } catch { return ''; } }).find(Boolean);
assert(bin, 'Chromium no disponible');
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const profile = mkdtempSync(join(tmpdir(), 'vitrina-'));
const chrome = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking', '--no-proxy-server', '--window-size=1280,900', '--user-data-dir=' + profile, 'http://127.0.0.1:' + server.address().port + '/'], { stdio: 'ignore' });
let timer;
try {
  const fails = await Promise.race([reported, new Promise((_, no) => { timer = setTimeout(() => no(new Error('Tiempo agotado en Chromium')), 45000); })]);
  assert.deepEqual(fails, []);
  assert.equal(hits['/broken/m'], 2, 'Una portada rota se reintenta una sola vez');
  console.log('✓ Portada central sin huecos: reutilización, miniatura provisional, espera acotada, reintento y título');
} finally {
  clearTimeout(timer);
  const closed = new Promise(ok => chrome.once('close', ok)); chrome.kill('SIGKILL'); await closed;
  server.closeAllConnections(); server.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
