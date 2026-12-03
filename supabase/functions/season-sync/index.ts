// Copia versionada de la Edge Function desplegada (season-sync v6, 2026-10-16). Desplegar con: supabase functions deploy season-sync
// Sincroniza las fechas lunares de las temporadas (Calendarific) y calcula Pascua. Idempotente: solo pide a Calendarific los años que faltan.
import { createClient } from 'jsr:@supabase/supabase-js@2';
const KEY = Deno.env.get('CALENDARIFIC_KEY');
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const W: Record<string, [number, number, string]> = { seollal: [1, 1, 'Seollal'], chuseok: [1, 1, 'Chuseok'], tsukimi: [2, 1, 'Tsukimi'], dano: [1, 0, 'Dano'], buda: [3, 0, 'Día de Buda'], pascua: [3, 1, 'Pascua'] };
const pad = (n: number) => String(n).padStart(2, '0');
function easter(y: number){ const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return `${y}-${pad(mo)}-${pad(da)}`; }
const shift = (iso: string, n: number) => { const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
type H = { name: string; date: { iso: string } };
async function holidays(country: string, y: number){
  const r = await fetch(`https://calendarific.com/api/v2/holidays?api_key=${KEY}&country=${country}&year=${y}`);
  const j = await r.json();
  if (j?.meta?.code !== 200) throw new Error(j?.meta?.error_detail || ('Calendarific respondió ' + r.status));
  return (j.response?.holidays || []) as H[];
}
// El día principal: el que se llama exactamente así; si no, el que no dice «Holiday» / «Day off»; si no, el del medio del puente.
function main(list: H[], re: RegExp){
  const c = list.filter(h => re.test(h.name)); if (!c.length) return null;
  const iso = (h: H) => h.date.iso.slice(0, 10);
  const core = c.filter(h => !/holiday|day off|substitute|eve/i.test(h.name));
  if (core.length) return iso(core[0]);
  const ds = [...new Set(c.map(iso))].sort(); return ds.length >= 3 ? ds[Math.floor(ds.length / 2)] : null;
}
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'Usa POST' }, 405);
  const out: Record<string, unknown> = {}; let ok = true;
  try {
    const body = await req.json().catch(() => ({}));
    const y0 = new Date().getUTCFullYear(), years = Array.from({ length: Math.min(6, Math.max(1, +body.years || 4)) }, (_, i) => y0 + i);
    for (const y of years) {
      const { data: have } = await sb.from('season_calendar').select('key,source').in('key', Object.keys(W)).gte('starts', `${y - 1}-12-01`).lte('starts', `${y}-12-31`);
      const got = new Set((have || []).filter(r => r.source === 'calendarific' || r.source === 'computus').map(r => r.key));
      const days: Record<string, string | null> = { pascua: easter(y) }, src: Record<string, string> = { pascua: 'computus' };
      const needApi = ['seollal', 'chuseok', 'buda'].some(k => !got.has(k)) && !body.dry;
      const res: Record<string, string> = {};
      if (needApi) {
        if (!KEY) throw new Error('Falta el secreto CALENDARIFIC_KEY');
        const kr = await holidays('KR', y);
        days.seollal = main(kr, /seollal|lunar new year/i);
        days.chuseok = main(kr, /chuseok|harvest moon/i);
        days.buda = main(kr, /buddha/i);
        days.dano = main(kr, /dano/i);
        days.tsukimi = days.chuseok;
        for (const k of ['seollal', 'chuseok', 'buda', 'dano', 'tsukimi']) if (days[k]) src[k] = 'calendarific';
        if (!days.seollal) res.seollal_nombres = kr.filter(h => /seol|lunar/i.test(h.name)).map(h => h.name + ' ' + h.date.iso.slice(0, 10)).join(' | ') || 'ninguno';
      }
      for (const [k, d] of Object.entries(days)) {
        if (!d) { res[k] = got.has(k) ? 'ya estaba' : 'sin dato · se conserva la fecha anterior'; continue; }
        if (got.has(k) && k !== 'pascua') { res[k] = 'ya estaba'; continue; }
        const [before, , label] = W[k];
        await sb.from('season_calendar').delete().eq('key', k).is('hemi', null).gte('starts', `${y - 1}-12-01`).lte('starts', `${y}-12-31`);
        const { error } = await sb.from('season_calendar').insert({ key: k, label, starts: shift(d, -before), day: d, hemi: null, source: src[k] || 'calendarific' });
        res[k] = error ? 'error: ' + error.message : d;
      }
      out[y] = res;
    }
  } catch (e) { ok = false; out.error = String((e as Error).message || e); }
  await sb.from('season_sync_log').insert({ ok, detail: out });
  return json({ ok, ...out }, ok ? 200 : 500);
});
