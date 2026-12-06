// Contratos básicos de rendimiento sin framework ni dependencias externas.
// Estas comprobaciones no sustituyen Lighthouse, RLS ni pruebas de navegador.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = file => readFileSync(file, 'utf8');

const html = source('src/index.html');
const preload = [...html.matchAll(/rel="modulepreload"\s+href="([^"]+)"/g)].map(m => m[1]);
for (const critical of ['supabase.js','app.js','ui.js']) {
  assert(preload.some(p => p.startsWith('/' + critical + '?v=')), 'Precarga crítica ausente: ' + critical);
}
// El lector se carga solo al leer: ni modulepreload ni importación estática desde app.js.
for (const optional of ['reader.js','blocks.js','patreon.js','season.js','anim.js','teampage.js']) {
  assert(!preload.some(p => p.includes(optional)), 'Precarga no crítica: ' + optional);
}
assert.equal((html.match(/rel="preconnect" href="https:\/\/qfllthjpjuaztppvpsrk\.supabase\.co"/g) || []).length, 1, 'Preconnect duplicado');

const appSrc = source('src/app.js');
assert(!/^import [^;]*reader\.js/m.test(appSrc) && appSrc.includes("import('/reader.js?v="), 'reader.js debe importarse bajo demanda');

// Fuentes propias: sin Google Fonts en el arranque y con todos los kanji de la interfaz dentro del subconjunto.
assert(!html.includes('fonts.googleapis.com'), 'index.html no debe cargar Google Fonts');
assert(html.includes('href="/fonts.css?v='), 'Falta /fonts.css en index.html');
const fontsCss = source('src/fonts.css');
const uiRange = (fontsCss.match(/shippori-mincho-b1-ui-800-normal\.woff2\) format\('woff2'\);unicode-range:([^}]+)\}/) || [])[1] || '';
const covered = new Set();
for (const part of uiRange.split(',')) { const [a, b] = part.replace('U+', '').split('-').map(h => parseInt(h, 16)); for (let c = a; c <= (b || a); c++) covered.add(c); }
const { readdirSync } = await import('node:fs');
const uiText = readdirSync('src').filter(f => /\.(js|css|html)$/.test(f) && f !== 'fonts.css').map(f => source('src/' + f)).join('');
const missingCjk = [...new Set([...uiText].filter(ch => { const c = ch.codePointAt(0); return ((c >= 0x3000 && c <= 0x9FFF) || (c >= 0xFF00 && c <= 0xFFEF)) && !covered.has(c); }))];
assert(!missingCjk.length, 'Kanji sin fuente propia (ejecuta scripts/fonts/vendor.py): ' + missingCjk.join(''));
const { existsSync } = await import('node:fs');
for (const m of fontsCss.matchAll(/url\(\/fonts\/([^)]+)\)/g)) assert(existsSync('public/fonts/' + m[1]), 'Fuente inexistente: ' + m[1]);

const ui = source('src/ui.js');
assert(!ui.includes("sb.from('series').select('id,theme').eq('published', true)"), 'Consulta de temas redundante en Home');
assert(ui.includes('S.SEASONS[k]'), 'El inicio debe usar los datos de temporada ya cargados');
assert(!ui.includes("import('/anim.js?v=8').catch(() => null)"), 'Importación redundante de animaciones');

const reader = source('src/reader.js');
assert(reader.includes('const canPrefetch = () =>'), 'El lector debe limitar la precarga');
assert(reader.includes('navigator.connection?.saveData'), 'El lector debe respetar ahorro de datos');

const animation = source('src/anim.js');
assert(animation.includes("document.addEventListener('visibilitychange', onVisibility)"), 'Falta control de pestaña oculta');
assert(animation.includes('vis ? resume() : pause()'), 'Falta pausa fuera de pantalla');

const sw = source('public/sw.js');
assert(sw.includes('const refreshedImages = new Set()'), 'Falta límite de revalidación de portadas');
assert(sw.includes("if (u.pathname.includes('/rest/v1/chapters')) return;"), 'No almacenar capítulos de usuario en caché global');
const build = source('scripts/build.mjs');
assert(!build.match(/const BOOT = [^\n]*(?:season\.js|anim\.js|teampage\.js)/), 'Módulos opcionales dentro del arranque offline');
assert(source('.github/workflows/ci.yml').includes('npm run optimize-check'), 'Falta validación en CI');

console.log('Contratos de rendimiento, precarga, caché y animaciones: OK');
