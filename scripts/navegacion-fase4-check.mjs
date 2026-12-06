// Auditoría de organización · Fase 4 (sin backend): pie útil, 404 con salida, anotaciones juntas y limpieza.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync('src/' + f, 'utf8');
const html = read('index.html'), css = read('styles.css'), app = read('app.js'), ui = read('ui.js'), studio = read('studio.js'), reader = read('reader.js');

// 1. Pie en 3 columnas con lo que la gente busca al final de la página.
const foot = html.match(/<footer class="foot">[\s\S]*?<\/footer>/)?.[0] || '';
assert.deepEqual([...foot.matchAll(/<p class="foot-h">([^<]+)<\/p>/g)].map(m => m[1]), ['Explorar', 'Tu cuenta', 'El Obi'], 'Columnas del pie');
for (const href of ['/catalogo', '/calendario', '/ranking', '/buscar', '/biblioteca', '/descargas', '/preferencias', '/perfil', '/solicitud', 'mailto:contacto@elobidellector.com', '/privacidad', '/condiciones-servicio'])
  assert(foot.includes(`href="${href}"`), 'Falta en el pie: ' + href);
assert(!foot.includes('href="/apoyar"'), 'Apoyar no va en el pie (decisión del propietario, dic 2026)');
assert.match(foot, /<nav class="foot-cols" aria-label="Pie de página">/, 'Pie como navegación accesible');
assert.match(css, /\.foot-cols\{display:grid;grid-template-columns:repeat\(3/, 'Tres columnas en escritorio');
assert.match(css, /@media\(max-width:640px\)\{\.foot-cols\{grid-template-columns:repeat\(2/, 'Dos columnas en celular');

// 2. 404 con buscador, sugerencia y lugares para seguir.
const nf = app.slice(app.indexOf('function notFound(){'), app.indexOf('\n}', app.indexOf('function notFound(){')));
for (const piece of ['id="nf-q" role="search"', '¿Buscabas', 'href="/catalogo"', 'href="/biblioteca"', 'href="/calendario"', "go('/buscar'", "document.title = 'Página no encontrada"])
  assert(nf.includes(piece), '404: falta ' + piece);
assert(nf.includes('esc(guess)') && nf.includes('encodeURIComponent(guess)'), '404: la sugerencia se escapa');
// La sugerencia sale de la ruta, sin símbolos (no se puede inyectar marcado).
const guessOf = path => { const segs = path.split('/').filter(Boolean); let raw = segs.at(-1) || ''; try { raw = decodeURIComponent(raw); } catch {}
  return raw.replace(/[-_+]+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 60); };
assert(nf.includes(".replace(/[-_+]+/g, ' ').replace(/[^\\p{L}\\p{N} ]/gu, '').trim().slice(0, 60)"), '404: misma limpieza que la prueba');
assert.equal(guessOf('/novela/la-espada-del-norte'), 'la espada del norte');
assert.equal(guessOf('/serie/%3Cscript%3Ealert(1)%3C%2Fscript%3E'), 'scriptalert1script');
assert.equal(guessOf('/'), '');

// 3. Anotaciones de todas las obras en Mi biblioteca.
assert.match(app, /\['listas','Listas'\],\['anotaciones','Anotaciones'\],\['historial','Historial'\]/, 'Pestaña Anotaciones en Colecciones');
const an = app.slice(app.indexOf("} else if(tab==='anotaciones'){"), app.indexOf("    } else {", app.indexOf("} else if(tab==='anotaciones'){")));
for (const piece of ["sb.from('annotations')", ".eq('user_id',uid)", "order('updated_at',{ascending:false}).order('id')", 'MAX=300', 'href="/anotaciones/', 'id="lb-an-q"', 'lb-an-retry', 'Aún no tienes anotaciones'])
  assert(an.includes(piece), 'Anotaciones: falta ' + piece);
assert(an.includes('esc(a.quote') && an.includes('esc(a.note)') && an.includes('esc(w.title)'), 'Anotaciones: textos escapados');
assert.match(app, /#lb-an-none\[hidden\]\{display:none\}/, '«Sin coincidencias» oculto hasta buscar');
assert(reader.includes('href="/biblioteca?t=anotaciones">Todas mis anotaciones</a>'), 'Desde una obra se vuelve a todas las anotaciones');

// 4. Limpieza: sin la vista de lanzamientos duplicada ni restos de /estudio/preferencias en las migas.
assert(!/async function releases\(/.test(ui) && !/\breleases,/.test(ui), 'ui.js sin releases() (lo hace agenda.js)');
assert(!/async function pendingMap\(|async function quickView\(/.test(ui), 'Sin ayudantes que solo usaba releases()');
assert(!studio.includes("'/estudio/preferencias': 'PREFERENCIAS'"), 'Migas del Estudio sin la sección retirada');
assert(app.includes("if (p === '/estudio/preferencias') return studioRoute(m => m.prefs());"), 'La ruta vieja sigue redirigiendo');

console.log('QA navegación Fase 4: pie, 404 con salida, anotaciones juntas y limpieza OK');
