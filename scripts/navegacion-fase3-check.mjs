// Auditoría de organización · Fase 3 (sin backend ni navegador): reagrupar las secciones grandes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAIN_TABS } from '../src/mobile-navigation.js';

const read = f => readFileSync('src/' + f, 'utf8');
const app = read('app.js'), admin = read('admin.js'), ui = read('ui.js'), css = read('styles.css'), nav = read('mobile-navigation.js');

// 1. Mostrador: 16 secciones en 4 bloques, cada una exactamente una vez.
const groups = eval(admin.match(/const BB_GROUPS = (\[[\s\S]*?\]\]\]);/)[1]);
const tabs = eval(admin.match(/const BB_TABS = (\[\[.*?\]\]);/)[1]);
assert.deepEqual(groups.map(g => g[0]), ['General', 'Personas', 'Portada y contenido', 'Apariencia y difusión'], 'Bloques del Mostrador');
const keys = groups.flatMap(g => g[1]);
assert.equal(keys.length, 16, 'Las 16 secciones siguen en el Mostrador');
assert.deepEqual([...keys].sort(), tabs.map(t => t[0]).sort(), 'Ninguna sección perdida ni repetida');
assert.match(admin, /role="tablist"[^`]*\$\{BB_GROUPS\.map/, 'El tablist conserva el rol y agrupa por bloques');
assert.match(admin, /class="bb-tg" role="presentation"/, 'Los bloques no rompen la semántica de pestañas');
assert.match(admin, /@media\(min-width:761px\)\{\.bb \.bb-tabs\{flex-wrap:wrap;overflow-x:visible/, 'En escritorio los bloques se acomodan sin desplazamiento oculto');

// 2. Mi biblioteca: Estanterías (5 estados + propias) y Colecciones (Listas, Anotaciones, Historial).
assert.match(app, /const TABS = \[\['leyendo','Leyendo'\],\['pendientes','Pendientes'\],\['terminadas','Terminadas'\],\['enpausa','En pausa'\],\['abandonadas','Abandonadas'\],\['estanterias','Mis estanterías'\],\['listas','Listas'\],\['anotaciones','Anotaciones'\],\['historial','Historial'\]\];/, 'Pestañas de Mi biblioteca (Fase 4 añade Anotaciones)');
assert.match(app, /const NSHELF = 6;/, 'Seis pestañas en el bloque Estanterías');
assert.match(app, /aria-label="Colecciones"/, 'Segundo bloque: Colecciones');
assert(!/tab==='avisos'|tab==='offline'/.test(app), 'Sin pestañas duplicadas de avisos ni descargas');
assert.match(app, /if \(moved\) \{ history\.replaceState\(\{\}, '', moved\); return render\(\); \}/, 'Los enlaces viejos ?t=offline / ?t=avisos redirigen');
assert.match(app, /class="lb-download-shortcut" href="\/descargas"/, 'Mis descargas sigue destacado en Mi biblioteca');
assert.match(ui, /id="follow-alerts" href="\/preferencias\?s=avisos"\$\{following \? '' : ' hidden'\}>Ajustar avisos<\/a>/, 'Ficha: Ajustar avisos junto a Seguir');
assert.match(ui, /const alerts = \$\('#follow-alerts'\); if \(alerts\) alerts\.hidden = !following;/, 'Ajustar avisos aparece al seguir');

// 3. Barra móvil: «Cuenta» abre la hoja con el menú del avatar.
assert.deepEqual(MAIN_TABS.at(-1), ['/perfil', '人', 'Cuenta'], 'La barra móvil dice Cuenta');
assert.match(nav, /id="ob-tab-account" role="group" aria-label="Tu cuenta" hidden/, 'Hoja de cuenta accesible');
assert.match(nav, /if \(!menu \|\| !account\) return; \/\/ sin sesión/, 'Sin sesión, Cuenta lleva a Entrar');
assert.match(css, /\.ob-tab \.ob-tab-account>button\{/, 'Botones de la hoja con el mismo estilo');

// 4. «Seguir leyendo» en el celular: una vez por lectura y sesión, nunca en lectura, Estudio, Mostrador ni Biblioteca.
assert.match(app, /function mobileCont\(b, label = ''\)/, 'Aviso móvil de seguir leyendo');
assert.match(app, /leer\|estudio\|bibliotecario\|biblioteca\|descargas\|entrar/, 'Rutas donde no se muestra');
assert.match(app, /if \(seen === key\) return;/, 'No se repite ni se oculta a destiempo');
assert.match(app, /el\.obiT = setTimeout\(hide, 8000\)/, 'Se cierra solo');
assert.match(css, /\.ob-cont-m\{display:none\}\n@media\(max-width:760px\)\{/, 'Solo en celular');

console.log('QA navegación Fase 3: Mostrador en 4 bloques, Biblioteca en 2 bloques, Cuenta y Seguir leyendo OK');
