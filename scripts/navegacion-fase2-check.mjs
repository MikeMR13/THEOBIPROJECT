// Auditoría de organización · Fase 2 (sin backend): un nombre para cada cosa.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync('src/' + f, 'utf8');
const has = (f, text, msg) => assert(read(f).includes(text), msg + ' (' + f + ')');
const lacks = (f, text, msg) => assert(!read(f).includes(text), msg + ' (' + f + ')');

// Cuenta: carnet y grupo.
has('app.js', '<a href="/perfil">Mi carnet</a>', 'Menú de cuenta: Mi carnet');
has('app.js', '<a href="/mi-equipo">Mi grupo</a>', 'Menú de cuenta: Mi grupo');
has('profile.js', "['perfil', 'Editar carnet']", 'Preferencias: Editar carnet');
lacks('app.js', 'Perfil grupal', 'Ya no se usa «Perfil grupal»');
has('share.js', "'/perfil': 'Mi carnet'", 'Título del navegador: Mi carnet');

// Estudio: secciones con nombres que dicen qué hacen.
for (const label of ["'Anuncios en la página'", "'Difusión externa'", "'Compra y archivos'", "'Página pública'", "'Miembros y permisos'"])
  has('studio.js', "'," + label + ']', 'Menú del Estudio: ' + label);
has('studio.js', "['avisos', 'Novedades']", 'Ficha del Estudio: Novedades (etiqueta y estreno)');
has('studio.js', "['descargas', 'Compra y archivos']", 'Ficha del Estudio: Compra y archivos');
has('studio.js', 'Para avisar en Discord o Telegram usa <a href="/estudio/difusion">Difusión externa</a>', 'Anuncios explica la diferencia con Difusión');
has('studio.js', 'Para lo que se muestra dentro de El Obi usa <a href="/estudio/anuncios">Anuncios en la página</a>', 'Difusión explica la diferencia con Anuncios');
lacks('studio.js', "'Página del equipo'", 'Sin «Página del equipo» en menú ni títulos');

// Mostrador: Portada en lugar de «Inicio».
has('admin.js', "['inicio','Portada'],['metricas','Métricas de portada']", 'Mostrador: Portada y Métricas de portada');

// «Mis descargas» sigue siendo SOLO lectura sin conexión: Compra y archivos es lo del grupo.
lacks('studio.js', "'落','Descargas'", 'El Estudio ya no llama «Descargas» a la compra');

// Calendario en vez de «Lanzamientos» en textos de ayuda.
for (const f of ['admin.js', 'editorial-announcements.js', 'studio.js']) assert(!/en (?:Inicio y )?Lanzamientos\b|Catálogo, Lanzamientos/.test(read(f)), 'Usar «Calendario»: ' + f);

// Menú estático igual al definitivo (sin saltos al cargar).
const html = read('index.html'), chrome = read('site-chrome.js');
const order = s => [...s.matchAll(/(?:href="|\[')(\/(?:catalogo|biblioteca|calendario|ranking|apoyar)?)(?:"|')/g)].map(m => m[1]).filter((v, i, a) => a.indexOf(v) === i);
assert.deepEqual(order(html.match(/<nav>[\s\S]*?<\/nav>/)[0]), ['/', '/catalogo', '/biblioteca', '/calendario', '/ranking', '/apoyar'], 'index.html: orden del menú');
assert.match(chrome, /\['\/','Inicio'\],\['\/catalogo','Catálogo'\],\['\/biblioteca','Mi biblioteca'\],\['\/calendario','Calendario'\],\['\/ranking','Ranking'\]/, 'site-chrome conserva el mismo orden');

// Textos públicos: «grupo traductor / grupo», nunca «equipo» visible.
// (Rutas /equipo/, parámetros ?equipo= y claves internas no cuentan; Estudio, Mostrador y legales quedan fuera.)
const WORD = /(?<![\w/'"=?&.\-])(Equipos|Equipo|equipos|equipo)(?![\w/=\-:])|(?<=['"])(Equipos|Equipo)(?=['"])/;
const PUBLIC = ['ui.js', 'teampage.js', 'agenda.js', 'reader.js', 'reader-extras.js', 'home-featured.js', 'profile.js', 'share.js'];
for (const f of PUBLIC) read(f).split('\n').forEach((line, i) => {
  if (line.trim().startsWith('//') || line.includes('equipo compartido')) return;
  assert(!WORD.test(line), 'Texto público con «equipo» en ' + f + ':' + (i + 1) + ' → ' + line.trim().slice(0, 120));
});

console.log('QA navegación Fase 2: carnet, grupo, Estudio, Mostrador, Calendario, menú estático y «grupo traductor» OK');
