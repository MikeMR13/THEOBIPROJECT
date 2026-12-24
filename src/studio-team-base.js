// Datos comunes de Resumen y Obras: obras, capítulos, volúmenes y agenda del grupo.
// Capítulos y volúmenes llegan en una sola llamada (RPC studio_team_content) que
// comprueba el permiso una vez. Si la función aún no existe en la base se usan las
// consultas paginadas anteriores, así que el orden del despliegue no importa.
import { readPages } from './paging.js?v=1';

const REUSE_MS = 4000;
const missingRpc = e => ['PGRST202', '42883'].includes(e?.code);

export function createTeamBase({ sb, bounded, optional, errMsg, session, afterLoad }) {
  let cache = null, rpcReady = true;
  const invalidate = () => { cache = null; };

  async function pagedContent(ids) {
    const [chapters, volumes] = await Promise.all([
      bounded(readPages((from, to) => sb.from('chapters')
        .select('id,num,title,status,publish_at,updated_at,series_id,vol,review_status,stage,assigned_to')
        .in('series_id', ids).is('deleted_at', null).order('id').range(from, to), { size: 250 }), 14000),
      bounded(readPages((from, to) => sb.from('volumes')
        .select('id,series_id,deleted_at').in('series_id', ids)
        .order('id').range(from, to), { size: 250 }), 12000)
    ]);
    return { chapters: chapters.data || [], volumes: volumes.data || [] };
  }
  // null = la función no existe todavía. Cualquier otro fallo se informa: nunca
  // se convierte en un grupo sin capítulos.
  async function rpcContent(teamId) {
    if (!rpcReady) return null;
    const { data, error } = await bounded(sb.rpc('studio_team_content', { p_team: teamId }), 14000);
    if (missingRpc(error)) { rpcReady = false; return null; }
    if (error) throw new Error('No se pudieron recuperar los capítulos: ' + errMsg(error));
    if (!Array.isArray(data?.chapters) || !Array.isArray(data?.volumes))
      throw new Error('Respuesta incompleta al recuperar los capítulos');
    return data;
  }

  // onWorks recibe las obras en cuanto llegan, sin esperar los capítulos.
  function load(onWorks) {
    const { teamId, uid } = session();
    if (cache?.teamId === teamId && cache?.uid === uid && Date.now() < cache.expires) {
      if (onWorks) { if (cache.works) onWorks(cache.works); else cache.listeners.push(onWorks); }
      return cache.promise;
    }
    // Mientras la carga está en curso se comparte; al terminar se reutiliza 4 s.
    const entry = cache = { teamId, uid, expires: Infinity, promise: null, works: null,
      listeners: onWorks ? [onWorks] : [] };
    entry.promise = (async () => {
      const contentRequest = rpcContent(teamId);
      contentRequest.catch(() => {}); // se vuelve a lanzar abajo, al esperarla
      const { data: works, error } = await bounded(sb.from('series')
        .select('id,slug,title,short,synopsis,genres,cover_path,cover_thumb_path,translation_status,published,views,theme')
        .eq('team_id', teamId).is('archived_at', null).order('title'));
      if (error) throw new Error('No se pudieron recuperar las obras: ' + errMsg(error));
      const now = session();
      if (now.teamId !== teamId || now.uid !== uid) throw new Error('Equipo cambiado');
      entry.works = works || [];
      for (const listener of entry.listeners.splice(0)) {
        try { listener(entry.works); } catch (e) { console.warn('Vista previa Obras', e); }
      }
      const ids = entry.works.map(w => w.id);
      if (!ids.length) return { works: [], chs: [], sched: [], scheduleOk: true };
      const scheduleRequest = optional(sb.from('schedule').select('id,label,at,series_id')
        .in('series_id', ids).gte('at', new Date().toISOString()).order('at').limit(20),
        { data: [], error: { message: 'Programación no verificada' } }, 1250);
      const [content, schedule] = await Promise.all([
        contentRequest.then(data => data || pagedContent(ids)), scheduleRequest]);
      if (schedule?.error) console.warn('Programación del equipo', schedule.error);
      const bySeries = new Map(ids.map(id => [id, []]));
      for (const v of content.volumes) bySeries.get(v.series_id)?.push({ id: v.id, deleted_at: v.deleted_at });
      afterLoad?.(teamId);
      return { works: entry.works.map(w => ({ ...w, volumes: bySeries.get(w.id) })),
        chs: content.chapters.filter(c => bySeries.has(c.series_id)),
        sched: schedule?.data || [], scheduleOk: !schedule?.error };
    })();
    entry.promise.then(() => { entry.expires = Date.now() + REUSE_MS; },
      () => { if (cache === entry) cache = null; });
    return entry.promise;
  }
  return { load, invalidate };
}
