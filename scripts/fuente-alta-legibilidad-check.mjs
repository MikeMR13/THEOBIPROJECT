// Fuente «Alta legibilidad» (Atkinson Hyperlegible Next, OFL-1.1): opción en el lector, en Preferencias y en
// los predeterminados del grupo; autoalojada en /fonts/v1 y descargada SOLO si el texto la usa.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
const src = f => readFileSync(f, 'utf8');
const FAMILY = 'Atkinson Hyperlegible Next';
const OPTION = "['atkinson','Alta legibilidad']";
assert(src('src/reader.js').includes(OPTION), 'Falta la opción en Ajustes del lector');
assert(src('src/reader-team-defaults.js').includes(OPTION), 'Falta la opción en los predeterminados del grupo');
assert(src('src/profile.js').includes("['atkinson', 'Alta legibilidad']"), 'Falta la opción en Preferencias › Lectura');
assert(src('src/profile.js').includes(`atkinson: "'${FAMILY}', system-ui, sans-serif"`), 'Falta la vista previa en Preferencias');
assert(src('src/styles.css').includes(`.rd[data-font="atkinson"] .rd-ch{font-family:'${FAMILY}',system-ui,sans-serif}`), 'Falta la regla del lector');
assert(src('scripts/fonts/vendor.py').includes("('atkinson-hyperlegible-next', 'Atkinson Hyperlegible Next'"), 'vendor.py debe regenerar la fuente');
const { cleanReaderTeamDefaults } = await import('../src/reader-team-defaults.js');
assert.equal(cleanReaderTeamDefaults({ font: 'atkinson' }).font, 'atkinson', 'El grupo puede fijar la fuente');
const css = src('src/fonts.css');
const faces = [...css.matchAll(new RegExp(`@font-face\\{font-family:'${FAMILY}';font-style:(normal|italic);font-weight:(\\d+);font-display:swap;src:url\\(/fonts/v1/([^)]+)\\)`, 'g'))];
assert.equal(faces.length, 8, 'Se esperan 8 caras: 400/700, normal/cursiva, latin y latin-ext');
let bytes = 0;
for (const [, , , file] of faces) { assert(existsSync('public/fonts/v1/' + file), 'Falta ' + file); bytes += statSync('public/fonts/v1/' + file).size; }
assert(bytes < 120 * 1024, 'Las 8 caras deben pesar menos de 120 KB en total: ' + bytes);
assert(!src('src/index.html').includes('atkinson'), 'No se precarga: solo quien la elige la descarga');

// Navegador: sin usarla no se pide ningún archivo; al elegirla se piden solo las caras necesarias.
const requests = [];
const page = q => `<!doctype html><html lang="es"><head><link rel="stylesheet" href="/fonts.css"><style>${src('src/styles.css').match(/\.rd\[data-font="atkinson"\][^}]+\}/)[0]}.rd-ch{font-family:Literata,serif}</style></head>
<body><div class="rd" data-font="${q}"><article class="rd-ch"><p>Capítulo uno: «Ñandú» y la mañana.</p><p><b>Negrita</b> <i>cursiva</i></p></article></div>
<output id="qa"></output><script>document.fonts.ready.then(()=>{document.getElementById('qa').textContent=JSON.stringify({ok:document.fonts.check("16px '${FAMILY}'"),loaded:[...document.fonts].filter(f=>f.family.includes('Atkinson')&&f.status==='loaded').length})})</script></body></html>`;
const server = createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/fonts.css') { res.setHeader('Content-Type', 'text/css'); return res.end(css); }
  if (u.pathname.startsWith('/fonts/')) { requests.push(u.pathname); res.setHeader('Content-Type', 'font/woff2'); return res.end(readFileSync('public' + u.pathname)); }
  res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(page(u.searchParams.get('f') || 'Literata'));
});
const bin = process.env.QA_CHROME || ['chromium', 'google-chrome', 'google-chrome-stable', 'chromium-browser'].map(n => { try { return execFileSync('which', [n], { encoding: 'utf8' }).trim(); } catch { return ''; } }).find(Boolean);
assert(bin, 'No está instalado Chromium');
const open = url => new Promise((ok, fail) => {
  const p = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking', '--virtual-time-budget=5000', '--dump-dom', url], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; p.stdout.on('data', d => out += d);
  const t = setTimeout(() => { p.kill('SIGKILL'); fail(Error('Chromium timeout')); }, 40000);
  p.once('close', () => { clearTimeout(t); ok(JSON.parse((out.match(/<output id="qa">([^<]*)<\/output>/) || [, '{}'])[1].replace(/&quot;/g, '"') || '{}')); });
});
try {
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  await open(base + '?f=Literata');
  assert.equal(requests.filter(r => r.includes('atkinson')).length, 0, 'Sin elegirla no debe descargarse: ' + requests.join(', '));
  requests.length = 0;
  const r = await open(base + '?f=atkinson');
  const got = requests.filter(x => x.includes('atkinson'));
  assert(r.ok && r.loaded >= 1, 'La fuente debe cargarse al elegirla: ' + JSON.stringify(r));
  assert(got.includes('/fonts/v1/atkinson-hyperlegible-next-latin-400-normal.woff2'), 'Debe pedir la cara regular latina: ' + got.join(', '));
  assert(got.length <= 6, 'Solo las caras que dibuja el texto: ' + got.join(', '));
  console.log(`Alta legibilidad: opción en lector, Preferencias y grupo; ${faces.length} caras (${Math.round(bytes / 1024)} KB); sin usarla 0 descargas, al elegirla ${got.length} archivos`);
} finally { await new Promise(ok => server.close(ok)); }
