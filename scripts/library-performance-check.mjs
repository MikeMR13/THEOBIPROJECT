// Rendimiento de Mi biblioteca: RPC de una sola llamada con respaldo a las consultas anteriores,
// portadas en miniatura, créditos en paralelo y búsqueda sin repintar en cada tecla.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readPages } from '../src/paging.js';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const start = app.indexOf('// Mi biblioteca usa RPC de una sola llamada');
const end = app.indexOf('let librarySeq = 0;');
assert(start > 0 && end > start, 'Faltan los cargadores de Mi biblioteca');
const helpers = app.slice(start, end);

// Ejecuta los cargadores reales contra un cliente simulado de Supabase.
const make = sb => new Function('sb', 'readPages', helpers + '\nreturn { loadLibraryReadRows, loadLibraryChapters, state: () => libraryRpcReady };')(sb, readPages);
const query = log => {
  const q = { calls: [] };
  const chain = new Proxy({}, { get: (_, k) => k === 'then' ? undefined : (...a) => { q.calls.push([k, ...a]); return k === 'range' ? Promise.resolve({ data: log.rows(q), error: null }) : chain; } });
  return chain;
};

// 1) Con las RPC: una llamada por dato, formato idéntico al de las consultas anteriores.
{
  const calls = [];
  const sb = { rpc: async (name, args) => { calls.push(name);
    if (name === 'library_read_chapters') return { data: [{ chapter_id: 'c1', read_at: '2026-12-01T00:00:00Z', series_id: 's1' }], error: null };
    return { data: [{ id: 'c1', num: 1, series_id: 's1', status: 'published', publish_at: null }], error: null }; },
    from: () => { throw new Error('No debe usar las consultas con RLS si la RPC existe'); } };
  const L = make(sb);
  const read = await L.loadLibraryReadRows('u1');
  assert.deepEqual(read.data, [{ chapter_id: 'c1', read_at: '2026-12-01T00:00:00Z', chapters: { series_id: 's1', deleted_at: null } }]);
  const chs = await L.loadLibraryChapters(['s1'], [['s1']]);
  assert.deepEqual(chs, [{ id: 'c1', num: 1, series_id: 's1', status: 'published', publish_at: null, deleted_at: null }]);
  assert.deepEqual(calls, ['library_read_chapters', 'library_chapters']);
  assert.equal(L.state(), true);
}

// 2) Sin la migración: usa las consultas anteriores y no vuelve a intentar la RPC.
{
  const rpcCalls = [], fromCalls = [];
  const sb = { rpc: async name => { rpcCalls.push(name); return { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }; },
    from: table => { fromCalls.push(table); return query({ rows: () => table === 'read_chapters'
      ? [{ chapter_id: 'c9', read_at: null, chapters: { series_id: 's9', deleted_at: null } }]
      : [{ id: 'c9', series_id: 's9', status: 'published', deleted_at: null }] }); } };
  const L = make(sb);
  assert.equal((await L.loadLibraryReadRows('u1')).data[0].chapters.series_id, 's9');
  assert.equal((await L.loadLibraryChapters(['s9'], [['s9']]))[0].id, 'c9');
  assert.deepEqual(rpcCalls, ['library_read_chapters'], 'Si falta la RPC, no insistir en cada carga');
  assert.deepEqual(fromCalls, ['read_chapters', 'chapters']);
  assert.equal(L.state(), false);
}

// 3) Un error real (red, tiempo) se informa: nunca se convierte en una biblioteca vacía.
{
  const sb = { rpc: async () => ({ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }),
    from: () => { throw new Error('No debe ocultar el error con otra consulta'); } };
  await assert.rejects(() => make(sb).loadLibraryReadRows('u1'), e => e?.code === '57014');
  const empty = { rpc: async () => ({ data: null, error: null }), from: () => { throw new Error('x'); } };
  await assert.rejects(() => make(empty).loadLibraryChapters(['s'], [['s']]), /incompleta/);
}

// 4) Contratos del código de la vista.
for (const [snippet, why] of [
  ["const path = w.s.cover_thumb_path || w.s.cover_path;", 'Estantes: miniatura primero'],
  ["const latestCoverPath = latest?.s?.cover_thumb_path || latest?.s?.cover_path;", 'Reanudar: miniatura primero'],
  ["const path=w.s.cover_thumb_path || w.s.cover_path;", 'Tarjetas: miniatura primero'],
  ['const accountReady = bounded(meReady);', 'La cuenta se verifica en paralelo con las lecturas'],
  ['loadLibraryReadRows(uid),', 'Lecturas con RPC'],
  ['offlineIndex=readOfflineIndex();', 'Índice de descargas leído una vez por repintado'],
  ['saved:offlineIndex', 'Botones de descarga reutilizan el índice'],
  ['typing=setTimeout(', 'La búsqueda espera a que se deje de teclear']
]) assert(app.includes(snippet), why + ': ' + snippet);
// Fase 3 de navegación (dic 2026): la lista de obras seguidas con «Dejar de seguir» vive solo en
// Preferencias › Avisos; Mi biblioteca ya no la duplica.
assert(readFileSync('src/profile.js','utf8').includes("app.querySelectorAll('[data-unf]')"), 'Dejar de seguir sigue disponible en Preferencias › Avisos');
assert(!/w\.s\.cover_path \|\| w\.s\.cover_thumb_path|latest\?\.s\?\.cover_path \|\| /.test(app), 'Ninguna portada de la biblioteca debe usar el original primero');
assert(!/await bounded\(meReady\);\s*\/\/ preferencias/.test(app), 'No esperar la cuenta antes de pedir las lecturas');

const sql = readFileSync(new URL('../supabase/migrations/20261203_biblioteca_rendimiento.sql', import.meta.url), 'utf8');
for (const s of ['security definer', "set search_path = ''", 'auth.uid() is not null', 'rc.user_id = auth.uid()',
  'revoke all on function public.library_chapters(uuid[]) from public, anon;', 'grant execute on function public.library_read_chapters() to authenticated;',
  'returns jsonb', 'private.in_team(s.team_id)', 'private.volume_open(v.id)', 'private.access_ok(g.team_id, ch.access'])
  assert(sql.includes(s), 'Migración: ' + s);
console.log('✓ Biblioteca rápida: RPC con respaldo, errores visibles, miniaturas, cuenta en paralelo, búsqueda y descargas');
