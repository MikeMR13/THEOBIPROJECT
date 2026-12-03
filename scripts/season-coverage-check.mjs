// Cobertura de temas de temporada (sin backend, gratis en GitHub Actions).
// Falla si una festividad activada queda sin ningún día visible, si el acento del lector
// no es legible en fondos claros o si faltan fechas lunares del año en curso.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEASONS, activeSeason, coSeasons, easter } from '../src/anim.js';
import { legibleText } from '../src/teampage.js';
import { seasonPeriods } from '../src/season-periods.js';
import { describeAdminSeasons } from '../src/season-admin-view.js';

const auto = Object.keys(SEASONS), y0 = Math.max(2026, new Date().getFullYear());
const LUNAR = ['seollal', 'chuseok', 'tsukimi', 'dano', 'buda'];
for (const hemi of ['norte', 'sur']) for (let Y = y0; Y <= y0 + 3; Y++) {
  const seen = new Set(), S = { auto, hemi };
  for (let d = new Date(Y, 0, 1, 12); d.getFullYear() === Y; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12)) {
    const k = activeSeason(S, d); if (!k) continue; seen.add(k); coSeasons(S, k, d).forEach(c => seen.add(c));
  }
  for (const p of seasonPeriods(SEASONS, `${Y}-01-01`, `${Y}-12-31`, { hemi }))
    if (p.start.startsWith(String(Y))) assert(seen.has(p.key), `${p.label} ${Y} (${hemi}) nunca se muestra: revisa ventanas y prioridad`);
}
// Tsukimi y Chuseok caen la misma noche: se muestran juntas.
assert.deepEqual(coSeasons({ auto }, 'tsukimi', new Date(2026, 8, 25, 12)), ['chuseok'], 'Tsukimi y Chuseok comparten el día');
assert.equal(activeSeason({ auto }, new Date(2029, 1, 13, 12)), 'valentin');
assert.deepEqual(coSeasons({ auto }, 'valentin', new Date(2029, 1, 13, 12)), ['seollal'], 'Seollal 2029 se muestra junto a San Valentín');
assert.deepEqual(coSeasons({ auto, manual: 'navidad' }, 'navidad', new Date(2026, 8, 25, 12)), [], 'Con tema manual no hay festividades compartidas');
const adm = describeAdminSeasons({ auto, today: '2026-09-25' }), by = k => adm.find(x => x.key === k);
assert.equal(by('tsukimi').state, 'applied'); assert.equal(by('chuseok').state, 'shared', 'El Mostrador marca Chuseok como compartida');
assert.deepEqual(by('tsukimi').sharedWith, ['Chuseok']);
// Pascua calculada y fechas lunares de respaldo del año en curso.
assert.deepEqual([2026, 2027, 2028, 2029, 2030, 2038].map(easter), ['04-05', '03-28', '04-16', '04-01', '04-21', '04-25'], 'Computus de Pascua');
for (let Y = y0; Y <= y0 + 10; Y++) assert(SEASONS.pascua.d.years[Y], `Pascua ${Y} sin fecha`);
for (const k of LUNAR) {
  assert(SEASONS[k].d.years[new Date().getFullYear()] || new Date().getFullYear() < 2026, `Falta la fecha de respaldo de ${k} para este año en anim.js`);
  if (!SEASONS[k].d.years[new Date().getFullYear() + 1]) console.warn(`Aviso: ${k} no tiene fecha de respaldo para el año próximo; depende de season-sync.`);
}
// Acento del lector legible (AA) sobre todos sus fondos.
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
for (const bg of ['#fbf8f1', '#f1e5cb', '#1a140d', '#000000', '#0d0c0a']) for (const [k, s] of Object.entries(SEASONS))
  assert(cr(legibleText(s.ac, bg), bg) >= 4.49, `Acento de ${s.l} ilegible sobre ${bg}`);
const src = readFileSync('src/season.js', 'utf8');
for (const marker of ["readerAccent(s.ac)", "gId = k + ':'", 'platformCo(k)', "'tsukimi+chuseok'", '.rd[data-sea-ink]', 'obi-sea-next'])
  assert(src.includes(marker), 'Falta en season.js: ' + marker);
assert(readFileSync('src/admin.js', 'utf8').includes('id="sea-pd"'), 'Falta el simulador de fecha en el Mostrador');
console.log(`✓ Temporadas ${y0}–${y0 + 3}: todas visibles, compartidas, Pascua calculada y acento del lector AA`);
