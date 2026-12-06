// Auditoría de organización · Fase 1 (sin backend ni navegador).
// Reglas de regreso tras «Entrar», marcado del menú de escritorio y cableado en app/admin/share.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { safeReturnPath } from '../src/nav-memory.js';
import { isDesktopCurrent } from '../src/mobile-navigation.js';

const read = f => readFileSync(f, 'utf8');
const app = read('src/app.js'), admin = read('src/admin.js'), share = read('src/share.js');
const chrome = read('src/site-chrome.js'), ui = read('src/ui.js');

// 1. Regreso seguro: solo rutas internas, nunca otro dominio ni pantallas de acceso.
for (const ok of ['/serie/obra-qa', '/leer/obra-qa/3', '/biblioteca?t=pendientes', '/estudio/obras', '/bibliotecario?s=usuarios'])
  assert.equal(safeReturnPath(ok), ok, 'Debe aceptar ' + ok);
for (const bad of ['/', '//evil.example', 'https://evil.example', '/entrar', '/registro?x=1', '/restablecer', '/elige-nombre',
  '/invitacion', 'javascript:alert(1)', '/serie/<x>', '/' + 'a'.repeat(400), null, 42])
  assert.equal(safeReturnPath(bad), '', 'Debe rechazar ' + String(bad).slice(0, 40));

// 2. Menú de escritorio marcado en páginas hijas.
const cases = [['/catalogo', '/serie/x', true], ['/catalogo', '/anotaciones/x', true], ['/catalogo', '/equipo/x', true],
  ['/biblioteca', '/descargas', true], ['/biblioteca', '/lista/00000000-0000-0000-0000-000000000000', true],
  ['/calendario', '/lanzamientos', true], ['/ranking', '/ranking', true], ['/', '/', true], ['/', '/catalogo', false],
  ['/biblioteca', '/buscar', false], ['/ranking', '/rankings', false], ['/biblioteca', '/bibliotecario', false], ['/catalogo', '/catalogos', false]];
for (const [href, path, want] of cases) assert.equal(isDesktopCurrent(href, path), want, href + ' en ' + path);
for (const [name, src] of [['site-chrome', chrome], ['ui', ui]])
  assert.match(src, /const current = isDesktopCurrent\(a\.getAttribute\('href'\), p\);/, name + ' debe usar la regla compartida');

// 3. Cableado en app.js.
assert.match(app, /import \{ createNavMemory \} from '\.\/nav-memory\.js\?v=1';/, 'app.js importa la memoria de navegación');
assert.match(app, /export function go\(path\)\{ navMemory\.beforeNavigate\(path\); history\.pushState/, 'go() guarda scroll y regreso antes de navegar');
assert.match(app, /navMemory\.restoreScroll\(backY, \(\) => seq === routeRenderSeq\)/, 'render() restaura el scroll solo si sigue vigente');
assert.match(app, /startsWith\('\/leer\/'\) \? 0 : navMemory\.savedScroll\(\)/, 'El lector conserva su propia posición');
assert.match(app, /go\(pendingInvite \? '\/invitacion' : navMemory\.takeReturn\(\) \|\| '\/'\)/, 'Entrar con correo vuelve a la página de origen; la invitación tiene prioridad');
assert.match(app, /if \(user && location\.pathname === '\/'\) \{ const back = navMemory\.takeReturn\(\)/, 'Google/Patreon vuelven a la página de origen');
assert.match(app, /const back = oauthReturn \|\| navMemory\.takeReturn\(\); oauthReturn = ''; go\(back \|\| '\/'\)/, 'Elegir nombre devuelve a la página de origen');
assert.match(app, /app\.focus\(\{ preventScroll: true \}\)/, 'El foco pasa al contenido nuevo');
assert.match(app, /'\/bibliotecario' \+ location\.search/, '/admin conserva la pestaña al redirigir');
assert.match(app, /document\.title='Mi biblioteca · '/, 'Mi biblioteca titula cada pestaña');

// 4. Mostrador: la pestaña vive en la URL.
assert.match(admin, /const tabFromUrl = \(\) =>/, 'Mostrador lee ?s=');
assert.match(admin, /history\.pushState\(history\.state, '', tabUrl\(next\)\)/, 'Mostrador guarda la pestaña en el historial');
assert.match(admin, /tab = tabFromUrl\(\); formDirty = false;\n    return panel\(me\);/, 'Recargar o Atrás abre la pestaña de la URL');
assert.match(admin, /document\.title = 'Mostrador · '/, 'Mostrador titula cada pestaña');
assert.equal((admin.match(/\['bitacora','Bitácora'\]/g) || []).length, 1, 'Una sola lista de pestañas');

// 5. Títulos de páginas privadas y respeto al título propio.
assert.match(share, /: privateTitle\(p\);/, 'headMeta usa títulos privados');
assert.match(share, /return document\.title \|\| BASE_TITLE;/, 'No borrar el título que fijó la página (Estudio, legales)');
for (const t of ["'/perfil': 'Mi carnet'", "'/descargas': 'Mis descargas'", "'/entrar': 'Entrar'"]) assert(share.includes(t), 'Falta título ' + t);
assert.match(ui, /document\.title = \(v \? 'Buscar: «'/, 'Buscar actualiza el título al escribir');

console.log('QA navegación Fase 1: regreso seguro, menú marcado, scroll, foco, Mostrador en URL y títulos OK');
