// Estudio · usabilidad (dic 2026): contrato estático de las 10 mejoras de presentación.
// No cambia funciones: comprueba que cada botón y permiso siga presente y que la presentación nueva exista.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const studio = readFileSync('src/studio.js', 'utf8');
const mod = readFileSync('src/studio-usability.js', 'utf8');
const js = studio + '\n' + mod;
const css = readFileSync('src/studio-usability.css', 'utf8');
// 1 · Barra del volumen: tres zonas con las mismas acciones y condiciones de permiso.
for (const k of ['wk-vz-c', 'wk-vz-p', 'wk-vz-m', 'data-addch', 'data-vedit', 'data-at', 'data-ann', 'data-sch', 'data-unsch', 'data-pub', 'data-hide', 'data-show', 'data-delvol', 'data-tab="descargas"', '/estudio/difusion?k=v'])
  assert(js.includes(k), 'Barra del volumen: falta ' + k);
assert(mod.includes("${can('delete') ? `<button class=\"lnk danger\" data-delvol"), 'Borrar volumen sigue sujeto al permiso delete');
assert(studio.includes('${volumeBarHTML({ v, s, nd, can, esc, toLocal, tzHint })}'), 'La ficha usa la barra del volumen en zonas');
// 2 · Filas: el título abre el editor y «Abrir en el editor» vive en «··· Más».
assert(js.includes('class="wk-tl" href="/estudio/editar/${c.id}"'), 'El título del capítulo debe enlazar al editor');
assert(js.includes('>Abrir en el editor</a>` : \'\'}${can(\'publish\') && c.status === \'draft\''), '«Abrir en el editor» va primero en el menú de la fila');
// 3 · Letra mínima de 12 px en el Estudio (excepciones: contador de avisos, numeración del original, ejes y miniaturas).
const allow = /s2-bell em|ed-orig p \.n|wk-vcp|st-axis|pf-pt small|s2-prelaunch-badge/;
for (const f of readdirSync('src').filter(f => /^studio.*\.css$/.test(f))) {
  for (const m of readFileSync('src/' + f, 'utf8').matchAll(/([^{}]+)\{([^{}]*)\}/g))
    if (/font(?:-size)?:[^;}]*\b(?:[0-9]|1[01])px/.test(m[2]) && !allow.test(m[1])) assert.fail(f + ': texto menor a 12 px en ' + m[1].trim());
}
assert(!/font-size:(?:[0-9]|1[01])px/.test(js), 'studio.js: estilos en línea menores a 12 px');
// 4 · Resumen: «Para hoy» con los mismos datos.
assert(js.includes('class="s2-today"') && js.includes('Todo al día: sin erratas ni borradores pendientes.'), 'Falta «Para hoy»');
// 5 · Acción rápida con texto honesto.
assert(js.includes('◷ Programar desde una obra →') && !js.includes('◷ Programar lanzamiento'), 'Renombrar «Programar lanzamiento»');
// 6 · Barra superior.
assert(js.includes('aria-keyshortcuts="/"') && js.includes('<kbd class="s2-kbd" aria-hidden="true">/</kbd>'), 'Atajo «/» visible');
assert(css.includes('.s2 .s2-tz{border-radius:999px'), 'Zona horaria como chip');
// 7 · Índice de «Datos de la obra».
assert(studio.includes('datosIndex(app);') && js.includes("'Secciones de la ficha'"), 'Falta índice de Datos');
// 8 · «Editar volumen» en bloques.
for (const h of ['Datos del volumen', 'Quién puede leerlo', 'Portada', 'Sitio del traductor']) assert(js.includes(`class="wk-blk wide${h === 'Datos del volumen' ? ' first' : ''}">${h}</h3>`), 'Bloque: ' + h);
// 9 · Esqueletos de carga accesibles y con movimiento reducido.
assert((studio.match(/skel\('/g) || []).length >= 10, 'Faltan esqueletos de carga');
assert(css.includes('@media(prefers-reduced-motion:reduce)'), 'Esqueletos sin preferencia de movimiento reducido');
// 10 · Flujo: iniciales junto al mismo selector.
assert(js.includes('class="tb-asg"') && js.includes('data-asg="${c.id}" aria-label="Asignar"'), 'Asignación con iniciales');
assert(js.includes("link.href = '/studio-usability.css?v=1'"), 'Hoja de usabilidad no cargada');
console.log('Estudio usabilidad: 10 mejoras de presentación OK');
