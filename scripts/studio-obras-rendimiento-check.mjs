// Estudio · Obras: una sola llamada para capítulos y volúmenes, respaldo sin la RPC,
// errores visibles, caché que no caduca a mitad de la carga y tarjetas antes que conteos.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTeamBase } from '../src/studio-team-base.js';
import { createStudioWorkCard, createPrelaunchMetricsPanel } from '../src/studio-works-view.js';

const WORKS = [{ id: 's1', title: 'A' }, { id: 's2', title: 'B' }];
const CH = Array.from({ length: 600 }, (_, i) => ({ id: 'c' + i, series_id: i % 2 ? 's1' : 's2', status: 'published' }));
const VOL = [{ id: 'v1', series_id: 's1', deleted_at: null }];
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
function make({ rpc, works = { data: WORKS, error: null } } = {}) {
  const log = [], who = { teamId: 't', uid: 'u' };
  const sb = {
    rpc: (name, args) => { log.push('rpc:' + name + ':' + args.p_team); return rpc(); },
    from: table => { log.push(table); const q = {};
      for (const k of ['select', 'eq', 'is', 'in', 'gte', 'order', 'limit']) q[k] = () => q;
      q.range = async (a, b) => ({ data: (table === 'chapters' ? CH : VOL).slice(a, b + 1), error: null });
      q.then = (ok, no) => Promise.resolve(table === 'series' ? works : { data: [], error: null }).then(ok, no);
      return q; } };
  const base = createTeamBase({ sb, bounded: p => Promise.resolve(p), optional: p => Promise.resolve(p),
    errMsg: e => e.message, session: () => ({ ...who }) });
  return { base, log, who };
}
const good = async () => ({ data: { chapters: CH, volumes: VOL }, error: null });

// 1) Una sola llamada, sin páginas de capítulos.
{
  const { base, log } = make({ rpc: good });
  const r = await base.load();
  assert.equal(r.chs.length, 600);
  assert.deepEqual(r.works.map(w => w.volumes.length), [1, 0]);
  assert.deepEqual(log.sort(), ['rpc:studio_team_content:t', 'schedule', 'series']);
}
// 2) Sin la migración: mismos datos con las consultas anteriores, sin insistir en la RPC.
{
  const { base, log } = make({ rpc: async () => ({ data: null, error: { code: 'PGRST202', message: 'no existe' } }) });
  assert.equal((await base.load()).chs.length, 600);
  assert.equal(log.filter(x => x === 'chapters').length, 3);
  base.invalidate(); await base.load();
  assert.equal(log.filter(x => x.startsWith('rpc')).length, 1);
}
// 3) Un fallo real se informa: nunca parece un grupo vacío ni se esconde tras otra consulta.
{
  const { base, log } = make({ rpc: async () => ({ data: null, error: { code: '42501', message: 'forbidden' } }) });
  await assert.rejects(base.load(), /No se pudieron recuperar los capítulos/);
  assert(!log.includes('chapters'));
  await assert.rejects(make({ rpc: async () => ({ data: null, error: null }) }).base.load(), /incompleta/);
  await assert.rejects(make({ rpc: good, works: { data: null, error: { message: 'x' } } }).base.load(), /No se pudieron recuperar las obras/);
}
// 4) Las obras se entregan antes que los capítulos y la carga en curso se comparte.
{
  let free; const { base, log } = make({ rpc: () => new Promise(r => { free = () => good().then(r); }) });
  let early = null, late = null;
  const p = base.load(w => { early = w; });
  await tick(5);
  assert.equal(early?.length, 2, 'Las obras no deben esperar a los capítulos');
  assert.equal(base.load(w => { late = w; }), p, 'Dos entradas seguidas comparten la carga');
  assert.equal(late?.length, 2);
  free(); await p;
  assert.equal(log.filter(x => x === 'series').length, 1);
}
// 5) Cambiar de equipo durante la carga descarta el resultado y no mezcla la caché.
{
  const { base, who } = make({ rpc: good });
  const p = base.load(); who.teamId = 'otro';
  await assert.rejects(p, /Equipo cambiado/);
}
// 6) Con los conteos pendientes la tarjeta no inventa ceros ni avisos.
{
  const work = { id: 'a"b', slug: 'x', title: 'X', published: true, translation_status: 'active' };
  const card = counts => createStudioWorkCard({ chs: [], sched: [], counts, TLS: { active: ['En traducción', '#fff'] },
    wcolor: () => '#fff', esc: v => String(v ?? '').replace(/"/g, '&quot;'), media: v => v, until: () => '', ago: () => '', can: () => false })(work, { attention: true });
  assert.match(card('loading'), /Contando…/); assert.match(card('loading'), /<dt>BORRADORES<\/dt><dd>…<\/dd>/);
  assert.doesNotMatch(card('loading'), /Necesita atención|0 cap\./);
  assert.match(card('error'), /Sin conteo/); assert.doesNotMatch(card('error'), /Necesita atención/);
  assert.match(card('ready'), /0 vol\. · 0 cap\./); assert.match(card('ready'), /Necesita atención/);
  assert.match(createPrelaunchMetricsPanel(new Set(['a']), { loading: true }), /Cargando métricas/);
}
// 7) La función comprueba el permiso del grupo y no es pública.
{
  const sql = readFileSync('supabase/migrations/20261224_estudio_obras_rendimiento.sql', 'utf8');
  for (const re of [/security definer set search_path = ''/, /not coalesce\(private\.in_team\(p_team\), false\)/, /errcode = '42501'/,
    /revoke all on function public\.studio_team_content\(uuid\) from public, anon;/, /to authenticated;/]) assert.match(sql, re);
  assert.doesNotMatch(sql, /c\.body/, 'No enviar el texto de los capítulos');
}
console.log('✓ Estudio Obras: una llamada, respaldo, errores visibles y tarjetas antes que conteos');
