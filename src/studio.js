import { createNewWork } from './studio-new-work.js?v=1';
import { skel, datosIndex, studioTodayHTML, volumeBarHTML } from './studio-usability.js?v=1';
import { parseVolumeNumber, nextVolumeNumber } from './volume-number.js';
import { confirmObi, noticeObi, inputObi } from './obi-dialog.js';
import { STUDIO_TEAM_PERMS } from './studio-team-permissions.js?v=1';
import { previewShareLink, resetTeamSession } from './studio-preview-share.js?v=1';
import { initCollaborationTeamPicker, collaborationInviteError, COLLABORATION_STATUS } from './studio-collaboration-picker.js?v=2';
import { seriesPublicationHTML, bindSeriesPublication } from './studio-series-publication.js?v=2';
import { bindSeriesSeo } from './studio-seo.js?v=2';
import { dailyViewsScale, viewsColumnMeaning, reviewCountsForWorks } from './studio-stats-display.js';
import { paintProfileVisitStats } from './studio-profile-visits.js?v=1';
import { editorialChapterLabel } from './editorial-public-labels.js';
import { cleanSeo } from './seo-settings.js?v=1';
import { SECTION_TYPES } from './section-types.js?v=1';
import { mountTeamReaderDefaults } from './studio-reader-defaults.js?v=1';
import { askEditorialAnnouncement, saveEditorialRecord, chooseActiveEditorial } from './editorial-announcements.js?v=1';
import { WORK_GENRES, WORK_DEMOGRAPHICS, createWorkData, renderWorkFields, bindWorkFields, workPayload } from './studio-work-fields.js?v=5';
import { loadRelatedWorks, saveWorkWithRelations } from './studio-related-works.js?v=5';
import { mountWorkRelationsEditor } from './studio-related-editor.js?v=2';
import { bindVolumeCoverGallery } from './volume-cover-gallery.js?v=1';
import { mountSeriesCoverEditor, uploadSeriesCover } from './series-cover-editor.js?v=3';
import { optimizeStudioCover } from './studio-cover-image.js?v=1';
import { selectStudioWorks, importWorkUrl } from './studio-works-utils.js?v=2';
import { loadPublicUpcoming } from './prelaunch-discovery.js?v=1';
import { loadTeamPrelaunchMetrics } from './prelaunch-metrics.js?v=1';
import { loadTeamPrelaunchViews } from './prelaunch-views.js?v=1';
import { renderPrelaunchInterestFunnel } from './prelaunch-funnel.js?v=1';
import { createStudioWorksToolbar, createStudioWorkCard, createPrelaunchMetricsPanel, bindStudioWorksControls } from './studio-works-view.js?v=5';
document.addEventListener('click', e => { const i = e.target.closest?.('input[type=date],input[type=datetime-local]'); if (i && !i.disabled && !i.readOnly) try { i.showPicker(); } catch {} });
const LIMITS = { file: 80 * 1024 * 1024, entries: 15000, unzipped: 300 * 1024 * 1024, image: 8 * 1024 * 1024 };
const ACTIONS = [['view','Ver'],['edit','Editar'],['create','Crear'],['import','Importar'],['publish','Publicar'],['schedule','Programar'],['delete','Borrar'],['review','Revisar']];
const ROLES = [['owner','Propietario'],['admin','Administrador'],['translator','Traductor'],['editor','Editor'],['proofreader','Corrector'],['collaborator','Colaborador']];
const STG = { traduciendo: ['Traduciendo', 25, '#f2c230'], correccion: ['En corrección', 60, '#8cc3f2'], listo: ['Listo', 90, '#a9d18e'] };
const SEC = SECTION_TYPES;
const BT = [['paragraph','Párrafo'],['heading','Título'],['quote','Cita'],['note','Nota del traductor'],['image','Ilustración'],['separator','Separador'],['ruby','Furigana']];

export function createStudio(ctx){
  const { sb, app, $, esc, toast, go, getUser, getMe, url } = ctx;
  const PUB = `${url}/storage/v1/object/public/obi-media/`;
  const media = p => p ? (/^(https?|data|blob):/.test(p) ? p : PUB + encodeURI(p)) : '';
  const pathOf = u => u && u.startsWith(PUB) ? decodeURI(u.slice(PUB.length)) : null;
  const T = { userId: null, teams: [], team: null, perms: {}, works: null };
  const can = a => !!T.perms[a];
  const studioBounded = (work, ms = 12000) => Promise.race([
    Promise.resolve(work),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Estudio tardó demasiado en recuperar los datos.')), ms))
  ]);
  const studioOptional = (work, fallback, ms = 850) => Promise.race([
    Promise.resolve(work).catch(error => { console.warn('Estudio: dato secundario', error); return fallback; }),
    new Promise(resolve => setTimeout(() => resolve(fallback), ms))
  ]);
  const studioLive = (path, teamId, userId) =>
    location.pathname === path && T.team?.id === teamId && getUser()?.id === userId;
  let teamBaseCache = null;
  const invalidateTeamBase = () => { teamBaseCache = null; };
  const TZS = [['America/Mexico_City','Ciudad de México'],['America/Monterrey','Monterrey'],['America/Tijuana','Tijuana'],['America/Bogota','Bogotá'],['America/Lima','Lima'],['America/Caracas','Caracas'],['America/Santiago','Santiago de Chile'],['America/Argentina/Buenos_Aires','Buenos Aires'],['America/Montevideo','Montevideo'],['America/Guatemala','Centroamérica'],['America/Santo_Domingo','Santo Domingo'],['America/New_York','Nueva York · Miami'],['America/Los_Angeles','Los Ángeles'],['Europe/Madrid','Madrid'],['Asia/Tokyo','Tokio'],['UTC','UTC']];
  const devTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const tzPick = () => localStorage.getItem('obi-tz-pick') || (localStorage.getItem('obi-tz-mode') === 'team' ? 'team' : 'device');
  const tz = () => { const k = tzPick(); return k === 'team' ? (T.tz || devTz()) : k === 'device' ? devTz() : k; };
  const tzOff = (d, z) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d); const g = k => +p.find(x => x.type === k).value; return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - Math.floor(d.getTime() / 1000) * 1000; };
  const fromLocal = v => { if (!v) return null; const [D, H] = v.split('T'), [y, m, d] = D.split('-').map(Number), [h, mi] = (H || '00:00').split(':').map(Number), g = Date.UTC(y, m - 1, d, h, mi); let ts = g - tzOff(new Date(g), tz()); ts = g - tzOff(new Date(ts), tz()); return new Date(ts).toISOString(); };
  const toLocal = iso => { const d = new Date(iso); return new Date(d.getTime() + tzOff(d, tz())).toISOString().slice(0, 16); };
  const fmtTz = (d, o) => new Date(d).toLocaleString('es-MX', { ...(o || { dateStyle: 'medium', timeStyle: 'short' }), timeZone: tz() });
  const tzLabel = z => (TZS.find(x => x[0] === z) || [, z.split('/').pop().replace(/_/g, ' ')])[1];
  const tzName = () => tzLabel(tz());
  const tzHint = () => {
    const team = T.tz && T.tz !== devTz(), onTeam = tz() !== devTz();
    return `<span class="mono tz-h">${onTeam ? 'hora del equipo' : 'tu hora'} · ${esc(tzName())}${team ? ` <button type="button" class="lnk" data-tzswap title="Cambia la zona con la que se interpretan y muestran las fechas">usar ${onTeam ? 'la de tu dispositivo' : 'la del equipo (' + esc(tzLabel(T.tz)) + ')'}</button>` : ''}</span>`;
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-tzswap]'); if (!b) return; e.preventDefault();
    localStorage.setItem('obi-tz-pick', tz() === devTz() ? 'team' : 'device');
    document.querySelectorAll('.tz-h').forEach(s => { s.outerHTML = tzHint(); }); const sel = document.getElementById('st-tz'); if (sel) sel.value = tzPick();
    toast('Las fechas que programes se tomarán en ' + (tz() === devTz() ? 'la hora de tu dispositivo' : 'la hora del equipo') + ' (' + tzName() + ')'); });
  const busy = async (btn, fn) => { if (btn?.disabled) return; if (btn) { btn.disabled = true; btn.dataset.l = btn.textContent; btn.textContent = 'Un momento…'; } try { return await fn(); } catch (e) { toast(e.hint || e.message || 'Error'); } finally { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.l; } } };
  const ROLE_L = { owner: 'Propietario', admin: 'Administrador', translator: 'Traductor', editor: 'Editor', proofreader: 'Corrector', collaborator: 'Colaborador' };
  const NAV = [['/estudio','総','Resumen'],['/estudio/anuncios','告','Anuncios en la página'],['/estudio/obras','作','Obras'],['/estudio/glosario','語','Glosario'],['/estudio/importar','入','Importar'],['/estudio/multimedia','画','Multimedia'],['/estudio/flujo','流','Flujo de trabajo'],['/estudio/comunidad','評','Comunidad'],['/estudio/difusion','拡','Difusión externa'],['/estudio/estadisticas','統','Estadísticas'],['/estudio/descargas','落','Compra y archivos'],['/estudio/perfil','顔','Página pública'],['/estudio/equipo','班','Miembros y permisos'],['/estudio/bitacora','録','Bitácora','log']];
  const CRUMB = { '/estudio': 'RESUMEN', '/estudio/obras': 'OBRAS', '/estudio/nueva': 'NUEVA OBRA', '/estudio/glosario': 'GLOSARIO', '/estudio/importar': 'IMPORTAR', '/estudio/multimedia': 'MULTIMEDIA', '/estudio/equipo': 'MIEMBROS Y PERMISOS', '/estudio/flujo': 'FLUJO DE TRABAJO', '/estudio/anuncios': 'ANUNCIOS EN LA PÁGINA', '/estudio/perfil': 'PÁGINA PÚBLICA', '/estudio/bitacora': 'BITÁCORA', '/estudio/comunidad': 'COMUNIDAD', '/estudio/difusion': 'DIFUSIÓN EXTERNA', '/estudio/estadisticas': 'ESTADÍSTICAS', '/estudio/descargas': 'COMPRA Y ARCHIVOS', '/estudio/obra': 'OBRAS · FICHA' };
  const NAV_GROUPS = [
    ['PUBLICACIONES Y CONTENIDO', ['/estudio','/estudio/obras','/estudio/importar','/estudio/multimedia','/estudio/glosario','/estudio/flujo']],
    ['DIFUSIÓN Y SEGUIMIENTO', ['/estudio/anuncios','/estudio/difusion','/estudio/comunidad','/estudio/estadisticas','/estudio/descargas']],
    ['IDENTIDAD Y GESTIÓN', ['/estudio/perfil','/estudio/equipo','/estudio/bitacora']]
  ];
  const studioNav = t => NAV_GROUPS.map(([name, paths]) => {
    const list = paths.map(h => NAV.find(n => n[0] === h)).filter(n => n && (!n[3] || can(n[3])));
    return list.length ? `<div class="s2-nav-group"><span class="s2-nav-label">${name}</span>${list.map(([h, k, l]) => `<a href="${h}" class="${t === h ? 'on' : ''}" ${t === h ? 'aria-current="page"' : ''}><span class="k" aria-hidden="true">${k}</span><span>${l}</span>${h === '/estudio/obras' && T.works ? `<em>${T.works}</em>` : ''}</a>`).join('')}</div>` : '';
  }).join('');
  let styleTask = null;
  const css = () => {
    if (typeof document.createElement === 'function' && !document.getElementById('st2-stats-css')) {
      const statsCss = document.createElement('link');
      statsCss.id = 'st2-stats-css'; statsCss.rel = 'stylesheet';
      statsCss.href = '/studio-stats-display.css?v=1';
      document.head.appendChild(statsCss);
    }
    if (styleTask) return styleTask;
    const existing = document.getElementById('st2-css');
    if (existing?.sheet) return (styleTask = Promise.resolve());
    const link = existing || document.createElement('link');
    styleTask = new Promise(resolve => {
      link.addEventListener('load', resolve, { once: true });
      link.addEventListener('error', resolve, { once: true });
    });
    if (!existing) {
      link.id = 'st2-css'; link.rel = 'stylesheet'; link.href = '/studio.css?v=6';
      document.head.appendChild(link);
    }
    if (!document.getElementById('st2-access-css')) {
      const accessLink = document.createElement('link');
      accessLink.id = 'st2-access-css'; accessLink.rel = 'stylesheet'; accessLink.href = '/studio-access.css?v=1';
      document.head.appendChild(accessLink);
    }
    if (!document.getElementById('st2-works-css')) {
      const worksLink = document.createElement('link');
      worksLink.id = 'st2-works-css'; worksLink.rel = 'stylesheet'; worksLink.href = '/studio-obras.css?v=7';
      const worksReady = new Promise(resolve=>{
        worksLink.addEventListener('load', resolve, {once:true});
        worksLink.addEventListener('error', resolve, {once:true});
      });
      document.head.appendChild(worksLink);
      styleTask = Promise.all([styleTask,worksReady]);
    }
    if (!document.getElementById('st2-productivity-css')) {
      const link = document.createElement('link');
      link.id = 'st2-productivity-css'; link.rel = 'stylesheet'; link.href = '/studio-productivity.css?v=1';
      const ready = new Promise(resolve => { link.addEventListener('load', resolve, { once:true }); link.addEventListener('error', resolve, { once:true }); });
      document.head.appendChild(link);
      styleTask = Promise.all([styleTask,ready]);
    }
    if (!document.getElementById('st2-usability-css')) {
      const link = document.createElement('link');
      link.id = 'st2-usability-css'; link.rel = 'stylesheet'; link.href = '/studio-usability.css?v=1';
      const ready = new Promise(resolve => { link.addEventListener('load', resolve, { once:true }); link.addEventListener('error', resolve, { once:true }); });
      document.head.appendChild(link);
      styleTask = Promise.all([styleTask,ready]);
    }
    return styleTask;
  };
  const shell = (title, body, tab) => { css(); document.title = String(title).replace(/<[^>]*>/g, '') + ' · Estudio · El Obi del Lector'; document.body.classList.add('in-studio'); const t = tab === '/estudio/obra' ? '/estudio/obras' : tab; const me = getMe?.();
    return `<div class="s2"><aside class="s2-side">
      <div class="s2-mobile-head"><a class="s2-brand" href="/estudio"><span class="s2-seal" aria-hidden="true">帯</span><span><b>Estudio Editorial</b><small>EL OBI DEL LECTOR</small></span></a><button type="button" id="s2-mobile-toggle" class="s2-mobile-toggle" aria-expanded="false" aria-controls="s2-nav"><span aria-hidden="true">☰</span> Secciones</button></div>
      <div class="s2-team"><small>EQUIPO</small>${teamPicker()}<span>Tú: ${T.team?.role === 'owner' ? 'Propietario' : esc(T.roleName || ROLE_L[T.team?.role] || 'Miembro')}${T.works != null ? ' · ' + T.works + (T.works === 1 ? ' obra' : ' obras') : ''}</span>${me?.platform_role === 'bibliotecario' ? '<span class="s2-bib">También eres <b>Bibliotecario</b>. Aquí actúas como miembro de tu equipo. <a href="/bibliotecario">Ir al Mostrador →</a></span>' : ''}</div>
      <nav class="s2-nav" id="s2-nav" aria-label="Secciones del Studio">${studioNav(t)}</nav>
      <div class="s2-quick"><small>ACCIONES RÁPIDAS</small>${can('create') ? '<button class="s2-q main" data-quick="new">＋ Nuevo capítulo</button>' : ''}${can('import') ? '<a class="s2-q" href="/estudio/importar">⇪ Importar EPUB / DOCX / PDF</a>' : ''}<a class="s2-q" href="/estudio/obras">◷ Programar desde una obra →</a></div>
      <a class="s2-back" href="/">← Volver al sitio</a></aside>
      <section class="st-main s2-main"><header class="s2-head"><div class="s2-ht"><small>ESTUDIO · ${esc((T.team?.name || '').toUpperCase())} · ${CRUMB[tab] || esc(title.toUpperCase())}</small><h1>${title}</h1></div>${topTools()}</header>${body}</section></div>`; };
  const closeStudioNav = (focus = false) => {
    const side = document.querySelector('.s2-side.nav-open');
    if (!side) return;
    side.classList.remove('nav-open');
    const btn = side.querySelector('#s2-mobile-toggle');
    btn?.setAttribute('aria-expanded', 'false');
    if (btn) btn.innerHTML = '<span aria-hidden="true">☰</span> Secciones';
    if (focus) btn?.focus();
  };
  document.addEventListener('click', e => {
    const btn = e.target.closest('#s2-mobile-toggle');
    if (btn) {
      const side = btn.closest('.s2-side'), open = !side.classList.contains('nav-open');
      side.classList.toggle('nav-open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.innerHTML = open ? '<span aria-hidden="true">×</span> Cerrar' : '<span aria-hidden="true">☰</span> Secciones';
      return;
    }
    if (e.target.closest('.s2-nav a') || (document.querySelector('.s2-side.nav-open') && !e.target.closest('.s2-side'))) closeStudioNav();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.s2-side.nav-open')) closeStudioNav(true); });
  if (typeof window !== 'undefined') window.addEventListener('popstate', () => closeStudioNav());
  const topTools = () => { queueMicrotask(bellCount);  const u = getUser(), k = tzPick();
    const opts = [['device', tzLabel(devTz()) + ' · mi dispositivo'], ...(T.tz ? [['team', tzLabel(T.tz) + ' · equipo']] : []), ...TZS.filter(([z]) => z !== devTz() && z !== T.tz).map(([z, l]) => [z, l])];
    if (!opts.some(o => o[0] === k)) opts.push([k, tzLabel(k)]);
    return `<div class="s2-tools">
      <label class="s2-tz" title="Zona con la que se muestran y programan las fechas"><span aria-hidden="true">◷</span><select id="st-tz" aria-label="Zona horaria">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <div class="s2-bellw"><button type="button" class="s2-bell" id="st-bell" aria-label="Avisos" aria-controls="st-bell-list" aria-expanded="false"><span aria-hidden="true">鈴</span><em id="st-bell-n" hidden></em></button><div class="s2-pop" id="st-bell-list" hidden></div></div>
      <div class="s2-srch"><input id="st-q" type="search" placeholder="Buscar obras, capítulos o términos" autocomplete="off" aria-label="Buscar en el Estudio (atajo: tecla /)" aria-keyshortcuts="/" aria-controls="st-q-res" aria-expanded="false"><kbd class="s2-kbd" aria-hidden="true">/</kbd><div class="s2-pop" id="st-q-res" hidden></div></div>
    </div>`; };
  const mountMe = () => { const slot = document.getElementById('st-me'), src = document.querySelector('#session .ob-user'); if (!slot || !src || slot.dataset.ok) return; slot.dataset.ok = '1';
    const d = src.cloneNode(true); d.open = false; const out = d.querySelector('#out'); if (out) { out.removeAttribute('id'); out.onclick = () => document.getElementById('out')?.click(); }
    d.querySelector('.ob-menu')?.addEventListener('click', e => { if (e.target.closest('a')) d.open = false; });
    document.addEventListener('click', e => { if (d.open && !d.contains(e.target)) d.open = false; });
    slot.replaceChildren(d); };
  const agoS = d => { const m = Math.round((Date.now() - new Date(d)) / 60000); return m < 60 ? 'hace ' + Math.max(1, m) + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : 'hace ' + Math.round(m / 1440) + ' d'; };
  async function bellCount(){ const u = getUser(); if (!u) return; const { count } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', u.id).eq('read', false); const n = document.getElementById('st-bell-n'); if (n) { n.hidden = !count; n.textContent = count > 9 ? '9+' : count; } }
  async function bellOpen(){
    const box = document.getElementById('st-bell-list'); box.hidden = false; document.getElementById('st-bell').setAttribute('aria-expanded', 'true'); box.innerHTML = '<p class="mono" style="padding:12px;margin:0">Cargando…</p>';
    const { data } = await sb.from('notifications').select('id,kind,body,link,read,created_at').eq('user_id', getUser().id).order('created_at', { ascending: false }).limit(25);
    const K = { errata: '#f59e7a', respuesta: '#8cc3f2', tablero: '#f2c230', revision: '#c9a8f2', colaboracion: '#a9d18e' };
    box.innerHTML = `<div class="s2-poph"><b>Avisos</b>${(data || []).some(x => !x.read) ? '<button type="button" class="lnk" id="st-readall">Marcar todo leído</button>' : ''}</div>` + ((data || []).map(x => `<a class="s2-nt${x.read ? '' : ' new'}" href="${esc(/^\/[\w\/-]*$/.test(x.link?.href || '') ? x.link.href : '/estudio')}"><i style="background:${K[x.kind] || '#a89f8a'}"></i><span>${esc(x.body)}<small>${agoS(x.created_at)}</small></span></a>`).join('') || '<p class="mono" style="padding:12px;margin:0">Sin avisos por ahora.</p>');
    document.getElementById('st-readall')?.addEventListener('click', async e => { e.stopPropagation(); await sb.rpc('notifications_read_all'); box.querySelectorAll('.s2-nt.new').forEach(a => a.classList.remove('new')); e.target.remove(); bellCount(); });
  }
  let qT = 0, qSeq = 0;
  async function search(q){
    const res = document.getElementById('st-q-res'), my = ++qSeq; if (!res) return;
    if (q.length < 2) { res.hidden = true; document.getElementById('st-q')?.setAttribute('aria-expanded','false'); return; }
    res.hidden = false; document.getElementById('st-q')?.setAttribute('aria-expanded','true'); res.innerHTML = '<p class="mono" style="padding:12px;margin:0">Buscando…</p>';
    const like = '%' + q.replace(/[%_\\]/g, m => '\\' + m) + '%';
    const [s, c, g] = await Promise.all([
      sb.from('series').select('slug,title').eq('team_id', T.team.id).is('archived_at', null).ilike('title', like).limit(5),
      sb.from('chapters').select('id,num,title,series!inner(title,team_id)').eq('series.team_id', T.team.id).is('deleted_at', null).ilike('title', like).order('num').limit(8),
      sb.from('glossary_terms').select('term,category,series!inner(slug,title,team_id)').eq('series.team_id', T.team.id).ilike('term', like).limit(5)]);
    if (my !== qSeq) return;
    const grp = (h, items) => items.length ? `<small class="s2-qh">${h}</small>${items.join('')}` : '';
    const html = grp('OBRAS', (s.data || []).map(x => `<a class="s2-qr" href="/estudio/obra/${esc(x.slug)}"><b>${esc(x.title)}</b></a>`))
      + grp('CAPÍTULOS', (c.data || []).map(x => `<a class="s2-qr" href="/estudio/editar/${x.id}"><b>Cap. ${x.num} — ${esc(x.title)}</b><small>${esc(x.series?.title || '')}</small></a>`))
      + grp('GLOSARIO', (g.data || []).map(x => `<a class="s2-qr" href="/estudio/glosario/${esc(x.series?.slug || '')}"><b>${esc(x.term)}</b><small>${esc(x.category)} · ${esc(x.series?.title || '')}</small></a>`));
    res.innerHTML = html || `<p class="mono" style="padding:12px;margin:0">Nada con «${esc(q)}».</p>`;
  }
  const closePops = except => document.querySelectorAll('.s2-pop').forEach(p => {
    if (p === except) return;
    if (p.id === 'st-q-res') { clearTimeout(qT); ++qSeq; document.getElementById('st-q')?.setAttribute('aria-expanded','false'); }
    if (p.id === 'st-bell-list') document.getElementById('st-bell')?.setAttribute('aria-expanded','false');
    p.hidden = true;
  }), bellBtn = () => document.getElementById('st-bell');
  document.addEventListener('click', e => {
    if (!document.body.classList.contains('in-studio')) return;
    if (e.target.closest('#st-bell')) { const box = document.getElementById('st-bell-list'); closePops(box); if (box.hidden) bellOpen(); else { box.hidden = true; bellBtn()?.setAttribute('aria-expanded', 'false'); } return; }
    if (e.target.closest('.s2-pop a')) { closePops(); return; }
    if (!e.target.closest('.s2-pop,#st-q')) { closePops(); bellBtn()?.setAttribute('aria-expanded', 'false'); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'st-q') { clearTimeout(qT); const v = e.target.value.trim(); qT = setTimeout(() => search(v), 250); } });
  document.addEventListener('keydown', e => {
    if (e.target.id === 'st-q') { if (e.key === 'Escape') { e.target.value = ''; closePops(); } if (e.key === 'Enter') { const a = document.querySelector('#st-q-res a'); if (a) { e.preventDefault(); closePops(); go(a.getAttribute('href')); } } }
    if (e.key === 'Escape' && document.body.classList.contains('in-studio')) {
      const bell = document.getElementById('st-bell-list'), results = document.getElementById('st-q-res');
      const open = (bell && !bell.hidden) || (results && !results.hidden);
      if (open) { e.preventDefault(); const hadBell = bell && !bell.hidden; closePops(); if (hadBell) bellBtn()?.focus(); }
    }
    if (e.key === '/' && document.body.classList.contains('in-studio') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) { const q = document.getElementById('st-q'); if (q) { e.preventDefault(); q.focus(); } }
  });
  document.addEventListener('change', e => { if (e.target.id === 'st-tz') { localStorage.setItem('obi-tz-pick', e.target.value); toast('Fechas en ' + tzName()); dispatchEvent(new PopStateEvent('popstate')); } });
  const teamPicker = () => T.teams.length > 1 ? `<select id="tpick" aria-label="Equipo activo">${T.teams.map(t => `<option value="${t.id}" ${t.id === T.team?.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>` : `<strong class="st-team">${esc(T.team?.name || '')}</strong>`;
  const bindPicker = again => { $('#tpick')?.addEventListener('change', async e => { if (await pickTeam(e.target.value)) { T.works = null; again(); } }); $('[data-quick="new"]')?.addEventListener('click', e => busy(e.currentTarget, newChapterPicker)); };
  async function newChapter(s){
    const [{ data: vols }, { data: chs }] = await Promise.all([sb.from('volumes').select('id,num').eq('series_id', s.id).is('deleted_at', null).order('num', { ascending: false }).limit(1), sb.from('chapters').select('num').eq('series_id', s.id).order('num', { ascending: false }).limit(1)]);
    const v = vols?.[0]; if (!v) { toast('Crea primero un volumen en la ficha de la obra'); return go('/estudio/obra/' + s.slug); }
    const num = (chs?.[0]?.num || 0) + 1;
    const { data, error } = await sb.from('chapters').insert({ series_id: s.id, volume_id: v.id, vol: v.num, num, title: 'Capítulo ' + num, body: [], status: 'draft', section_type: 'Capítulo' }).select('id').single();
    if (error) throw error; go('/estudio/editar/' + data.id);
  }
  async function newChapterPicker(){
    const { data: w } = await sb.from('series').select('id,slug,title').eq('team_id', T.team.id).is('archived_at', null).order('title');
    if (!w?.length) { toast('Primero crea o importa una obra'); return go('/estudio/importar'); }
    if (w.length === 1) return newChapter(w[0]);
    go('/estudio/obras?nuevo=1');
  }

  async function ensure(){
    const user = getUser();
    resetTeamSession(T, user?.id || null);
    if (!user) { go('/entrar'); return false; }
    const uid = user.id;
    const styles = css();
    if (!T.teams.length) {
      const { data, error } = await studioBounded(sb.from('team_members')
        .select('role,teams(id,slug,name,color)').eq('user_id', uid), 11000);
      if (error) throw new Error('No se pudieron verificar los equipos: ' + errMsg(error));
      if (getUser()?.id !== uid || T.userId !== uid) return false;
      T.teams = (data || []).filter(m => m.teams?.id).map(m => ({ ...m.teams, role: m.role }));
      if (!T.teams.length) { app.innerHTML = '<h1>Estudio</h1><p>Aún no perteneces a ningún equipo de traducción.</p>'; return false; }
    }
    if (!T.team || T.permsTeamId !== T.team.id) {
      if (!(await pickTeam(localStorage.getItem('obi-team') || T.teams[0].id))) return false;
    }
    if (getUser()?.id !== uid || T.userId !== uid || !T.team) return false;
    // El contador de navegación es decorativo: nunca bloquear la entrada a Estudio.
    if (T.works == null && !ensure.countTask) {
      const teamId = T.team.id;
      ensure.countTask = Promise.resolve(sb.from('series').select('id', { count: 'exact', head: true })
        .eq('team_id', teamId).is('archived_at', null)).then(({ count, error }) => {
        if (!error && T.team?.id === teamId && getUser()?.id === uid && T.userId === uid) T.works = count ?? 0;
      }).catch(e => console.warn('Contador de obras', e)).finally(() => { ensure.countTask = null; });
    }
    await studioOptional(styles, null, 1800);
    return getUser()?.id === uid && T.userId === uid;
  }
  async function pickTeam(id){
    const uid = getUser()?.id, team = T.teams.find(t => t.id === id) || T.teams[0];
    if (!uid || T.userId !== uid || !team) return false;
    T.team = team; T.perms = {}; T.permsTeamId = null; T.roleName = null; T.works = null;
    invalidateTeamBase();
    localStorage.setItem('obi-team', team.id);
    // Permisos son obligatorios; preferencia horaria y nombre de rol no lo son.
    const permsRequest = studioBounded(sb.rpc('my_team_permissions', { t: team.id }), 10000);
    const roleRequest = studioOptional(sb.from('team_members').select('team_roles(name)')
      .eq('team_id', team.id).eq('user_id', uid).maybeSingle(), { data: null });
    const settingsRequest = studioOptional(sb.from('teams').select('settings').eq('id', team.id).maybeSingle(), { data: null });
    const [{ data, error }, { data: rr }, { data: tt }] = await Promise.all([permsRequest, roleRequest, settingsRequest]);
    if (T.userId !== uid || getUser()?.id !== uid || T.team?.id !== team.id) return false;
    if (error) throw new Error('No se pudieron verificar los permisos del equipo: ' + errMsg(error));
    T.perms = data || {}; T.permsTeamId = team.id; T.roleName = rr?.team_roles?.name || null;
    T.tz = tt?.settings?.timezone || null;
    return T.userId === uid && getUser()?.id === uid && T.team?.id === team.id;
  }

  const DAY = 864e5, ago = d => { const s = (Date.now() - new Date(d)) / 1000; if (s < 3600) return 'hace ' + Math.max(1, Math.round(s / 60)) + ' min'; if (s < 86400) return 'hace ' + Math.round(s / 3600) + ' h'; const n = Math.round(s / 86400); return n === 1 ? 'ayer' : 'hace ' + n + ' días'; };
  const until = d => { const m = Math.round((new Date(d) - Date.now()) / 60000); if (m < 60) return 'en ' + Math.max(1, m) + ' min'; if (m < 1440) return 'en ' + Math.round(m / 60) + ' h'; const n = Math.round(m / 1440); return n === 1 ? 'mañana' : 'en ' + n + ' días'; };
  const MON = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
  const TLS = { active: ['En traducción', '#a9d18e'], paused: ['En pausa', '#f2c230'], completed: ['Completada', '#8cc3f2'], abandoned: ['Abandonada', '#a89f8a'], withdrawn: ['Retirada', '#f59e7a'] };
  const wcolor = s => s?.theme?.color || T.team?.color || '#f2c230';
  const UTAG_INK = c => { const m = /^#?([\da-f]{6})$/i.exec(c || ''); if (!m) return '#0d0c0a'; const n = parseInt(m[1], 16), l = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; return l > 0.55 ? '#0d0c0a' : '#fbf8f1'; };
  const utagOn = t => !!(t && t.on && (t.text || '').trim() && (!t.until || new Date(t.until + 'T23:59:59') >= new Date()));
  const utagHTML = t => { const c0 = /^#[\da-f]{6}$/i.test(t.color || '') ? t.color : '#f2c230', c = t.season ? `var(--sea,${c0})` : c0, ink = t.season ? '#0d0c0a' : UTAG_INK(c0), solid = t.style !== 'outline'; return `<span class="ob-utag" style="display:inline-flex;align-items:center;margin-left:8px;padding:2px 8px;font:600 11px/1.5 'IBM Plex Mono',monospace;letter-spacing:.04em;text-transform:uppercase;vertical-align:2px;white-space:nowrap;${solid ? `background:${c};color:${ink};border:1px solid ${c}` : `background:transparent;color:${c};border:1px solid ${c}`}">${esc(t.text.trim().slice(0, 24))}</span>`; };

  // Compartir solo las lecturas comunes de Resumen/Obras. La promesa se
  // descarta pronto para que publicaciones y ediciones no queden obsoletas.
  async function teamBaseData(onWorks){
    const teamId = T.team.id, uid = getUser()?.id;
    if (teamBaseCache?.teamId === teamId && teamBaseCache?.uid === uid &&
        Date.now() < teamBaseCache.expires) {
      if (onWorks) {
        if (teamBaseCache.previewWorks) onWorks(teamBaseCache.previewWorks);
        else teamBaseCache.listeners.push(onWorks);
      }
      return teamBaseCache.promise;
    }
    const entry = { teamId, uid, expires: Date.now() + 4000, promise: null,
      previewWorks: null, listeners: onWorks ? [onWorks] : [] };
    teamBaseCache = entry;
    const promise = (async () => {
      const { data: works, error } = await studioBounded(sb.from('series')
        .select('id,slug,title,short,synopsis,genres,cover_path,cover_thumb_path,translation_status,published,views,theme')
        .eq('team_id', teamId).is('archived_at', null).order('title'));
      if (error) throw new Error('No se pudieron recuperar las obras: ' + errMsg(error));
      if (!studioLive(location.pathname, teamId, uid)) {
        // El llamador comprobará la ruta antes de pintar; aquí comprobamos
        // únicamente la sesión/equipo, pues la cache se comparte entre rutas.
        if (T.team?.id !== teamId || getUser()?.id !== uid) throw new Error('Equipo cambiado');
      }
      entry.previewWorks = works || [];
      for (const listener of entry.listeners) {
        try { listener(entry.previewWorks); } catch (error) { console.warn('Vista previa Obras', error); }
      }
      entry.listeners.length = 0;
      const ids = (works || []).map(w => w.id);
      if (!ids.length) return { works: [], chs: [], sched: [], scheduleOk: true };
      const { readPages } = await import('/paging.js?v=1');
      const now = new Date().toISOString();
      const chaptersRequest = studioBounded(readPages((from, to) => sb.from('chapters')
        .select('id,num,title,status,publish_at,updated_at,series_id,vol,review_status,stage,assigned_to')
        .in('series_id', ids).is('deleted_at', null).order('id').range(from, to), { size: 250 }), 14000);
      const scheduleRequest = studioOptional(sb.from('schedule').select('id,label,at,series_id')
        .in('series_id', ids).gte('at', now).order('at').limit(20),
        { data: [], error: { message: 'Programación no verificada' } }, 1250);
      const volumesRequest = studioBounded(readPages((from, to) => sb.from('volumes')
        .select('id,series_id,deleted_at').in('series_id', ids)
        .order('id').range(from, to), { size: 250 }), 12000);
      const [chapters, schedule, volumes] = await Promise.all([chaptersRequest, scheduleRequest, volumesRequest]);
      if (schedule?.error) console.warn('Programación del equipo', schedule.error);
      const bySeries = new Map();
      for (const volume of volumes.data || []) {
        if (!bySeries.has(volume.series_id)) bySeries.set(volume.series_id, []);
        bySeries.get(volume.series_id).push({ id: volume.id, deleted_at: volume.deleted_at });
      }
      import('./thumbs.js?v=1').then(m => m.heal(sb, teamId, PUB)).catch(() => {});
      return { works: (works || []).map(work => ({ ...work, volumes: bySeries.get(work.id) || [] })),
        chs: chapters.data || [], sched: schedule?.data || [], scheduleOk: !schedule?.error };
    })();
    entry.promise = promise;
    promise.catch(() => { if (teamBaseCache === entry) teamBaseCache = null; });
    return promise;
  }
  async function teamData({ reports = false, onWorks = null } = {}){
    const teamId = T.team.id;
    const coreRequest = teamBaseData(onWorks);
    const reportsRequest = reports ? studioOptional(sb.from('reports')
      .select('id,kind,quote,fix,created_at,chapter_id,chapters(num,title,series_id)')
      .eq('status', 'open').order('created_at', { ascending: false }).limit(100),
      { data: [], error: { message: 'Sin disponibilidad' } }, 1300) : null;
    const core = await coreRequest;
    const ids = new Set(core.works.map(w => w.id));
    if (T.team?.id !== teamId) throw new Error('Equipo cambiado');
    T.works = core.works.length;
    if (!reportsRequest) return { ...core, reps: [], reportsOk: true };
    const result = await reportsRequest;
    if (result?.error) console.warn('Erratas del equipo', result.error);
    return { ...core, reps: (result?.data || []).filter(r => ids.has(r.chapters?.series_id)),
      reportsOk: !result?.error };
  }

  // ---------- resumen ----------
  async function home(){
    const path = '/estudio';
    if (!(await ensure())) return;
    const teamId = T.team.id, uid = getUser()?.id;
    const live = () => studioLive(path, teamId, uid);
    if (!live()) return;
    app.innerHTML = shell('Resumen', skel('Cargando el resumen…', 'kpi'), path); bindPicker(home);
    const viewsRequest = Promise.resolve(sb.rpc('team_views', { p_team: teamId, p_days: 14 }));
    const { works, chs, sched, reps, reportsOk, scheduleOk } = await studioBounded(teamData({ reports: true }), 17000);
    if (!live()) return;
    const byId = Object.fromEntries(works.map(w => [w.id, w]));
    if (!works.length) { app.innerHTML = shell('Resumen', emptyState(), path); bindPicker(home); return; }
    const daily = [];
    const now = Date.now(), pub = chs.filter(c => c.status === 'published'), drafts = chs.filter(c => c.status === 'draft').sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
    const up = [...chs.filter(c => c.status === 'scheduled' && new Date(c.publish_at) > now).map(c => ({ at: c.publish_at, what: `Cap. ${c.num} — ${c.title}`, s: byId[c.series_id] })), ...sched.map(e => ({ at: e.at, what: e.label, s: byId[e.series_id] }))].sort((a, b) => new Date(a.at) - new Date(b.at));
    const week = pub.filter(c => now - new Date(c.publish_at) < 7 * DAY).length, views = works.reduce((a, w) => a + (w.views || 0), 0);
    const kpi = (l, v, n, c, href) => `<a class="s2-kpi s2-kpi-link" href="${href}" style="--c:${c}" aria-label="${l}: ${v}. Abrir sección"><small>${l}</small><b>${v}</b><span>${n}</span></a>`;
    const whoRequest = Promise.resolve(names(drafts.slice(0, 5).map(c => c.assigned_to)));
    const who = await studioOptional(whoRequest, {}, 450);
    if (!live()) return;
    const STG = { traduciendo: ['Traduciendo', 25, '#f2c230'], correccion: ['En corrección', 60, '#8cc3f2'], listo: ['Listo', 90, '#a9d18e'] };
    const dsum = 0, dmax = 1, dl = x => x ? fmtTz(x.day + 'T12:00:00', { day: 'numeric', month: 'short' }) : '';
    const todayHTML = studioTodayHTML({ reps, reportsOk, drafts, uid, up, scheduleOk, until, esc });
    const body = `${todayHTML}<div class="s2-kpis">
        ${kpi('Capítulos publicados', pub.length.toLocaleString('es-MX'), week ? `+${week} esta semana` : 'Ninguno esta semana', '#a9d18e', '/estudio/obras')}
        ${kpi('Programados', scheduleOk ? up.length : '—', scheduleOk ? (up[0] ? 'Próximo ' + until(up[0].at) : 'Nada en agenda') : 'Programación no verificada', '#f2c230', '/estudio/obras')}
        ${kpi('Borradores', drafts.length, drafts[0] ? 'Último ' + ago(drafts[0].updated_at) : 'Sin borradores', '#8cc3f2', '/estudio/flujo')}
        ${kpi('Erratas abiertas', reportsOk ? reps.length : '—', reportsOk ? (reps.length ? 'Revísalas pronto' : 'Todo al día') : 'Temporalmente no disponibles', reps.length ? '#f59e7a' : '#a9d18e', '/estudio/comunidad')}
        ${kpi('Lecturas totales', views.toLocaleString('es-MX'), works.length + (works.length === 1 ? ' obra' : ' obras'), '#cfc6b0', '/estudio/estadisticas')}
      </div>
      <div class="s2-cols">
        <section class="s2-box"><div class="s2-bh"><h2>Próximos lanzamientos</h2><a href="/estudio/obras">Programar →</a></div>
          ${up.slice(0, 5).map(u => { const d = new Date(u.at); return `<div class="s2-up"><span class="d" style="--c:${wcolor(u.s)}"><b>${d.getDate()}</b><small>${MON[d.getMonth()]}</small></span><span class="w"><b>${esc(u.what)}</b><small>${esc(u.s?.title || '')}</small></span><span class="t">${fmtTz(d, { hour: '2-digit', minute: '2-digit' })}<small>${until(u.at)}</small></span></div>`; }).join('') || '<p class="mono s2-none">No hay nada programado. Programa un capítulo desde la ficha de la obra.</p>'}</section>
        <section class="s2-box"><div class="s2-bh"><h2>Borradores pendientes</h2><span class="mono">${drafts.length}</span></div>
          ${drafts.slice(0, 5).map(c => { const g = STG[c.stage] || (c.review_status === 'pending' ? ['En revisión', 75, '#8cc3f2'] : c.review_status === 'approved' ? ['Aprobado', 90, '#a9d18e'] : ['Borrador', 10, '#f2c230']); return `<a class="s2-dr" href="/estudio/editar/${c.id}"><b>Cap. ${c.num} — ${esc(c.title)}</b><span class="st" style="color:${g[2]}">${g[0]}</span><small>${esc(byId[c.series_id]?.title || '')} · ${c.assigned_to ? `<span data-studio-assignee="${esc(c.assigned_to)}">${esc(who[c.assigned_to] || 'asignado')}</span>` : 'sin asignar'}</small><small>${ago(c.updated_at)}</small><span class="pg"><i style="width:${g[1]}%"></i></span></a>`; }).join('') || '<p class="mono s2-none">Sin borradores. ¡Todo publicado!</p>'}</section>
        <section class="s2-box"><div class="s2-bh"><h2>Erratas abiertas</h2><span class="mono" style="color:${reps.length ? '#f59e7a' : ''}">${reps.length}</span></div>
          ${reps.slice(0, 4).map(r => `<div class="s2-er"><small>${esc(byId[r.chapters.series_id]?.title || '')} · Cap. ${r.chapters.num}${r.kind ? ' · ' + esc(r.kind) : ''} · ${ago(r.created_at)}</small>${r.quote ? `<q>${esc(r.quote)}</q>` : ''}${r.fix ? `<span>Propuesta: ${esc(r.fix)}</span>` : ''}<span class="a">${can('edit') ? `<a class="btn ghost" href="/estudio/editar/${r.chapter_id}">Abrir en el editor</a>` : ''}<button class="btn ghost ok" data-fix="${r.id}">Marcar corregida</button><button class="lnk" data-dis="${r.id}">Descartar</button></span></div>`).join('') || (reportsOk ? '<p class="mono s2-none">Sin erratas abiertas.</p>' : '<p class="mono s2-none" role="status">No se pudieron verificar las erratas. Vuelve a abrir Resumen.</p>')}</section>
        <section class="s2-box" id="studio-home-views"><div class="s2-bh"><h2>Vistas · últimos 14 días</h2><a class="mono" href="/estudio/estadisticas" style="color:#a89f8a">—</a></div>
          <div class="s2-vb" role="img" aria-label="Vistas por día de los últimos 14 días">${daily.map((x, i) => `<span title="${dl(x)}: ${(+x.n).toLocaleString('es-MX')} vistas" style="height:${Math.max(2, Math.round(+x.n / dmax * 100))}%;background:${i === daily.length - 1 ? 'var(--gold)' : +x.n ? '#8a7a4f' : '#2f2a20'}"></span>`).join('')}</div>
          <div class="s2-vl"><span>${dl(daily[0])}</span><span>${dl(daily[daily.length - 1])}</span></div>${'<p class="mono s2-none" style="border:none" role="status">Consultando visitas…</p>'}</section>
      </div>`;
    if (!live()) return;
    app.innerHTML = shell('Resumen', body, path); bindPicker(home);
    // Rellenar únicamente el panel de vistas: no rehacer el resto de Resumen.
    void viewsRequest.then(({ data, error }) => {
      if (!live()) return;
      const panel = app.querySelector('#studio-home-views');
      if (!panel) return;
      if (error || !Array.isArray(data)) {
        panel.querySelector('.s2-none').textContent = 'Las estadísticas no están disponibles ahora. Consulta Estadísticas para reintentar.';
        return;
      }
      const total = data.reduce((n, row) => n + (+row.n || 0), 0);
      const peak = Math.max(1, ...data.map(row => +row.n || 0));
      panel.querySelector('.s2-bh a').textContent = total.toLocaleString('es-MX');
      panel.querySelector('.s2-vb').innerHTML = data.map((row, i) =>
        `<span title="${esc(dl(row))}: ${(+row.n || 0).toLocaleString('es-MX')} vistas" style="height:${Math.max(2,Math.round((+row.n || 0)/peak*100))}%;background:${i === data.length-1 ? 'var(--gold)' : +row.n ? '#8a7a4f' : '#2f2a20'}"></span>`).join('');
      panel.querySelector('.s2-vl').innerHTML = `<span>${esc(dl(data[0]))}</span><span>${esc(dl(data[data.length-1]))}</span>`;
      panel.querySelector('.s2-none').textContent = total
        ? 'Vistas verificadas durante los últimos 14 días.'
        : 'No hay visitas registradas en este periodo.';
    }).catch(error => {
      if (live()) { const n = app.querySelector('#studio-home-views .s2-none'); if (n) n.textContent = 'No se pudieron consultar las visitas.'; }
      console.warn('Vistas de Estudio', error);
    });
    void whoRequest.then(namesById => {
      if (!live()) return;
      app.querySelectorAll('[data-studio-assignee]').forEach(node => {
        const label = namesById[node.dataset.studioAssignee];
        if (label) node.textContent = label;
      });
    }).catch(error => console.warn('Nombres de borradores', error));
    app.querySelectorAll('[data-fix],[data-dis]').forEach(b => b.onclick = () => busy(b, async () => { const fix = !!b.dataset.fix; const { error } = await sb.from('reports').update({ status: fix ? 'fixed' : 'dismissed' }).eq('id', b.dataset.fix || b.dataset.dis); if (error) throw error; invalidateTeamBase(); toast(fix ? 'Errata marcada como corregida' : 'Errata descartada'); home(); }));
  }
  const emptyState = () => `<div class="s2-empty"><span>空</span><h2>Tu estudio está vacío</h2><p>Empieza importando un EPUB, DOCX o PDF: armamos la obra con su portada, índice e ilustraciones.</p>${can('create') || can('import') ? '<span style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><a class="btn" href="/estudio/nueva">＋ Crear mi primera obra</a></span>' : '<p class="mono">Pide a tu propietario permiso para crear obras.</p>'}</div>`;

  const slugify = s => (s || 'obra').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'obra';

  const newWork = createNewWork({ sb, app, $, esc, toast, go, getUser, T, can, ensure, shell, bindPicker, errMsg: (...args) => errMsg(...args), busy, LIMITS, slugify });

  // Imagen de la ficha para redes: se dibuja en el navegador; el módulo se carga solo al pedirla.
  const workImage = async seriesId => {
    const { openWorkCard } = await import('./studio-work-card.js?v=1');
    await openWorkCard({ sb, seriesId, team: T.team, media, toast, site: location.host, origin: location.origin });
  };

  // ---------- obras ----------
  async function works(){
    const path = '/estudio/obras';
    if (!(await ensure())) return;
    const teamId = T.team.id, uid = getUser()?.id;
    const routeUrl = location.pathname + location.search;
    const live = () => studioLive(path, teamId, uid) && location.pathname + location.search === routeUrl;
    if (!live()) return;
    app.innerHTML = shell('Mis obras', '<div id="studio-works-preview" role="status">Cargando obras…</div>', path); bindPicker(works);
    const baseRequest = studioBounded(teamData({ onWorks: list => {
      const preview = app.querySelector('#studio-works-preview');
      if (!live() || !preview) return;
      preview.innerHTML = list.length
        ? '<p class="mono">Obras encontradas. Preparando filtros y colaboraciones…</p><div class="s2-work-preview">' +
          list.map(work => `<p><a href="/estudio/obra/${encodeURIComponent(work.slug)}">${esc(work.title)}</a></p>`).join('') + '</div>'
        : '<p class="mono">Este equipo aún no tiene obras. Finalizando comprobaciones…</p>';
    } }), 17000);
    const [{ works: list, chs, sched, scheduleOk }, { data: inv }, { data: collab }, { data: selectedFeature }, announced] = await studioBounded(Promise.all([baseRequest,
      sb.from('collaborations').select('id,status,series(title),inviter:teams!collaborations_inviter_team_fkey(name)').eq('invited_team', T.team.id).eq('status', COLLABORATION_STATUS.pending),
      sb.from('collaborations').select('id,series(slug,title,published,teams(name))').eq('invited_team', T.team.id).eq('status', COLLABORATION_STATUS.active),
      sb.from('team_featured_series').select('series_id,updated_at').eq('team_id', T.team.id).maybeSingle().then(r=>r,()=>({data:null})),
      loadPublicUpcoming(sb)]), 17000);
    if (!live()) return;
    // La etiqueta «En preestreno» se basa SOLO en anuncios públicamente elegibles.
    // Nunca se construye una URL pública a partir de borradores internos de volúmenes.
    const prelaunchById = new Map(announced
      .filter(r => r.team_slug === T.team.slug)
      .map(r => [r.series_id, r]));
    const prelaunchIds = new Set(prelaunchById.keys());
    const metricsTeamId = teamId;
    const noMetric = () => ({ available: false, counts: new Map() });
    const metricsRequest = Promise.all([
      loadTeamPrelaunchMetrics(sb, metricsTeamId, prelaunchIds),
      loadTeamPrelaunchViews(sb, metricsTeamId, prelaunchIds)
    ]);
    let [prelaunchMetrics, prelaunchViews] = await studioOptional(metricsRequest, [noMetric(), noMetric()], 650);
    if (!live()) return;
    const featuredSeriesId=selectedFeature?.series_id||null;
    const featuredExpiresAt=selectedFeature?.updated_at ? new Date(new Date(selectedFeature.updated_at).getTime()+7*864e5) : null;
    const pick = new URLSearchParams(location.search).has('nuevo');
    let preferredView = 'cards';
    try { preferredView = localStorage.getItem('obi-studio-works-view') === 'table' ? 'table' : 'cards'; } catch {}
    const state = (works.filters ||= { q:'', status:'all', visibility:'all', release:'all', sort:'title', attention:false, view:preferredView });
    const chosen = () => selectStudioWorks(list, chs, sched, { ...state, prelaunchIds });
    const toolbar = createStudioWorksToolbar({state,TLS,esc,can});
    const card = (work, stats) => createStudioWorkCard({
      chs,sched,prelaunchById,prelaunchMetrics,prelaunchViews,featuredSeriesId,TLS,wcolor,esc,media,until,ago,can
    })(work, stats);
    const copyPrelaunch = async slug => {
      if (!list.some(w => w.slug === slug && prelaunchById.has(w.id))) throw new Error('Este preestreno ya no tiene una ficha pública válida.');
      const link = location.origin + '/serie/' + encodeURIComponent(slug);
      try { await navigator.clipboard.writeText(link); toast('Enlace público del primer vistazo copiado'); }
      catch { await inputObi('Copia el enlace público:', { title:'Primer vistazo', defaultValue:link }); }
    };
    const body = `${scheduleOk ? '' : '<p role="status" class="mono">La programación no se pudo verificar; los próximos lanzamientos podrían estar incompletos. Recarga para reintentar.</p>'}${(inv || []).map(c => `<div class="st-card"><span>${esc(c.inviter?.name || 'Un equipo')} te invita a colaborar en <strong>${esc(c.series?.title || 'una obra aún no publicada')}</strong></span><span><button class="btn" data-acc="${c.id}">Aceptar</button> <button class="btn ghost" data-rej="${c.id}">Rechazar</button></span></div>`).join('')}
      ${pick && list.length ? '<div class="st-card"><span>¿En qué obra va el nuevo capítulo? Toca «＋ Nuevo capítulo» en la obra.</span></div>' : ''}
      ${list.length ? `<div id="studio-prelaunch-metrics">${createPrelaunchMetricsPanel(prelaunchIds, prelaunchMetrics, prelaunchViews)}${renderPrelaunchInterestFunnel(prelaunchIds, prelaunchMetrics, prelaunchViews, list)}</div>${toolbar}
       <p class="mono s2-feature-note">${featuredSeriesId ? '★ Recomendación actual: ' + esc(list.find(w=>w.id===featuredSeriesId)?.title || 'Obra destacada') + (featuredExpiresAt ? ' · hasta '+esc(fmtTz(featuredExpiresAt,{dateStyle:'medium'})) : '') : 'Puedes destacar una obra publicada durante 7 días'} · una por equipo.</p>
       <div class="s2-works" id="s2-work-list" data-view="${state.view}"></div>` : emptyState()}
      ${(collab || []).length ? `<h2 class="s2-h2">Colaboraciones</h2><div class="s2-box">${collab.map(c => c.series?.slug ? `<p><a href="/serie/${esc(c.series.slug)}">${esc(c.series.title)}</a> <span class="mono">de ${esc(c.series.teams?.name || 'otro equipo')}${c.series.published === false ? ' · aún no publicada' : ''}</span>${can('edit') ? ` <button type="button" class="lnk danger" data-leave="${c.id}" data-leave-title="${esc(c.series.title)}">Dejar de colaborar</button>` : ''}</p>` : '<p class="mono">Obra en colaboración aún no visible</p>').join('')}</div>` : ''}`;
    if (!live()) return;
    app.innerHTML = shell('Mis obras', body, path); bindPicker(works);
    const refreshWorks = bindStudioWorksControls({app,$,state,chosen,card,list,busy,sb,T,toast,works,newChapter,featuredSeriesId,copyPrelaunch,workImage});
    // Opción 2: calcular el color de cada obra desde su portada (en este navegador, sin servicios). Respeta los elegidos a mano.
    app.querySelector('#s2-work-colors')?.addEventListener('click', e => busy(e.currentTarget, async () => {
      const { colorFromImage, saveWorkColor, followsCover } = await import('./cover-color.js?v=1');
      const todo = list.filter(w => (w.cover_thumb_path || w.cover_path) && followsCover(w.theme));
      if (!todo.length) return toast('No hay obras con portada para calcular');
      let done = 0, failed = 0;
      for (const w of todo) {
        const color = await colorFromImage(media(w.cover_thumb_path || w.cover_path));
        if (!color) { failed++; continue; }
        try { w.theme = await saveWorkColor({ sb, seriesId: w.id, teamId: T.team.id, color, source: 'auto' }); done++; }
        catch { failed++; }
      }
      toast(`Colores actualizados: ${done} de ${todo.length}${failed ? ' · ' + failed + ' sin cambio (no se pudo leer la portada o guardar)' : ''}`);
      refreshWorks?.();
    }));
    void metricsRequest.then(([metrics, views]) => {
      if (!live()) return;
      prelaunchMetrics = metrics; prelaunchViews = views;
      const panel = app.querySelector('#studio-prelaunch-metrics');
      if (panel) panel.innerHTML = createPrelaunchMetricsPanel(prelaunchIds, metrics, views) +
        renderPrelaunchInterestFunnel(prelaunchIds, metrics, views, list);
      // No borrar lo que el publicador esté escribiendo en un filtro.
      if (!app.querySelector('.s2-worktools')?.contains(document.activeElement)) refreshWorks?.();
    }).catch(error => console.warn('Métricas de preestrenos', error));
    app.querySelectorAll('[data-acc],[data-rej]').forEach(b => b.onclick = () => busy(b, async () => { const response = b.dataset.acc ? COLLABORATION_STATUS.active : COLLABORATION_STATUS.declined; const { data: updated, error } = await sb.from('collaborations').update({ status: response }).eq('id', b.dataset.acc || b.dataset.rej).eq('status', COLLABORATION_STATUS.pending).select('id').maybeSingle(); if (error) throw error; if (!updated) throw new Error('La invitación ya fue respondida o no tienes permiso para cambiarla'); invalidateTeamBase(); toast(b.dataset.acc ? 'Colaboración aceptada' : 'Invitación rechazada'); works(); }));
    app.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => busy(b, async () => {
      if (!await confirmObi('¿Dejar de colaborar en «' + (b.dataset.leaveTitle || 'esta obra') + '»? Tu equipo dejará de aparecer en los créditos y perderá el acceso a sus volúmenes. El equipo dueño podrá volver a invitarte.', { title: 'Dejar de colaborar', acceptLabel: 'Dejar de colaborar', danger: true })) return;
      const { data: left, error } = await sb.from('collaborations').update({ status: COLLABORATION_STATUS.declined }).eq('id', b.dataset.leave).eq('status', COLLABORATION_STATUS.active).select('id').maybeSingle();
      if (error) throw error;
      if (!left) throw new Error('No se pudo salir: la colaboración ya cambió o no tienes permiso');
      invalidateTeamBase(); toast('Tu equipo dejó de colaborar en la obra'); works();
    }));
  }


  const GENRES = WORK_GENRES;
  const WTYPES = ['Novela ligera','Novela web','Obra original'];
  const OSL = [['publishing','En publicación'],['completed','Completada'],['paused','En pausa'],['cancelled','Cancelada']];
  const VST = { draft: ['Borrador', '#f2c230'], scheduled: ['Programado', '#8cc3f2'], published: ['Publicado', '#a9d18e'], hidden: ['Oculto', '#f59e7a'] };
  async function work(slug){
    const path = '/estudio/obra/' + slug;
    if (!(await ensure())) return;
    const teamId = T.team.id, uid = getUser()?.id;
    const routeUrl = location.pathname + location.search;
    const liveWork = () => studioLive(path, teamId, uid) && location.pathname + location.search === routeUrl;
    if (!liveWork()) return;
    invalidateTeamBase();
    work.relatedEditor?.destroy(); work.relatedEditor = null;
    app.innerHTML = shell('Ficha editorial', skel('Cargando ficha y capítulos…'), '/estudio/obra'); bindPicker(() => work(slug));
    const { data: s, error: seriesError } = await studioBounded(sb.from('series').select('*').eq('slug', slug).maybeSingle(), 12000);
    if (!liveWork()) return;
    if (seriesError) throw new Error('No se pudo recuperar la ficha: ' + errMsg(seriesError));
    if (!s) return go('/estudio');
    app.innerHTML = shell(esc(s.title), skel('Cargando volúmenes y capítulos…'), '/estudio/obra');
    bindPicker(() => work(slug));
    const tab = ({ datos: 'datos', seo: 'seo', accesos: 'accesos', avisos: 'avisos', media: 'media', descargas: 'descargas' })[new URLSearchParams(location.search).get('tab')] || 'caps';
    const { readPages } = await import('/paging.js?v=1');
    const [{ data: vols, error: volumesError }, { data: chs }, { data: cols }, { data: events }, { data: dls }, { data: buys }, { data: tch }, { data: tvol }] = await studioBounded(Promise.all([
      sb.from('volumes').select('*').eq('series_id', s.id).is('deleted_at', null).order('num'),
      readPages((from, to) => sb.from('chapters').select('id,num,vol,volume_id,title,status,section_type,publish_at,updated_at,stage').eq('series_id', s.id).is('deleted_at', null).order('num').range(from, to), { size: 250 }),
      sb.from('collaborations').select('id,status,invited_team,invited:teams!collaborations_invited_team_fkey(name,slug,color)').eq('series_id', s.id),
      sb.from('publication_events').select('event,summary,created_at').eq('series_id', s.id).order('created_at', { ascending: false }).limit(10),
      sb.from('download_links').select('id,volume_id,vol').eq('series_id', s.id),
      sb.from('purchase_links').select('id,store,region,fmt,verified').eq('series_id', s.id),
      sb.from('chapters').select('id,num,vol,volume_id,title,section_type,status,deleted_at').eq('series_id', s.id).not('deleted_at', 'is', null).order('num'),
      sb.from('volumes').select('id,num,title,cover_path,epub_fonts,deleted_at').eq('series_id', s.id).not('deleted_at', 'is', null).order('num')]), 16000);
    if (!liveWork()) return;
    if (volumesError) throw new Error('No se pudieron recuperar los volúmenes: ' + errMsg(volumesError));
    const C = chs || [], V = vols || [], st = TLS[s.translation_status] || TLS.active, c0 = wcolor(s);
    const n = k => C.filter(c => c.status === k).length;
    const TC = tch || [], TV = tvol || [], allNums = [...C, ...TC].map(c => +c.num || 0);
    const F = ((work.f ||= {})[s.id] ||= { st: '', stage: '', q: '' }), filtered = !!(F.st || F.stage || F.q.trim());
    const SEL = ((work.sel ||= {})[s.id] ||= new Set()); [...SEL].forEach(x => { if (!C.some(c => c.id === x)) SEL.delete(x); });
    const nrm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const stg = c => c.status === 'draft' ? (STG[c.stage] ? c.stage : 'traduciendo') : null;
    const passes = c => (!F.st || c.status === F.st) && (!F.stage || stg(c) === F.stage) && (!F.q.trim() || nrm(c.num + ' ' + c.title).includes(nrm(F.q.trim())));
    const canSel = can('publish') || can('schedule') || can('delete') || can('edit') || can('board'), canDrag = can('edit') && !filtered;
    const open = work.open?.[s.id] || (work.open = { ...(work.open || {}), [s.id]: new Set(V.length <= 2 ? V.map(v => v.id) : V.slice(-1).map(v => v.id)) })[s.id];
    const fmtD = d => d ? fmtTz(d, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
    const listOf = v => C.filter(c => c.volume_id === v.id || (!c.volume_id && c.vol === v.num));
    const volOf = c => V.find(v => v.id === c.volume_id) || V.find(v => v.num === c.vol);
    const volHTML = v => { const L = listOf(v), LL = L.filter(passes), vs = VST[v.status] || VST.draft, isOpen = open.has(v.id) || (filtered && LL.length > 0), nd = (dls || []).filter(d => d.volume_id === v.id || (!d.volume_id && d.vol === v.num)).length;
      const meta = [L.length + (L.length === 1 ? ' capítulo' : ' capítulos'), vs[0] + (v.status === 'scheduled' && v.published_at ? ' · ' + fmtD(v.published_at) : v.status === 'published' && v.published_at ? ' · ' + fmtD(v.published_at) : ''), v.status === 'scheduled' && v.announce_prelaunch ? 'próximo estreno anunciado' : '', v.is_final ? 'volumen final' : '', v.external_url ? (v.external_only ? '↗ se lee en el sitio del traductor' : '↗ también en el sitio del traductor') : ''].filter(Boolean).join(' · ');
      return `<section class="wk-vol" data-v="${v.id}"><button type="button" class="wk-vh" data-tog="${v.id}" aria-expanded="${isOpen}">
        <span class="wk-vc" style="${v.cover_path ? `background-image:url('${esc(media(v.cover_path))}')` : ''};border-top-color:${c0}"></span>
        <span class="wk-vt"><small>VOLUMEN ${v.num}</small><b>${esc(v.title && v.title !== String(v.num) && !/^volumen\s*\d+(?:\.\d+)?$/i.test(v.title.trim()) ? v.title : 'Volumen ' + v.num)}</b><span><i style="color:${vs[1]}">●</i> ${esc(meta)}</span></span>
        <span class="wk-va" aria-hidden="true">${isOpen ? '▾' : '▸'}</span></button>
        ${isOpen ? `${volumeBarHTML({ v, s, nd, can, esc, toLocal, tzHint })}
          <div class="wk-ve" id="ve-${v.id}" hidden></div>
          <div class="wk-tw"><div class="wk-t"><div class="wk-th"><span>${canSel && LL.length ? `<input type="checkbox" data-allv="${v.id}" aria-label="Seleccionar los capítulos del volumen ${v.num}" ${LL.every(c => SEL.has(c.id)) ? 'checked' : ''}>` : ''}</span><span>N.º</span><span>TÍTULO</span><span>ESTADO</span><span>FECHA</span><span>ACCIONES</span></div>
          ${LL.map(c => { const cs = VST[c.status] || VST.draft, sk = stg(c); return `<div class="wk-tr${SEL.has(c.id) ? ' sel' : ''}" data-row="${c.id}" data-vol="${v.id}" ${canDrag ? 'draggable="true"' : ''}><span class="wk-sel">${canDrag ? '<span class="wk-grip" title="Arrastra para reordenar o llévalo a otro volumen" aria-hidden="true">⠿</span>' : ''}${canSel ? `<input type="checkbox" data-pick="${c.id}" ${SEL.has(c.id) ? 'checked' : ''} aria-label="Seleccionar ${esc(c.title)}">` : ''}</span><span class="mono">${c.num}</span><span class="wk-tt" title="${esc(c.title)}">${c.section_type && c.section_type !== 'Capítulo' ? `<em>${esc(c.section_type)}</em> ` : ''}${can('edit') ? `<a class="wk-tl" href="/estudio/editar/${c.id}" title="Abrir «${esc(c.title)}» en el editor">${esc(c.title)}</a>` : esc(c.title)}${can("edit") ? `<label class="wk-start-opt" style="display:flex;align-items:center;gap:6px;margin-top:5px;font-size:12px;color:var(--mute);cursor:pointer"><input type="checkbox" data-start-reading="${esc(c.id)}" ${s.reading_start_chapter_id === c.id ? "checked" : ""} aria-label="Iniciar lecturas nuevas en ${esc(c.title)}" style="accent-color:var(--gold);width:15px;height:15px"> Iniciar lectura aquí</label>` : s.reading_start_chapter_id === c.id ? `<small class="mono">Inicio de lectura nueva</small>` : ""}${sk ? `<span class="wk-stg" style="--c:${STG[sk][2]}">${STG[sk][0]}</span>` : ''}</span><span class="mono" style="color:${cs[1]}">● ${cs[0]}</span><span class="mono">${c.status === 'draft' ? 'edit. ' + fmtD(c.updated_at) : fmtD(c.publish_at)}</span>
            <span class="wk-ra"><details class='wk-row-more'><summary aria-label='Más acciones del capítulo ${esc(c.title)}'>··· Más</summary><div class='wk-row-more-content'>${can('edit') ? `<a class="btn ghost xs" href="/estudio/editar/${c.id}">Abrir en el editor</a>` : ''}${can('publish') && c.status === 'draft' && v.status === 'published' ? `<button class="btn ghost xs gold" data-cpub="${c.id}">Publicar</button>` : ''}${can('diffusion_publish') && c.status === 'published' ? `<a href="/estudio/difusion?k=c&s=${s.id}&id=${c.id}">Anunciar</a>` : ''}${canDrag && LL.indexOf(c)>0 ? `<button type='button' class='btn ghost xs' data-shift='${c.id}' data-dir='up' aria-label='Subir ${esc(c.title)}'>↑ Subir</button>` : ''}${canDrag && LL.indexOf(c)<LL.length-1 ? `<button type='button' class='btn ghost xs' data-shift='${c.id}' data-dir='down' aria-label='Bajar ${esc(c.title)}'>↓ Bajar</button>` : ''}${can('delete') ? `<button class="lnk danger" data-delch="${c.id}" aria-label="Enviar ${esc(c.title)} a la papelera">Borrar</button>` : ''}</div></details></span></div>`; }).join('') || (L.length ? '<p class="tb-empty">Ningún capítulo de este volumen coincide con el filtro.</p>' : '<p class="tb-empty">Este volumen aún no tiene capítulos.</p>')}</div></div>` : ''}</section>`; };
    const D = { title: s.title || '', short: s.short || '', original: s.original || '', title_romaji: s.title_romaji || '', publisher: s.publisher || '', author: s.author || '', illustrator: s.illustrator || '', work_type: s.work_type || 'Novela ligera', demographic: s.demographic || '', translation_status: s.translation_status || 'active', original_status: s.original_status || '', synopsis: s.synopsis || '', adult: !!s.adult, genres: [...(s.genres || [])], tags: [...(s.tags || [])] };
    const sel = (k, opts) => `<select data-d="${k}">${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(D[k]) === v ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
    const inp = (k, l, a = '') => `<label>${l}<input data-d="${k}" value="${esc(D[k])}" ${a}></label>`;
    const datos = () => `<div class="wk-dat">${seriesPublicationHTML(s, V, can, esc, toLocal, tzHint)}
      <section class="wk-box wk-series-cover" id="wk-series-cover" aria-label="Portada principal"></section>
      <section class="wk-box"><h2>Ficha</h2>${inp('title', 'Título en español', 'maxlength="500"')}${inp('short', 'Título corto (cinta y lomo)', 'maxlength="26"')}${inp('original', 'Título original', 'maxlength="300"')}${inp('title_romaji', 'Lectura / rōmaji del título', 'maxlength="300"')}${inp('publisher', 'Editorial', 'maxlength="120"')}
        <div class="wk-g2">${inp('author', 'Autor', 'maxlength="120"')}${inp('illustrator', 'Ilustración', 'maxlength="120"')}
          <label>Tipo${sel('work_type', WTYPES)}</label><label>Demografía${sel('demographic', WORK_DEMOGRAPHICS.map(([k,l]) => [k,l]))}<small class="mono" id="wk-dem-desc">${esc((WORK_DEMOGRAPHICS.find(x => x[0] === D.demographic) || WORK_DEMOGRAPHICS[0])[2])}</small></label>
          <label>Traducción${sel('translation_status', Object.entries(TLS).map(([k, v]) => [k, v[0]]))}</label><label>Obra original${sel('original_status', [['', 'Sin asignar'], ...OSL])}</label></div>
        <label><span class="wk-lh">Sinopsis<span class="mono" id="syncount">${D.synopsis.length} / 1500</span></span><textarea data-d="synopsis" rows="7" maxlength="1500">${esc(D.synopsis)}</textarea><small class="mono">La primera frase se usa como gancho en el carrusel de Inicio.</small></label>
        <label class="tb-inl"><input type="checkbox" data-d="adult" ${D.adult ? 'checked' : ''}> Contenido +18 (pide confirmación al lector)</label></section>
      <div class="wk-col">
        <section class="wk-box"><h2>Géneros</h2><label>Buscar género<input type="search" id="wk-gen-search" placeholder="Filtrar géneros…"></label><div class="ed-chips" id="wk-gen">${[...new Set([...GENRES, ...D.genres])].map(g => `<button type="button" class="ed-chip ${D.genres.includes(g) ? 'on' : ''}" aria-pressed="${D.genres.includes(g)}" data-gen="${esc(g)}">${esc(g)}</button>`).join('')}</div><small class="mono">Hasta 4. Se usan en los filtros del Catálogo.</small></section>
        <section class="wk-box"><h2>Etiquetas</h2><div class="wk-tags" id="wk-tags">${D.tags.map((t, i) => `<span>#${esc(t)}<button type="button" data-untag="${i}" aria-label="Quitar ${esc(t)}">×</button></span>`).join('')}<input id="wk-tag" maxlength="30" placeholder="Escribe y pulsa Enter" aria-label="Nueva etiqueta"></div><small class="mono">Detalles para quien busca algo concreto: sirvienta, nobleza, comedia romántica…</small></section>
        <section class="wk-box" style="border-top:4px solid #a9d18e"><h2>Compra oficial</h2><small class="mono">Enlaces para apoyar al autor. Se proponen por volumen y el Bibliotecario los verifica.</small>
          <div class="ed-chips">${(buys || []).map(b => `<span class="wk-buy" style="border-color:${b.verified ? '#a9d18e' : '#3d3628'};color:${b.verified ? '#a9d18e' : '#a89f8a'}">${b.verified ? '✓' : '◷'} ${esc(b.store)}${b.region ? ' · ' + esc(b.region) : ''}</span>`).join('') || '<span class="mono">Aún sin enlaces.</span>'}</div>
          <a class="btn ghost sm" href="?tab=descargas" data-tab="descargas" style="justify-self:start">Gestionar compra y descargas</a></section>
        <section class="wk-box" style="border-top:4px solid #8cc3f2"><h2>Créditos compartidos</h2><small class="mono">Invita a otro grupo traductor. Al aceptar, la obra aparece en el catálogo y en el perfil de ambos equipos.</small>
          ${(cols || []).map(c => `<div class="wk-cb"><span class="wk-ini" style="background:${esc(c.invited?.color || '#8cc3f2')}">${esc((c.invited?.name || '?').slice(0, 2).toUpperCase())}</span><b>${esc(c.invited?.name || '')}</b><span class="mono">${{ pending: 'Pendiente', active: 'Aceptada', declined: 'Rechazada', revoked: 'Revocada' }[c.status] || c.status}</span>${!can('edit') ? '<span></span>' : (c.status === 'pending' || c.status === 'active') ? `<button class="lnk danger" data-revoke="${c.id}">${c.status === 'active' ? 'Retirar' : 'Revocar'}</button>` : `<button class="lnk" data-reinvite="${esc(c.invited_team)}" data-reinvite-name="${esc(c.invited?.name || '')}">Volver a invitar</button>`}</div>`).join('')}
          ${can('edit') ? '<div class="wk-inv-search"><div class="wk-inv"><input type="search" id="inv" placeholder="Buscar equipo por nombre o @alias" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="wk-inv-results" aria-label="Buscar equipo colaborador"><button type="button" class="btn sm blue" id="invite" disabled>Invitar</button></div><div class="wk-inv-results" id="wk-inv-results" role="listbox" aria-label="Equipos encontrados" hidden></div><small class="mono" id="wk-inv-state" role="status">Busca y selecciona un equipo.</small></div>' : ''}</section>
        <section class="wk-box" id="wk-rel"><h2>Obras relacionadas</h2><small class="mono">Precuelas, secuelas, spin-offs u obras del mismo universo. Se muestran en la ficha pública. Puedes enlazar obras de otros equipos.</small><div id="wk-rel-b"><p class="mono">Cargando…</p></div></section>
        <section class="wk-box"><h2>Historial de publicación</h2>${(events || []).map(e => `<p class="mono" style="margin:0">${fmtTz(e.created_at, { dateStyle: 'short', timeStyle: 'short' })} · ${esc(e.summary)}</p>`).join('') || '<p class="mono" style="margin:0">Sin eventos.</p>'}</section>
      </div>
      ${can('edit') ? '<div class="wk-save"><span class="mono" id="wk-dirty"></span><button class="btn" id="wk-savebtn">Guardar datos</button></div>' : ''}</div>`;
    const accesos = () => `<div class="wk-access-page"><header class="wk-access-intro"><span class="mono">ACCESO EDITORIAL · PATREON DEL EQUIPO</span><h2>¿Quién puede leer tu traducción?</h2><p>Configura los permisos por niveles. Un bloqueo de obra se aplica a todos sus volúmenes y capítulos; uno de volumen, a todos sus capítulos. Los capítulos pueden tener reglas propias más restrictivas.</p><p class="wk-access-hint"><b>Publicar no es liberar.</b> Las fechas de publicación se programan desde el editor. Aquí decides cuándo puede leer el público lo que ya se publicó.</p></header><div id="wk-lock-b" aria-live="polite"><p class="mono">Cargando permisos…</p></div></div>`;
    const avisos = () => `<div class="wk-dat"><section class="wk-box" id="wk-utag"><h2>Aviso en actualizaciones</h2><small class="mono">Texto resaltado junto al título de la obra en Inicio › Últimas actualizaciones y en el Calendario. Úsalo para anunciar un volumen nuevo, un nivel nuevo, un capítulo extra o lo que el equipo quiera.</small><div id="wk-utag-b"></div></section>
      <div class="wk-col"><section class="wk-box"><h2>Vista previa</h2><div id="wk-utag-pv"></div></section><section class="wk-box"><h2>Último anuncio de publicación</h2><div id="wk-release-info"></div></section></div></div>`;
    const chip = (k, val, l) => `<button type="button" class="ed-chip ${F[k] === val ? 'on' : ''}" aria-pressed="${F[k] === val}" data-f${k}="${val}">${l}</button>`;
    const filterBar = () => C.length ? `<div class="wk-flt"><input type="search" id="wk-q" value="${esc(F.q)}" placeholder="Buscar capítulo por número o título" aria-label="Buscar capítulo">
      <span class="ed-chips" role="group" aria-label="Estado">${chip('st', '', 'Todos')}${chip('st', 'draft', 'Borradores · ' + n('draft'))}${chip('st', 'scheduled', 'Programados · ' + n('scheduled'))}${chip('st', 'published', 'Publicados · ' + n('published'))}</span>
      <span class="ed-chips" role="group" aria-label="Etapa del tablero">${chip('stage', '', 'Todas las etapas')}${Object.entries(STG).map(([k, [l]]) => chip('stage', k, l + ' · ' + C.filter(c => stg(c) === k).length)).join('')}</span>
      ${filtered ? '<button type="button" class="lnk" id="wk-fclear">Quitar filtros</button>' : ''}${filtered && can('edit') ? '<span class="mono">Quita los filtros para reordenar arrastrando.</span>' : ''}</div>` : '';
    const left = d => Math.max(0, 30 - Math.floor((Date.now() - new Date(d)) / 864e5));
    const TCx = TC.filter(c => !TV.some(v => v.id === c.volume_id));
    const trashHTML = () => (TC.length || TV.length) ? `<details class="wk-trash" id="wk-trash" ${work.trashOpen ? 'open' : ''}><summary><b>Papelera</b><span class="mono">${[TV.length ? TV.length + (TV.length === 1 ? ' volumen' : ' volúmenes') : '', TCx.length ? TCx.length + (TCx.length === 1 ? ' capítulo' : ' capítulos') : ''].filter(Boolean).join(' · ')} · se vacía sola a los 30 días</span></summary><div class="wk-trl">
      ${TV.map(v => `<div class="wk-tri"><span><b>Volumen ${v.num}${v.title && v.title !== String(v.num) && !/^volumen\s*\d+(?:\.\d+)?$/i.test(v.title) ? ' · ' + esc(v.title) : ''}</b><small>${TC.filter(c => c.volume_id === v.id).length} capítulos · quedan ${left(v.deleted_at)} días</small></span>${can('delete') ? `<span class="wk-ra"><button class="btn ghost xs" data-trv="${v.id}">Restaurar</button><button class="lnk danger" data-purv="${v.id}">Borrar definitivamente</button></span>` : ''}</div>`).join('')}
      ${TCx.map(c => `<div class="wk-tri"><span><b>${c.section_type && c.section_type !== 'Capítulo' ? esc(c.section_type) : 'Cap. ' + c.num} — ${esc(c.title)}</b><small>Vol. ${c.vol}${c.status === 'published' ? ' · estaba publicado' : ''} · quedan ${left(c.deleted_at)} días</small></span>${can('delete') ? `<span class="wk-ra"><button class="btn ghost xs" data-trc="${c.id}">Restaurar</button><button class="lnk danger" data-purc="${c.id}">Borrar definitivamente</button></span>` : ''}</div>`).join('')}
      </div>${can('delete') ? '<button type="button" class="lnk danger" id="wk-empty">Vaciar papelera</button>' : ''}</details>` : '';
    if (!liveWork()) return;
    app.innerHTML = shell(esc(s.title), `<div class="wk">
      <div class="wk-top"><div class="wk-summary"><span class="pl" style="--p:${st[1]}">${st[0]}</span><span class="mono">${V.length} ${V.length === 1 ? 'volumen' : 'volúmenes'} · ${n('published')} publicados · ${n('scheduled')} programados · ${n('draft')} borradores</span></div>
        <span class="wk-acts">${can('create') ? '<button class="btn sm" id="wk-new">＋ Nuevo capítulo</button>' : ''}${can('import') ? `<a class="btn ghost sm" href="${esc(importWorkUrl(s.id))}">Importar volumen</a>` : ''}<a class="btn ghost sm" href="?tab=datos" data-tab="datos">Editar datos</a><button class="btn ghost sm" type="button" id="wk-cardimg">Crear imagen</button><a class="lnk" href="/serie/${esc(s.slug)}">Ver en el sitio ↗</a>${s.published && can('diffusion_publish') ? `<a href="/estudio/difusion?k=o&id=${s.id}">Anunciar</a>` : ''}</span></div>
      <div class="wk-tabs" role="tablist">${[['caps', 'Volúmenes y capítulos'], ['datos', 'Datos de la obra'], ['seo', 'SEO y compartir'], ['accesos', 'Acceso y Patreon'], ['avisos', 'Novedades'], ['media', 'Anime y galería'], ['descargas', 'Compra y archivos']].map(([k, l]) => `<a role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" href="${k === 'caps' ? location.pathname : '?tab=' + k}" data-tab="${k}">${l}</a>`).join('')}</div>
      ${tab === 'caps' ? `${filterBar()}${V.map(volHTML).join('') || '<p class="tb-empty">Esta obra aún no tiene volúmenes.</p>'}${can('create') ? '<button class="wk-addv" id="addvol"><span>＋</span>Nuevo volumen</button>' : ''}${trashHTML()}<div id="wk-bulkw"></div>` : tab === 'avisos' ? avisos() : tab === 'media' ? '<div id="wk-media"><p class="mono">Cargando…</p></div>' : tab === 'seo' ? '<div id="wk-seo-form"></div>' : tab === 'descargas' ? '<div id="wk-downloads"><p class="mono">Cargando enlaces…</p></div>' : tab === 'accesos' ? accesos() : datos()}</div>`, '/estudio/obra');
    bindPicker(home);
    if (tab === 'descargas') renderDownloads(s.id, app.querySelector('#wk-downloads'));
    const on = (sel2, fn) => app.querySelectorAll(sel2).forEach(b => b.onclick = e => { e.preventDefault(); busy(b, () => fn(b)); });
    const again = () => work(slug);
    // Configuración editorial para lectores nuevos; no toca reading_progress ni read_chapters.
    let savingStart = false;
    app.querySelectorAll('[data-start-reading]').forEach(input => {
      input.onchange = async () => {
        if (savingStart) { input.checked = s.reading_start_chapter_id === input.dataset.startReading; return; }
        const nextId = input.checked ? input.dataset.startReading : null;
        savingStart = true;
        app.querySelectorAll('[data-start-reading]').forEach(el => { el.disabled = true; });
        try {
          const { data, error } = await sb.from('series')
            .update({ reading_start_chapter_id: nextId })
            .eq('id', s.id).eq('team_id', T.team.id)
            .select('id,reading_start_chapter_id').maybeSingle();
          if (error || !data) throw error || new Error('Sin permiso para modificar el inicio de lectura');
          toast(nextId ? 'Inicio de lecturas nuevas guardado' : 'Inicio automático restaurado');
          again();
        } catch (error) {
          input.checked = s.reading_start_chapter_id === input.dataset.startReading;
          toast(errMsg(error));
        } finally {
          savingStart = false;
          app.querySelectorAll('[data-start-reading]').forEach(el => { el.disabled = false; });
        }
      };
    });
    if (tab === 'datos') { bindSeriesPublication({ app, sb, series: s, can, fromLocal, fmtTz, busy, toast, refresh: again }); datosIndex(app);
      mountSeriesCoverEditor({ sb, series:s, teamId:T.team.id, root:$('#wk-series-cover'), canEdit:can('edit'), media, esc, busy, toast, confirmObi }); }
    if (tab === 'seo') bindSeriesSeo({ app, sb, series: s, volumes: V, canEdit: can('edit'), media, busy, toast, refresh: again });
    app.querySelectorAll('[data-tab]').forEach(a => a.onclick = e => { e.preventDefault(); history.replaceState({}, '', a.dataset.tab === 'caps' ? location.pathname : location.pathname + '?tab=' + a.dataset.tab); again(); });
    app.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => { const id = b.dataset.tog; open.has(id) ? open.delete(id) : open.add(id); again(); });
    on('#wk-cardimg', () => workImage(s.id));
    on('#wk-new', async () => { const v = V[V.length - 1]; if (!v) throw new Error('Crea primero un volumen'); const num = Math.max(0, ...allNums) + 1; const { data, error } = await sb.from('chapters').insert({ series_id: s.id, volume_id: v.id, vol: v.num, num, title: 'Capítulo ' + num, body: [], status: 'draft', section_type: 'Capítulo' }).select('id').single(); if (error) throw error; go('/estudio/editar/' + data.id); });
    on('#addvol', async () => { const nn = nextVolumeNumber([...V.map(v => v.num), ...TV.map(v => v.num)]); const { data, error } = await sb.from('volumes').insert({ series_id: s.id, num: nn, status: 'draft' }).select('id').single(); if (error) throw error; open.add(data.id); again(); });
    // La selección editorial se hace ANTES de publicar; el registro solo se escribe
    // DESPUÉS de la publicación efectiva. No modifica los avisos a seguidores.
    const recordNotice = async (selection,kind,id,at) => {
      try { await saveEditorialRecord(sb,s.id,selection,{kind,id,startsAt:at}); }
      catch (e) { toast('Contenido publicado, pero el anuncio no se guardó: '+errMsg(e)); }
    };
    on('[data-pub]', async b => {
      const vx=V.find(x=>x.id===b.dataset.pub);
      if(!vx)return;
      const selection=await askEditorialAnnouncement({esc,kind:'volume',title:'Volumen '+vx.num});
      if(!selection)return;
      const at=new Date().toISOString();
      if(vx.external_only && vx.external_url && !listOf(vx).length){
        const {error}=await sb.from('volumes').update({status:'published',published_at:at}).eq('id',vx.id);
        if(error)throw new Error(errMsg(error));
        await recordNotice(selection,'volume',vx.id,at);
        toast('Volumen publicado · enlaza al sitio del traductor');return again();
      }
      const {error}=await sb.rpc('publish_volume',{p_volume:vx.id});
      if(error)throw new Error(errMsg(error));
      await recordNotice(selection,'volume',vx.id,at);
      toast('Volumen publicado · aviso a seguidores conforme a sus preferencias');again();
    });
    on('[data-sch]', async b => {
      const vx=V.find(x=>x.id===b.dataset.sch);
      const at=app.querySelector('[data-at="'+b.dataset.sch+'"]').value;
      if(!at)throw new Error('Elige fecha y hora');
      const d=new Date(fromLocal(at));
      if(d<=new Date())throw new Error('La fecha debe ser futura');
      const selection=await askEditorialAnnouncement({esc,kind:'volume',title:'Volumen '+(vx?.num||'')+' · programado'});
      if(!selection)return;
      const announce=!!app.querySelector('[data-ann="'+b.dataset.sch+'"]')?.checked;
      const {error}=await sb.rpc('schedule_prelaunch_volume',{p_volume:b.dataset.sch,p_at:d.toISOString(),p_announce:announce});
      if(error)throw new Error(errMsg(error));
      await recordNotice(selection,'volume',b.dataset.sch,d.toISOString());
      toast('Programado para '+fmtTz(d));again();
    });
    on('[data-unsch]', async b => { const { error } = await sb.rpc('unschedule_volume', { p_volume: b.dataset.unsch }); if (error) throw new Error(errMsg(error)); toast('Programación del volumen cancelada; las fechas individuales de sus capítulos se conservan'); again(); });
    on('[data-hide]', async b => { const { error } = await sb.from('volumes').update({ status: 'hidden' }).eq('id', b.dataset.hide); if (error) throw error; again(); });
    on('[data-show]', async b => { const { error } = await sb.from('volumes').update({ status: 'published' }).eq('id', b.dataset.show); if (error) throw error; again(); });
    on('[data-addch]', async b => { const num = Math.max(0, ...allNums) + 1; const { data, error } = await sb.from('chapters').insert({ series_id: s.id, volume_id: b.dataset.addch, vol: +b.dataset.n, num, title: 'Capítulo ' + num, body: [], status: 'draft', section_type: 'Capítulo' }).select('id').single(); if (error) throw error; go('/estudio/editar/' + data.id); });
    on('[data-cpub]', async b => { const ch=C.find(x=>x.id===b.dataset.cpub); const selection=await askEditorialAnnouncement({esc,kind:'chapter',title:ch?.title||'Capítulo'}); if(!selection)return; const at=new Date().toISOString(); const { error } = await sb.from('chapters').update({ status: 'published', publish_at: at }).eq('id', b.dataset.cpub); if (error) throw new Error(/approval_required/.test(error.message) ? 'El equipo exige una revisión aprobada antes de publicar.' : errMsg(error)); await recordNotice(selection,'chapter',b.dataset.cpub,at); toast('Capítulo publicado'); again(); });
    on('[data-delch]', async b => { if (!await confirmObi('¿Enviar este capítulo a la papelera? Podrás restaurarlo durante 30 días.')) return; const { error } = await sb.rpc('trash_chapters', { p_ids: [b.dataset.delch] }); if (error) throw new Error(errMsg(error)); SEL.delete(b.dataset.delch); toast('Capítulo en la papelera'); again(); });
    on('[data-delvol]', async b => { if (!await confirmObi('¿Enviar el volumen y todos sus capítulos a la papelera? Podrás restaurarlo durante 30 días.')) return; const { error } = await sb.rpc('trash_volume', { p_id: b.dataset.delvol }); if (error) throw new Error(errMsg(error)); toast('Volumen en la papelera'); again(); });
    // ---- filtros
    app.querySelectorAll('[data-fst]').forEach(b => b.onclick = () => { F.st = b.dataset.fst; again(); });
    app.querySelectorAll('[data-fstage]').forEach(b => b.onclick = () => { F.stage = b.dataset.fstage; again(); });
    $('#wk-fclear')?.addEventListener('click', () => { Object.assign(F, { st: '', stage: '', q: '' }); again(); });
    const q0 = $('#wk-q'); if (q0) { let qt = 0; q0.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { F.q = q0.value; work.focusQ = true; again(); }, 350); }; if (work.focusQ) { work.focusQ = false; q0.focus(); q0.setSelectionRange(q0.value.length, q0.value.length); } }
    // ---- selección y acciones en lote
    const ordered = () => V.flatMap(v => listOf(v).map(c => ({ c, vid: v.id })));
    const picked = () => ordered().filter(x => SEL.has(x.c.id)).map(x => x.c);
    const okPub = c => c.status === 'draft' && volOf(c)?.status === 'published';
    const syncAll = () => app.querySelectorAll('[data-allv]').forEach(a => { const ids = [...app.querySelectorAll(`[data-vol="${a.dataset.allv}"] [data-pick]`)].map(i => i.dataset.pick); a.checked = ids.length > 0 && ids.every(i => SEL.has(i)); });
    app.querySelectorAll('[data-pick]').forEach(i => i.onchange = () => { i.checked ? SEL.add(i.dataset.pick) : SEL.delete(i.dataset.pick); i.closest('.wk-tr').classList.toggle('sel', i.checked); syncAll(); drawBulk(); });
    app.querySelectorAll('[data-allv]').forEach(a => a.onchange = () => { app.querySelectorAll(`[data-vol="${a.dataset.allv}"] [data-pick]`).forEach(i => { i.checked = a.checked; a.checked ? SEL.add(i.dataset.pick) : SEL.delete(i.dataset.pick); i.closest('.wk-tr').classList.toggle('sel', a.checked); }); drawBulk(); });
    const loop = async (list, fn) => { let ok = 0; const bad = []; for (const c of list) { const { error } = await fn(c); if (error) bad.push('Cap. ' + c.num + ': ' + (/approval_required/.test(error.message) ? 'necesita una revisión aprobada' : errMsg(error))); else ok++; } return { ok, bad }; };
    const report = async (r, verb) => { toast(r.ok + ' ' + (r.ok === 1 ? 'capítulo ' : 'capítulos ') + verb + (r.bad.length ? ' · ' + r.bad.length + ' con error' : '')); if (r.bad.length) await noticeObi('No se pudieron procesar:\n' + r.bad.join('\n')); SEL.clear(); again(); };
    const addDaysLocal = (v, k) => { const [D0, H0] = v.split('T'), [y, m, d] = D0.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + k)).toISOString().slice(0, 10) + 'T' + H0; };
    const dowOf = v => new Date(v.split('T')[0] + 'T12:00:00Z').getUTCDay();
    const DOW = [['1', 'L'], ['2', 'M'], ['3', 'X'], ['4', 'J'], ['5', 'V'], ['6', 'S'], ['0', 'D']];
    function seriesDates(start, every, days, count){ const out = []; if (!start) return out; if (days.length) { for (let k = 0; out.length < count && k < 3660; k++) { const v = addDaysLocal(start, k); if (days.includes(String(dowOf(v)))) out.push(v); } } else for (let k = 0; k < count; k++) out.push(addDaysLocal(start, k * every)); return out; }
    async function commitOrder(list, msg){
      const ren = list.filter((x, i) => +x.c.num !== i + 1), moved = list.filter(x => (volOf(x.c)?.id) !== x.vid);
      if (!ren.length && !moved.length) return false;
      const pubR = ren.filter(x => x.c.status === 'published').length;
      if (ren.length && !await confirmObi(`${msg}\n\nSe renumerarán ${ren.length} capítulo(s) para que la numeración siga el nuevo orden${pubR ? `; ${pubR} ya publicado(s) cambiará(n) de número y de enlace` : ''}. ¿Continuar?`)) return false;
      const { error } = await sb.rpc('reorder_chapters', { p_series: s.id, p_items: list.map(x => ({ id: x.c.id, volume_id: x.vid })) }); if (error) throw new Error(errMsg(error)); return true;
    }
    function drawBulk(){
      const w = $('#wk-bulkw'); if (!w) return; if (!SEL.size) { w.innerHTML = ''; return; }
      w.innerHTML = `<div class="wk-bulk" role="region" aria-label="Acciones en lote"><b>${SEL.size} ${SEL.size === 1 ? 'capítulo' : 'capítulos'}</b>
        ${can('publish') ? '<button class="btn sm green" data-bk="pub">⇪ Publicar</button>' : ''}
        ${can('schedule') ? '<button class="btn ghost sm" data-bk="sch">◷ Programar</button><button class="btn ghost sm" data-bk="ser">◷ En serie</button>' : ''}
        ${can('edit') && V.length > 1 ? `<select data-bk="move" aria-label="Mover a otro volumen"><option value="">Mover a…</option>${V.map(v => `<option value="${v.id}">Volumen ${v.num}</option>`).join('')}</select>` : ''}
        ${can('board') ? `<select data-bk="stage" aria-label="Cambiar etapa del tablero"><option value="">Etapa…</option>${Object.entries(STG).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('')}</select>` : ''}
        ${can('delete') ? '<button class="lnk danger" data-bk="trash">Enviar a la papelera</button>' : ''}
        <button class="lnk" data-bk="clear" style="margin-left:auto">Deseleccionar</button><div class="wk-bp" id="wk-bp" hidden></div></div>`;
      const bp = $('#wk-bp'), L2 = picked(), elig = L2.filter(okPub), skip = L2.length - elig.length;
      const skipNote = skip ? `<span class="mono">Se omiten ${skip}: solo se publican o programan borradores de volúmenes ya publicados (para un volumen nuevo usa «Programar volumen»).</span>` : '';
      const B = k => w.querySelector(`[data-bk="${k}"]`);
      B('clear').onclick = () => { SEL.clear(); app.querySelectorAll('[data-pick]').forEach(i => { i.checked = false; i.closest('.wk-tr').classList.remove('sel'); }); syncAll(); drawBulk(); };
      B('pub')?.addEventListener('click', e => busy(e.currentTarget, async () => { if (!elig.length) throw new Error('Ninguno se puede publicar ahora: solo borradores de volúmenes ya publicados.'); if (!await confirmObi(`¿Publicar ahora ${elig.length} capítulo(s)?${skip ? ` Se omiten ${skip}.` : ''}`)) return; const at = new Date().toISOString(); report(await loop(elig, c => sb.from('chapters').update({ status: 'published', publish_at: at }).eq('id', c.id)), 'publicados'); }));
      B('sch')?.addEventListener('click', () => { bp.hidden = !bp.hidden; bp.innerHTML = `<div class="row"><label class="mono">Fecha y hora <input type="datetime-local" id="bk-at"></label>${tzHint()}<button class="btn sm" id="bk-go">Programar ${elig.length}</button></div>${skipNote}`;
        $('#bk-go').onclick = e => busy(e.currentTarget, async () => { const v = $('#bk-at').value; if (!v) throw new Error('Elige fecha y hora'); const d = new Date(fromLocal(v)); if (d <= new Date()) throw new Error('La fecha debe ser futura'); if (!elig.length) throw new Error('Ninguno se puede programar'); report(await loop(elig, c => sb.from('chapters').update({ status: 'scheduled', publish_at: d.toISOString() }).eq('id', c.id)), 'programados para ' + fmtTz(d)); }); });
      B('ser')?.addEventListener('click', () => { bp.hidden = !bp.hidden; const S = { start: '', every: 7, days: [] };
        const dr = () => { const ds = seriesDates(S.start, S.every, S.days, elig.length);
          bp.innerHTML = `<div class="row"><label class="mono">Primer capítulo <input type="datetime-local" id="sr-at" value="${S.start}"></label>${tzHint()}
            <label class="mono">Cada <select id="sr-ev">${[[1, 'día'], [2, '2 días'], [3, '3 días'], [7, 'semana'], [14, '2 semanas']].map(([k, l]) => `<option value="${k}" ${S.every === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
            <span class="mono">o solo los</span><span class="ed-chips">${DOW.map(([k, l]) => `<button type="button" class="ed-chip ${S.days.includes(k) ? 'on' : ''}" aria-pressed="${S.days.includes(k)}" data-dw="${k}">${l}</button>`).join('')}</span></div>
            ${ds.length ? `<ol>${elig.map((c, i) => `<li>Cap. ${c.num} → ${fmtTz(fromLocal(ds[i]), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</li>`).join('')}</ol>` : '<span class="mono">Elige la fecha del primero para ver el calendario.</span>'}
            ${skipNote}<div class="row"><button class="btn sm" id="sr-go" ${ds.length && elig.length ? '' : 'disabled'}>Programar ${elig.length} en serie</button><span class="mono">En el orden de la lista. Los días de la semana tienen prioridad sobre «cada».</span></div>`;
          $('#sr-at').onchange = e => { S.start = e.target.value; dr(); }; $('#sr-ev').onchange = e => { S.every = +e.target.value; S.days = []; dr(); };
          bp.querySelectorAll('[data-dw]').forEach(b => b.onclick = () => { const k = b.dataset.dw; S.days = S.days.includes(k) ? S.days.filter(x => x !== k) : [...S.days, k]; dr(); });
          $('#sr-go').onclick = e => busy(e.currentTarget, async () => { if (new Date(fromLocal(ds[0])) <= new Date()) throw new Error('El primer capítulo debe programarse en el futuro'); let i = 0; report(await loop(elig, c => sb.from('chapters').update({ status: 'scheduled', publish_at: new Date(fromLocal(ds[i++])).toISOString() }).eq('id', c.id)), 'programados en serie'); }); };
        dr(); });
      B('move')?.addEventListener('change', e => { const vid = e.target.value; if (!vid) return; busy(null, async () => { const list = ordered(), mv = list.filter(x => SEL.has(x.c.id)), rest = list.filter(x => !SEL.has(x.c.id)); mv.forEach(x => { x.vid = vid; });
        const ti = V.findIndex(v => v.id === vid), at = (() => { let k = -1; rest.forEach((x, i) => { if (V.findIndex(v => v.id === x.vid) <= ti) k = i; }); return k + 1; })(); rest.splice(at, 0, ...mv);
        if (await commitOrder(rest, `Mover ${mv.length} capítulo(s) al volumen ${V[ti].num}.`)) { toast('Capítulos movidos'); SEL.clear(); again(); } else e.target.value = ''; }); });
      B('stage')?.addEventListener('change', e => { const k = e.target.value; if (!k) return; busy(null, async () => { const L3 = L2.filter(c => c.status === 'draft'); if (!L3.length) throw new Error('La etapa solo aplica a borradores'); report(await loop(L3, c => sb.rpc('chapter_move', { p_id: c.id, p_stage: k, p_assignee: null })), 'pasados a «' + STG[k][0] + '»'); }); });
      B('trash')?.addEventListener('click', e => busy(e.currentTarget, async () => { if (!await confirmObi(`¿Enviar ${L2.length} capítulo(s) a la papelera? Podrás restaurarlos durante 30 días.`)) return; const { error } = await sb.rpc('trash_chapters', { p_ids: L2.map(c => c.id) }); if (error) throw new Error(errMsg(error)); toast(L2.length + ' en la papelera'); SEL.clear(); again(); }));
    }
    drawBulk();
    // ---- arrastrar para reordenar o cambiar de volumen
    let dragId = null;
    const moveTo = (cid, targetId, after, vid) => busy(null, async () => {
      const list = ordered(), i0 = list.findIndex(x => x.c.id === cid); if (i0 < 0) return; const [it] = list.splice(i0, 1); it.vid = vid;
      let at; if (targetId) at = list.findIndex(x => x.c.id === targetId) + (after ? 1 : 0);
      else { const ti = V.findIndex(v => v.id === vid); at = 0; list.forEach((x, i) => { if (V.findIndex(v => v.id === x.vid) <= ti) at = i + 1; }); }
      list.splice(at, 0, it); if (await commitOrder(list, `Mover «${it.c.title}».`)) { toast('Orden actualizado'); again(); } });
    app.querySelectorAll('.wk-tr[draggable="true"]').forEach(r => {
      r.ondragstart = e => { if (e.target.closest('input,button,a,select')) return e.preventDefault(); dragId = r.dataset.row; r.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); };
      r.ondragend = () => { dragId = null; r.classList.remove('drag'); app.querySelectorAll('.drop-a,.drop-b,.drop-v').forEach(x => x.classList.remove('drop-a', 'drop-b', 'drop-v')); };
      r.ondragover = e => { if (!dragId || r.dataset.row === dragId) return; e.preventDefault(); const bx = r.getBoundingClientRect(), af = e.clientY > bx.top + bx.height / 2; r.classList.toggle('drop-b', af); r.classList.toggle('drop-a', !af); };
      r.ondragleave = () => r.classList.remove('drop-a', 'drop-b');
      r.ondrop = e => { e.preventDefault(); if (!dragId) return; const af = r.classList.contains('drop-b'); r.classList.remove('drop-a', 'drop-b'); moveTo(dragId, r.dataset.row, af, r.dataset.vol); };
    });
    // Alternativa accesible al arrastre: reordenar dentro del volumen con botones.
    app.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>{
      const positions=ordered(), i=positions.findIndex(x=>x.c.id===b.dataset.shift);
      if(i<0)return;
      const j=i+(b.dataset.dir==='up'?-1:1),target=positions[j];
      if(!target || target.vid!==positions[i].vid)return;
      moveTo(b.dataset.shift,target.c.id,b.dataset.dir==='down',positions[i].vid);
    });
    if (canDrag) app.querySelectorAll('.wk-vh').forEach(h => { h.ondragover = e => { if (dragId) { e.preventDefault(); h.classList.add('drop-v'); } }; h.ondragleave = () => h.classList.remove('drop-v'); h.ondrop = e => { e.preventDefault(); h.classList.remove('drop-v'); if (dragId) moveTo(dragId, null, true, h.dataset.tog); }; });
    // ---- papelera
    $('#wk-trash')?.addEventListener('toggle', e => { work.trashOpen = e.currentTarget.open; });
    const purgeVols = async vs => { for (const v of vs) { await deleteChapters(TC.filter(c => c.volume_id === v.id).map(c => c.id), [v.cover_path, ...(v.epub_fonts || []).map(f => pathOf(f.url))]); const { error } = await sb.from('volumes').delete().eq('id', v.id); if (error) throw new Error(errMsg(error)); } };
    on('[data-trc]', async b => { const { error } = await sb.rpc('restore_trash', { p_chapters: [b.dataset.trc], p_volumes: [] }); if (error) throw new Error(errMsg(error)); toast('Capítulo restaurado'); again(); });
    on('[data-trv]', async b => { const { error } = await sb.rpc('restore_trash', { p_chapters: [], p_volumes: [b.dataset.trv] }); if (error) throw new Error(errMsg(error)); toast('Volumen restaurado'); again(); });
    on('[data-purc]', async b => { if (!await confirmObi('¿Borrar definitivamente este capítulo? No se podrá recuperar y sus imágenes sin uso se eliminarán.')) return; await deleteChapters([b.dataset.purc]); again(); });
    on('[data-purv]', async b => { if (!await confirmObi('¿Borrar definitivamente el volumen y sus capítulos? No se podrá recuperar.')) return; await purgeVols(TV.filter(v => v.id === b.dataset.purv)); again(); });
    on('#wk-empty', async () => { if (!await confirmObi('¿Vaciar la papelera? Todo se borrará definitivamente.')) return; await purgeVols(TV); await deleteChapters(TCx.map(c => c.id)); toast('Papelera vaciada'); again(); });
    if (can('delete')) { const oldV = TV.filter(v => !left(v.deleted_at)), oldC = TCx.filter(c => !left(c.deleted_at)); if (oldV.length || oldC.length) (async () => { try { await purgeVols(oldV); if (oldC.length) await deleteChapters(oldC.map(c => c.id)); } catch (e) { console.warn('papelera', e); } })(); }
    app.querySelectorAll('[data-vedit]').forEach(b => b.onclick = () => { const v = V.find(x => x.id === b.dataset.vedit), box = $('#ve-' + v.id); if (!box.hidden) { box.hidden = true; return; }
      box.hidden = false; box.innerHTML = `<div class="imp-fg" style="margin:0">
        <h3 class="wk-blk wide first">Datos del volumen</h3><label>Número de volumen<input name="vnum" type="number" min="1" max="999" step="0.1" inputmode="decimal" value="${v.num}" aria-describedby="wk-vnum-help-${v.id}"><small id="wk-vnum-help-${v.id}">Acepta decimales, por ejemplo 4.5</small></label><label>Título del volumen<input name="title" maxlength="200" value="${esc(v.title && v.title !== String(v.num) ? v.title : '')}" placeholder="Volumen ${v.num}"></label><label>Subtítulo<input name="subtitle" maxlength="200" value="${esc(v.subtitle || '')}"></label>
        <label>Salida en Japón<input name="jp_release" type="date" value="${esc(v.jp_release || '')}"></label><label>Capítulos previstos<input name="planned_chapters" type="number" min="0" max="999" value="${v.planned_chapters ?? ''}"></label>
        <label class="wide">Sinopsis<textarea name="synopsis" rows="3" maxlength="3000">${esc(v.synopsis || '')}</textarea></label>
        <label class="tb-inl wide"><input type="checkbox" name="synopsis_spoiler" ${v.synopsis_spoiler ? 'checked' : ''}> La sinopsis contiene spoilers del volumen anterior</label>
        <label class="tb-inl wide"><input type="checkbox" name="is_final" ${v.is_final ? 'checked' : ''}> Es el último volumen (al publicarlo, la traducción queda como completa)</label>
        <h3 class="wk-blk wide">Quién puede leerlo</h3><div class="wide wk-vacc" style="display:grid;gap:6px">
          <label class="tb-inl"><input type="radio" name="access" value="public" ${(v.access || 'public') === 'public' ? 'checked' : ''}> Público general</label>
          <label class="tb-inl"><input type="radio" name="access" value="donors" ${v.access === 'donors' ? 'checked' : ''}> Solo mecenas, de cualquier nivel</label>
          <label class="tb-inl"><input type="radio" name="access" value="tier" ${v.access === 'tier' ? 'checked' : ''}> Desde el nivel <select name="access_tier" style="width:auto"><option value="">Cargando niveles…</option></select></label>
          <span class="wk-vau" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center" ${(v.access || 'public') === 'public' ? 'hidden' : ''}>
            <label class="tb-inl"><input type="checkbox" name="unlock_auto" ${v.access_until ? 'checked' : ''}> Programar liberación pública (opcional)</label>
            <span class="wk-vdate" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap" ${v.access_until ? '' : 'hidden'}><label class="tb-inl">Abrir a todo público el <input type="datetime-local" name="access_until" value="${v.access_until ? toLocal(v.access_until) : ''}" style="width:auto"></label>${tzHint()}</span>
            <span class="mono" style="font-size:12px">Sin programación: el volumen y TODOS sus capítulos seguirán restringidos hasta que el equipo los libere manualmente. Cada capítulo conserva además su propia programación de publicación.</span>
          </span>
          <span class="mono" style="font-size:12px">El equipo siempre lo ve. Los lectores sin acceso lo ven bloqueado con el enlace para apoyar. Puedes cambiarlo cuando quieras, también después de publicado.</span></div>
        <h3 class="wk-blk wide">Portada</h3><div class="wide wk-vcov"><span class="wk-vcp" id="vcp-${v.id}" style="${v.cover_path ? `background-image:url('${esc(media(v.cover_thumb_path || v.cover_path))}')` : ''}">${v.cover_path ? '' : 'Sin portada'}</span>
          <span style="display:grid;gap:6px"><b style="font-size:13px">Portada del volumen</b><span class="mono" style="font-size:12px">JPG, PNG o WebP · máx. 8 MB · se recomienda vertical 2:3 (por ejemplo 1200 × 1800 px).</span>
          <span style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <label class="btn ghost sm" style="cursor:pointer">${v.cover_path ? 'Subir otra portada' : 'Subir portada'}<input type="file" name="cover" accept="image/jpeg,image/png,image/webp" hidden></label>
            <button type="button" class="btn ghost sm" data-vgallery aria-expanded="false" aria-controls="vgallery-${v.id}">▦ Elegir de Multimedia</button>
            ${v.cover_path ? '<button type="button" class="lnk danger" data-vcovdel>Quitar portada</button>' : ''}
            <span class="mono" id="vcs-${v.id}" role="status"></span>
          </span></span>
          <div class="wide wk-vgallery" id="vgallery-${v.id}" hidden aria-label="Portadas de la galería multimedia de esta obra"></div>
        </div>
        <h3 class="wk-blk wide">Sitio del traductor</h3><div class="wide wk-vext"><label class="tb-inl"><input type="checkbox" name="ext_on" ${v.external_url ? 'checked' : ''}> Volumen disponible en el sitio del traductor</label>
          <div class="wk-vexf" ${v.external_url ? '' : 'hidden'}>
            <label>Enlace del volumen<input name="external_url" type="url" inputmode="url" maxlength="500" placeholder="https://tu-sitio.com/obra/volumen-${v.num}" value="${esc(v.external_url || '')}"></label>
            <label>Nombre del sitio<input name="external_site" maxlength="60" placeholder="${esc(T.team.name)}" value="${esc(v.external_site || '')}"></label>
            <label class="tb-inl"><input type="radio" name="external_only" value="1" ${v.external_only !== false ? 'checked' : ''}> Se lee solo en su sitio: El Obi del Lector muestra el volumen y un botón «Leer en el sitio del traductor».</label>
            <label class="tb-inl"><input type="radio" name="external_only" value="0" ${v.external_only === false ? 'checked' : ''}> También se lee aquí: el enlace aparece como opción adicional.</label></div></div>
        <span class="wide" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sm" data-vsave>Guardar volumen</button><button class="btn ghost sm" data-vcancel>Cancelar</button><button type="button" class="btn ghost sm" data-vsep title="Detecta imágenes usadas como separadores en los capítulos de este volumen">Separadores</button></span></div>`;
      const tierSel = box.querySelector('[name=access_tier]'), auBox = box.querySelector('.wk-vau');
      const unlockAuto = box.querySelector('[name=unlock_auto]'), unlockDate = box.querySelector('.wk-vdate');
      unlockAuto.onchange = () => { unlockDate.hidden = !unlockAuto.checked; if (unlockAuto.checked) box.querySelector('[name=access_until]').focus(); };
      box.querySelectorAll('[name=access]').forEach(r => r.onchange = () => { auBox.hidden = r.value === 'public' && r.checked; if (r.value === 'tier' && r.checked) tierSel.focus(); });
      sb.from('patreon_tiers').select('id,name,price_usd').eq('team_id', T.team.id).order('price_usd').then(({ data: tiers }) => { const L2 = tiers || [];
        tierSel.innerHTML = L2.length ? L2.map(t => `<option value="${t.price_usd}" ${v.access_min_price != null && +v.access_min_price === +t.price_usd ? 'selected' : ''}>${esc(t.name)} · ${t.price_usd} USD</option>`).join('') : '<option value="">Aún no hay niveles de Patreon</option>';
        if (!L2.length) { tierSel.disabled = true; const tr = box.querySelector('[name=access][value=tier]'); tr.disabled = true; } });
      const extOn = box.querySelector('[name=ext_on]'); extOn.onchange = () => { box.querySelector('.wk-vexf').hidden = !extOn.checked; if (extOn.checked) box.querySelector('[name=external_url]').focus(); };
      const {setCover,showCover}=bindVolumeCoverGallery({
        sb,teamId:T.team.id,series:s,volume:v,box,busy,toast,confirmObi,media,esc,errMsg
      });
      box.querySelector('[name=cover]').onchange = e => { const file = e.target.files[0]; e.target.value = ''; if (!file) return; const st2 = $('#vcs-' + v.id);
        busy(null, async () => { if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Usa JPG, PNG o WebP'); if (file.size > LIMITS.image) throw new Error('La imagen pesa más de 8 MB');
          st2.textContent = 'Preparando portada…'; const prepared = await optimizeStudioCover(file); const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[prepared.type], path = `${T.team.id}/obras/${s.slug}/vol-${v.num}/portada-${Date.now()}.${ext}`;
          const { error } = await sb.storage.from('obi-media').upload(path, prepared, { contentType: prepared.type, cacheControl: '31536000' }); if (error) { st2.textContent = ''; throw new Error(errMsg(error)); }
          await setCover(path); showCover(path); st2.textContent = '✓ Portada guardada';
          if (!s.cover_path && await confirmObi('La obra aún no tiene portada. ¿Usar también esta?')) await sb.from('series').update({ cover_path: path }).eq('id', s.id);
          toast('Portada del volumen ' + v.num + ' actualizada'); }).then(() => { if (!st2.textContent.startsWith('✓')) st2.textContent = ''; }); };
      box.querySelector('[data-vcovdel]')?.addEventListener('click', e => busy(e.currentTarget, async () => { if (!await confirmObi('¿Quitar la portada de este volumen?')) return; await setCover(null); toast('Portada quitada'); again(); }));
      const f = k => box.querySelector(`[name=${k}]`);
      box.querySelector('[data-vcancel]').onclick = () => { box.hidden = true; };
      box.querySelector('[data-vsep]').onclick = e => busy(e.currentTarget, async () => { const { reviewVolume } = await import('./separators.js?v=1');
        await reviewVolume({ sb, esc, toast, busy, PUB, T, can, errMsg, box, series: s, volume: v }); });
      box.querySelector('[data-vsave]').onclick = e => busy(e.currentTarget, async () => {
        const patch = { title: f('title').value.trim() || String(v.num), subtitle: f('subtitle').value.trim() || null, jp_release: f('jp_release').value || null, planned_chapters: f('planned_chapters').value === '' ? null : Math.max(0, +f('planned_chapters').value), synopsis: f('synopsis').value.trim() || null, synopsis_spoiler: f('synopsis_spoiler').checked, is_final: f('is_final').checked };
        if (f('ext_on').checked) { const u2 = f('external_url').value.trim(); if (!/^https:\/\/[^\s/]+\.[^\s]{2,}/i.test(u2)) throw new Error('Escribe el enlace completo del volumen, empezando por https://'); Object.assign(patch, { external_url: u2, external_site: f('external_site').value.trim() || null, external_only: box.querySelector('[name=external_only]:checked')?.value !== '0' }); }
        else Object.assign(patch, { external_url: null, external_site: null, external_only: false });
        const acc = box.querySelector('[name=access]:checked')?.value || 'public';
        if (acc === 'tier' && !tierSel.value) throw new Error('Elige desde qué nivel se puede leer');
        const au = acc === 'public' || !unlockAuto.checked ? null : fromLocal(f('access_until').value);
        if (au && new Date(au) <= new Date() && !await confirmObi('La fecha de liberación pública ya pasó: se abrirá este volumen y todos sus capítulos. ¿Continuar?')) return;
        Object.assign(patch, { access: acc, access_min_price: acc === 'tier' ? +tierSel.value : null, access_until: au });
        const nn = parseVolumeNumber(f('vnum').value);
        if (nn !== v.num) { if (!(nn >= 1 && nn <= 999)) throw new Error('El número de volumen va de 1 a 999');
          const live = V.find(x => x.id !== v.id && x.num === nn), gone = (TV || []).find(x => x.id !== v.id && x.num === nn);
          if (live && !await confirmObi(`Ya existe el Volumen ${nn}. ¿Intercambiar números? El Volumen ${nn} pasará a ser el ${v.num}.`)) return;
          if (!live && gone && !await confirmObi(`Hay un Volumen ${nn} en la papelera. Pasará a ser el ${v.num} para dejar libre el número. ¿Continuar?`)) return;
          if (patch.title === String(v.num)) patch.title = String(nn);
          const r = await sb.rpc('renumber_volume', { p_volume: v.id, p_num: nn }); if (r.error) throw new Error(errMsg(r.error)); }
        const { error } = await sb.from('volumes').update(patch).eq('id', v.id); if (error) throw new Error(errMsg(error)); toast((nn !== v.num ? `Volumen guardado · ahora es el Volumen ${nn}` : 'Volumen guardado') + (acc !== (v.access || 'public') ? ' · acceso: ' + ({ public: 'público general', donors: 'solo mecenas', tier: 'desde ' + (tierSel.selectedOptions[0]?.textContent || 'el nivel elegido') })[acc] : '')); again(); });
    });
    if (tab === 'media') {
      const ytId = u => (String(u || '').match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || [])[1] || null; const PLAT = [['crunchyroll','Crunchyroll','#f59e7a'],['netflix','Netflix','#f29bb0'],['prime','Prime Video','#8cc3f2'],['disney','Disney+','#8cc3f2'],['hidive','HIDIVE','#a9d18e'],['youtube','YouTube','#f29bb0'],['max','Max','#c9a8f2'],['otro','Otro','#a9d18e']], VK = [['opening','Opening'],['ending','Ending'],['trailer','Tráiler'],['avance','Avance'],['pv','PV'],['ost','Música'],['otro','Video']];
      const M = { anime: [], videos: [], gallery: [] }; let mDirty = false, loaded = false;
      const okU = u => /^https:\/\/[^\s/]+\.[^\s]{2,}/i.test((u || '').trim()), ed = can('edit');
      const row = (inner, i, key) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:start;padding:10px;border:1px solid #2f2a20;background:#16140f">${inner}<span style="display:flex;gap:6px">${ed ? `<button type="button" class="ed-btn" data-mu="${key}|${i}" ${i ? '' : 'disabled'} aria-label="Subir">↑</button><button type="button" class="lnk danger" data-mx="${key}|${i}">Quitar</button>` : ''}</span></div>`;
      const draw = () => { const W = $('#wk-media'); if (!W) return; const dis = ed ? '' : 'disabled';
        W.innerHTML = `<div class="wk-dat">
        <section class="wk-box"><h2>Anime</h2><small class="mono">Dónde ver la adaptación. Aparece en la ficha pública como «Ver el anime».</small><div style="display:grid;gap:8px;margin-top:8px">
          ${M.anime.map((a, i) => row(`<span style="display:grid;gap:6px"><select data-m="anime|${i}|platform" ${dis}>${PLAT.map(([k, l]) => `<option value="${k}" ${a.platform === k ? 'selected' : ''}>${l}</option>`).join('')}</select><input data-m="anime|${i}|url" type="url" placeholder="https://…" value="${esc(a.url || '')}" ${dis}><input data-m="anime|${i}|label" maxlength="60" placeholder="Texto opcional (ej. Temporada 1, Latino)" value="${esc(a.label || '')}" ${dis}></span>`, i, 'anime')).join('') || '<p class="mono" style="margin:0">Sin enlaces.</p>'}
          ${ed && M.anime.length < 10 ? '<button type="button" class="btn ghost sm" data-madd="anime">＋ Agregar plataforma</button>' : ''}</div></section>
        <section class="wk-box"><h2>Videos</h2><small class="mono">Openings, endings, tráileres, avances… Los de YouTube se reproducen en la ficha; los demás aparecen como enlace.</small><div style="display:grid;gap:8px;margin-top:8px">
          ${M.videos.map((v, i) => { const id = ytId(v.url); return row(`<span style="display:grid;grid-template-columns:${id ? '96px ' : ''}minmax(0,1fr);gap:10px">${id ? `<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" style="width:96px;aspect-ratio:16/9;object-fit:cover">` : ''}<span style="display:grid;gap:6px"><select data-m="videos|${i}|kind" ${dis}>${VK.map(([k, l]) => `<option value="${k}" ${v.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select><input data-m="videos|${i}|url" type="url" placeholder="https://www.youtube.com/watch?v=…" value="${esc(v.url || '')}" ${dis}><input data-m="videos|${i}|title" maxlength="100" placeholder="Título (ej. Opening 1 · «Nombre de la canción»)" value="${esc(v.title || '')}" ${dis}></span></span>`, i, 'videos'); }).join('') || '<p class="mono" style="margin:0">Sin videos.</p>'}
          ${ed && M.videos.length < 24 ? '<button type="button" class="btn ghost sm" data-madd="videos">＋ Agregar video</button>' : ''}</div></section>
        <section class="wk-box" style="grid-column:1/-1"><h2>Galería</h2><small class="mono">Ilustraciones, portadas alternativas, arte promocional. JPG, PNG o WebP · máx. 8 MB cada una · hasta 40.</small>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:10px">${M.gallery.map((g, i) => `<figure style="margin:0;display:grid;gap:6px;padding:6px;border:1px solid #2f2a20;background:#16140f"><img src="${esc(media(g.path))}" alt="" loading="lazy" style="width:100%;aspect-ratio:3/4;object-fit:cover;background:#0d0c0a"><input data-m="gallery|${i}|caption" maxlength="120" placeholder="Pie de imagen" value="${esc(g.caption || '')}" style="font-size:12px;padding:5px" ${dis}>${ed ? `<span style="display:flex;justify-content:space-between"><button type="button" class="ed-btn" data-mu="gallery|${i}" ${i ? '' : 'disabled'} aria-label="Mover antes">←</button><button type="button" class="lnk danger" data-mx="gallery|${i}">Quitar</button></span>` : ''}</figure>`).join('')}
            ${ed && M.gallery.length < 40 ? `<label style="display:flex;align-items:center;justify-content:center;aspect-ratio:3/4;border:2px dashed #3d3628;cursor:pointer;text-align:center;font-weight:600;font-size:13px;padding:8px">＋ Subir imágenes<input type="file" id="mg-up" accept="image/jpeg,image/png,image/webp" multiple hidden></label>` : ''}</div>${ed && M.gallery.length < 40 ? '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px"><button type="button" class="btn ghost sm" id="mg-lib">▦ Elegir de Multimedia</button><span class="mono" style="font-size:12px">Usa ilustraciones que ya subiste con los volúmenes de esta obra.</span></div><div id="mg-pick"></div>' : ''}<span class="mono" id="mg-st" style="font-size:12px"></span></section>
        ${ed ? `<div class="wk-save"><span class="mono" id="m-dirty">${mDirty ? 'Cambios sin guardar' : ''}</span><button class="btn" id="m-save" ${mDirty ? '' : 'disabled'}>Guardar anime y galería</button></div>` : ''}</div>`;
        const mark = () => { mDirty = true; const d = $('#m-dirty'); if (d) d.textContent = 'Cambios sin guardar'; const b = $('#m-save'); if (b) b.disabled = false; };
        W.querySelectorAll('[data-m]').forEach(el => el[el.tagName === 'SELECT' ? 'onchange' : 'oninput'] = () => { const [k, i, f] = el.dataset.m.split('|'); M[k][+i][f] = el.value; mark(); if (k === 'videos' && f !== 'title') { el.onblur = draw; } if (el.tagName === 'SELECT') draw(); });
        W.querySelectorAll('[data-madd]').forEach(b => b.onclick = () => { const k = b.dataset.madd; M[k].push(k === 'anime' ? { platform: PLAT.find(p => !M.anime.some(a => a.platform === p[0]))?.[0] || 'otro', url: '', label: '' } : { kind: 'opening', url: '', title: '' }); mDirty = true; draw(); });
        W.querySelectorAll('[data-mx]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.mx.split('|'); M[k].splice(+i, 1); mDirty = true; draw(); });
        W.querySelectorAll('[data-mu]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.mu.split('|'), n = +i; [M[k][n - 1], M[k][n]] = [M[k][n], M[k][n - 1]]; mDirty = true; draw(); });
        $('#mg-lib')?.addEventListener('click', () => busy($('#mg-lib'), async () => {
          const box = $('#mg-pick'), root = `${T.team.id}/obras/${s.slug}`, IMG = /\.(jpe?g|png|webp|gif|avif)$/i;
          const { data: dl, error } = await sb.storage.from('obi-media').list(root, { limit: 200, sortBy: { column: 'name', order: 'asc' } }); if (error) throw new Error(errMsg(error));
          const dirs = (dl || []).filter(x => !x.id).map(x => x.name).sort((a, b) => (+(b.match(/\d+/) || [0])[0]) - (+(a.match(/\d+/) || [0])[0]));
          if (!dirs.length) { box.innerHTML = '<p class="mono" style="font-size:12px">Esta obra aún no tiene carpetas en Multimedia. Se crean al importar un volumen.</p>'; return; }
          const sel = new Set(), have = new Set(M.gallery.map(g => g.path));
          const show = async dir => { box.innerHTML = '<p class="mono" style="font-size:12px">Cargando…</p>';
            const { data: fl } = await sb.storage.from('obi-media').list(root + '/' + dir, { limit: 500, sortBy: { column: 'name', order: 'asc' } });
            const imgs = (fl || []).filter(x => x.id && IMG.test(x.name)).map(x => root + '/' + dir + '/' + x.name);
            box.innerHTML = `<div style="display:grid;gap:10px;margin-top:10px;padding:12px;border:1px solid #3d3628;background:#14120d">
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="mono" style="font-size:12px">Carpeta <select id="mg-dir" style="width:auto">${dirs.map(d => `<option value="${esc(d)}" ${d === dir ? 'selected' : ''}>${esc(/^vol-\d+$/.test(d) ? 'Volumen ' + d.slice(4) : d)}</option>`).join('')}</select></label><span class="mono" style="font-size:12px" id="mg-n">${imgs.length} imágenes · elige las que quieras</span></div>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;max-height:420px;overflow:auto">${imgs.map(p => `<button type="button" data-pk="${esc(p)}" ${have.has(p) ? 'disabled title="Ya está en la galería"' : ''} aria-pressed="false" style="position:relative;padding:0;aspect-ratio:3/4;border:2px solid #2f2a20;background:#0d0c0a url('${esc(media(p))}') center/cover;cursor:pointer;${have.has(p) ? 'opacity:.35;cursor:default' : ''}"><span aria-hidden="true" style="position:absolute;top:4px;right:4px;width:22px;height:22px;display:none;align-items:center;justify-content:center;background:var(--gold);color:#0d0c0a;font-weight:700">✓</span></button>`).join('') || '<p class="mono" style="font-size:12px">No hay imágenes en esta carpeta.</p>'}</div>
              <span style="display:flex;gap:8px"><button type="button" class="btn sm" id="mg-addsel" disabled>Agregar seleccionadas</button><button type="button" class="btn ghost sm" id="mg-close">Cerrar</button></span></div>`;
            $('#mg-dir').onchange = e => { sel.clear(); show(e.target.value); };
            $('#mg-close').onclick = () => { box.innerHTML = ''; };
            box.querySelectorAll('[data-pk]:not([disabled])').forEach(b => b.onclick = () => { const p = b.dataset.pk, on = !sel.has(p);
              if (on && M.gallery.length + sel.size >= 40) return toast('La galería admite hasta 40 imágenes');
              on ? sel.add(p) : sel.delete(p); b.setAttribute('aria-pressed', on); b.style.borderColor = on ? 'var(--gold)' : '#2f2a20'; b.firstElementChild.style.display = on ? 'flex' : 'none';
              const a = $('#mg-addsel'); a.disabled = !sel.size; a.textContent = sel.size ? `Agregar ${sel.size} seleccionada${sel.size === 1 ? '' : 's'}` : 'Agregar seleccionadas'; });
            $('#mg-addsel').onclick = () => { sel.forEach(path => M.gallery.push({ path, caption: '' })); toast(sel.size + (sel.size === 1 ? ' imagen agregada' : ' imágenes agregadas') + ' · pulsa «Guardar anime y galería»'); mDirty = true; draw(); }; };
          show(dirs[0]); }));
        $('#mg-up')?.addEventListener('change', e => { const files = [...e.target.files].slice(0, 40 - M.gallery.length); e.target.value = ''; if (!files.length) return; busy(null, async () => { const st2 = $('#mg-st');
          for (const [n, f0] of files.entries()) { if (!/^image\/(jpeg|png|webp)$/.test(f0.type)) { toast(f0.name + ': usa JPG, PNG o WebP'); continue; } if (f0.size > LIMITS.image) { toast(f0.name + ' pesa más de 8 MB'); continue; }
            if (st2) st2.textContent = `Preparando ${n + 1} de ${files.length}…`;
            // Galería: WebP hasta 2000×2800 px solo si ahorra ≥20 %; nunca se recomprime un WebP.
            const f = await optimizeStudioCover(f0, 2000, 2800, { quality: .88, minSaving: .2, reencodeWebp: false });
            if (st2) st2.textContent = `Subiendo ${n + 1} de ${files.length}…`; const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[f.type], path = `${T.team.id}/obras/${s.slug}/galeria/${Date.now()}-${n}.${ext}`;
            const { error } = await sb.storage.from('obi-media').upload(path, f, { contentType: f.type, cacheControl: '31536000' }); if (error) { toast(errMsg(error)); continue; } M.gallery.push({ path, caption: '' }); }
          mDirty = true; draw(); toast('Imágenes subidas · pulsa «Guardar anime y galería»'); }); });
        $('#m-save')?.addEventListener('click', e => busy(e.currentTarget, async () => {
          const bad = [...M.anime, ...M.videos].find(x => !okU(x.url)); if (bad) throw new Error('Revisa los enlaces: todos deben empezar por https://');
          const mediaV = { anime: M.anime.map(a => ({ platform: a.platform, url: a.url.trim(), label: (a.label || '').trim() })), videos: M.videos.map(v => ({ kind: v.kind, url: v.url.trim(), title: (v.title || '').trim() })), gallery: M.gallery.map(g => ({ path: g.path, caption: (g.caption || '').trim() })) };
          const { data: up, error } = await sb.from('series').update({ media: mediaV }).eq('id', s.id).select('id'); if (error) throw new Error(/media/.test(error.message || '') ? 'Falta ejecutar el SQL 20261112_anime_galeria.sql' : errMsg(error)); if (!up?.length) throw new Error('No se guardó (permiso de la tabla «series»)');
          mDirty = false; toast('Anime y galería guardados'); draw(); })); };
      sb.from('series').select('media').eq('id', s.id).maybeSingle().then(({ data, error }) => { const m = data?.media || {}; ['anime', 'videos', 'gallery'].forEach(k => { M[k] = Array.isArray(m[k]) ? [...m[k]] : []; }); loaded = true; draw(); if (error && /media/.test(error.message || '')) toast('Falta ejecutar el SQL 20261112_anime_galeria.sql'); });
      const leaveM = e => { if (mDirty && document.body.contains($('#m-save'))) { e.preventDefault(); e.returnValue = ''; } else removeEventListener('beforeunload', leaveM); }; addEventListener('beforeunload', leaveM);
    }
    if (tab === 'avisos') {
      const latestRelease=(Array.isArray(s.theme?.editorial_releases)?s.theme.editorial_releases:[]).slice().sort((a,b)=>new Date(b.starts_at)-new Date(a.starts_at))[0];
      const releaseInfo=$('#wk-release-info');
      if(releaseInfo) releaseInfo.innerHTML=latestRelease ? '<p class="mono">'+esc(latestRelease.text||'Sin anuncio destacado')+' · '+esc(latestRelease.kind==='volume'?'Volumen':'Capítulo')+' · '+esc(latestRelease.days?latestRelease.days+' días':'Sin etiqueta')+'</p><small class="mono">Hasta '+esc(latestRelease.expires_at?fmtTz(latestRelease.expires_at):'sin etiqueta')+'</small>'+(can('edit')?'<button type="button" class="btn ghost sm" id="wk-release-edit">Editar anuncio</button>':'') : '<p class="mono">Las nuevas publicaciones aparecerán aquí.</p>';
      $('#wk-release-edit')?.addEventListener('click',async()=>{ if(!latestRelease)return; const x=await askEditorialAnnouncement({esc,kind:latestRelease.kind,title:'Aviso de la última publicación',initial:latestRelease}); if(!x)return; try{await saveEditorialRecord(sb,s.id,x,{kind:latestRelease.kind,id:latestRelease.id,startsAt:latestRelease.starts_at});toast('Anuncio editorial actualizado');again();}catch(e){toast(errMsg(e))} });
      // ---- aviso en actualizaciones (se guarda aparte, en series.theme.update_tag)
      let utDirty = false; const UT = Object.assign({ on: false, text: '', color: wcolor(s), style: 'solid', until: '', season: false }, s.theme?.update_tag || {});
      const UT_PRE = ['Nuevo volumen', 'Nuevo nivel', 'Capítulo extra', 'Volumen completo', 'Final', 'De regreso'], UT_COL = ['#f2c230', '#d9922b', '#f59e7a', '#c9a8f2', '#8cc3f2', '#a9d18e', wcolor(s)];
      const drawUT = () => { const box = $('#wk-utag-b'); if (!box) return; const ed = can('edit') ? '' : 'disabled';
        const pv = utagOn({ ...UT, on: true }) ? utagHTML(UT) : '<span class="mono" style="font-size:12px;margin-left:8px">(escribe un texto)</span>';
        box.innerHTML = `<div style="display:grid;gap:10px;margin-top:8px">
          <label class="tb-inl"><input type="checkbox" id="ut-on" ${UT.on ? 'checked' : ''} ${ed}> Mostrar el aviso</label>
          <label>Texto<input id="ut-t" maxlength="24" value="${esc(UT.text)}" placeholder="Nuevo volumen" ${ed}></label>
          <div class="ed-chips">${UT_PRE.map(p => `<button type="button" class="ed-chip ${UT.text === p ? 'on' : ''}" data-utp="${esc(p)}" ${ed}>${esc(p)}</button>`).join('')}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="mono" style="font-size:12px">Color</span>${[...new Set(UT_COL)].map(c => `<button type="button" data-utc="${c}" aria-label="Color ${c}" aria-pressed="${UT.color === c}" style="width:26px;height:26px;background:${c};border:2px solid ${UT.color === c ? '#f3ecd9' : 'transparent'};outline:1px solid #3d3628;cursor:pointer" ${ed}></button>`).join('')}<input type="color" id="ut-c" value="${esc(UT.color)}" aria-label="Otro color" style="width:34px;height:28px;padding:0;border:1px solid #3d3628;background:none" ${ed}></div>
          <div style="display:flex;gap:14px;flex-wrap:wrap"><label class="tb-inl"><input type="radio" name="ut-s" value="solid" ${UT.style !== 'outline' ? 'checked' : ''} ${ed}> Sólido</label><label class="tb-inl"><input type="radio" name="ut-s" value="outline" ${UT.style === 'outline' ? 'checked' : ''} ${ed}> Contorno</label></div>
          <label class="tb-inl"><input type="checkbox" id="ut-sea" ${UT.season ? 'checked' : ''} ${ed}> Adaptar el color al tema de temporada<small class="mono" style="display:block">Mientras haya una temporada activa (Otoño, Navidad…) el aviso toma su color; fuera de temporada usa el color elegido.</small></label>
          <label>Mostrar hasta<input type="date" id="ut-u" value="${esc(UT.until || '')}" style="width:auto" ${ed}><small class="mono">Obligatorio: selecciona una fecha futura para ocultarlo automáticamente.</small></label>
          ${can('edit') ? '<span style="display:flex;gap:8px;align-items:center"><button type="button" class="btn sm" id="ut-save">Guardar aviso</button><span class="mono" id="ut-st"></span></span>' : ''}</div>`;
        const pvb = $('#wk-utag-pv'); if (pvb) { const ttl = esc(s.title), cov = s.cover_path ? `background:url('${esc(media(s.cover_path))}') center/cover` : 'background:#2f2a20';
          pvb.innerHTML = `<div style="display:grid;gap:14px"><div><span class="mono" style="font-size:12px">INICIO · ÚLTIMAS ACTUALIZACIONES</span>
            <div style="margin-top:6px;padding:10px 12px;background:#0d0c0a;border:1px solid #2f2a20;display:flex;align-items:center;gap:10px"><i style="width:4px;align-self:stretch;background:${esc(wcolor(s))}"></i><span style="flex:1;min-width:0"><b>${ttl}</b>${pv}<br><span class="mono" style="font-size:12px">Cap. 12 — Ejemplo</span></span><span class="mono" style="font-size:12px">hace 2 h</span></div></div>
            <div><span class="mono" style="font-size:12px">LANZAMIENTOS</span>
            <div style="margin-top:6px;padding:12px;background:#0d0c0a;border:1px solid #2f2a20;display:grid;grid-template-columns:56px minmax(0,1fr);gap:12px;align-items:start"><span style="width:56px;height:80px;${cov}"></span><span><b style="font-size:16px">${ttl}</b>${pv}<br><span class="mono" style="font-size:12px">Novela ligera · ${esc(T.team?.name || '')}</span></span></div></div>
            ${UT.on ? '' : '<p class="mono" style="font-size:12px;margin:0">El aviso está apagado: actívalo con «Mostrar el aviso» y guarda.</p>'}</div>`; }
        const dirtyUT = () => { utDirty = true; const e = $('#ut-st'); if (e) e.textContent = 'Cambios sin guardar'; }; if (utDirty) { const e = $('#ut-st'); if (e) e.textContent = 'Cambios sin guardar'; }
        $('#ut-on')?.addEventListener('change', e => { UT.on = e.target.checked; drawUT(); dirtyUT(); });
        $('#ut-t')?.addEventListener('input', e => { UT.text = e.target.value; const t = $('#wk-utag-pv'); if (t) t.querySelectorAll('.ob-utag').forEach(x => x.textContent = e.target.value.trim().slice(0, 24)); dirtyUT(); });
        $('#ut-t')?.addEventListener('change', () => { drawUT(); dirtyUT(); });
        box.querySelectorAll('[data-utp]').forEach(b => b.onclick = () => { UT.text = b.dataset.utp; UT.on = true; drawUT(); dirtyUT(); });
        box.querySelectorAll('[data-utc]').forEach(b => b.onclick = () => { UT.color = b.dataset.utc; drawUT(); dirtyUT(); });
        $('#ut-c')?.addEventListener('change', e => { UT.color = e.target.value; drawUT(); dirtyUT(); });
        box.querySelectorAll('[name=ut-s]').forEach(r => r.onchange = () => { UT.style = r.value; drawUT(); dirtyUT(); });
        $('#ut-u')?.addEventListener('change', e => { UT.until = e.target.value; dirtyUT(); });
        $('#ut-sea')?.addEventListener('change', e => { UT.season = e.target.checked; drawUT(); dirtyUT(); });
        $('#ut-save')?.addEventListener('click', e => busy(e.currentTarget, async () => {
          if (UT.on && !UT.text.trim()) throw new Error('Escribe el texto del aviso');
          if (UT.on && (!UT.until || new Date(UT.until+'T23:59:59') <= new Date())) throw new Error('Indica una fecha futura de caducidad para este aviso');
          const { data: cur, error: e1 } = await sb.from('series').select('theme').eq('id', s.id).single(); if (e1) throw new Error(errMsg(e1));
          const theme = { ...(cur?.theme || {}), update_tag: { on: !!UT.on, text: UT.text.trim().slice(0, 24), color: UT.color, style: UT.style === 'outline' ? 'outline' : 'solid', until: UT.until || null, season: !!UT.season } };
          const { data: upd, error } = await sb.from('series').update({ theme }).eq('id', s.id).select('id,theme'); if (error) throw new Error(errMsg(error));
          if (!upd?.length || JSON.stringify(upd[0].theme?.update_tag) !== JSON.stringify(theme.update_tag)) throw new Error('La base de datos no guardó el aviso (permiso o regla de la tabla «series»). Revisa con diagnostico_avisos.sql.');
          s.theme = theme; utDirty = false; const st3 = $('#ut-st'); if (st3) st3.textContent = '✓ Guardado'; toast(UT.on ? 'Aviso «' + UT.text.trim() + '» activo en actualizaciones' : 'Aviso oculto'); })); };
      drawUT();
      const leaveUT = e => { if (utDirty && document.body.contains($('#ut-save'))) { e.preventDefault(); e.returnValue = ''; } else removeEventListener('beforeunload', leaveUT); }; addEventListener('beforeunload', leaveUT);
    }
    if (tab === 'accesos') {
      const ed = can('edit'), B = () => $('#wk-lock-b');
      let tiers = [], SA = null, CH = [], VOL = [], connected = false, autoReleaseEnabled = false, dirtyS = false;
      const dirtyV = new Map(), dirtyC = new Map(), expandedGroups = new Map();
      const enc = (a, m) => a === 'tier' ? 'tier:' + (+m).toFixed(2) : a || 'public';
      const dec = v => v.startsWith('tier:') ? ['tier', +v.slice(5)] : [v, null];
      const opts = cur => [['public', 'Público — cualquier lector'], ['donors', 'Mecenas del equipo — cualquier nivel'],
        ...tiers.map(t => ['tier:' + (+t.price_usd).toFixed(2), 'Mecenas desde «' + t.name + '» · US$' + (+t.price_usd).toFixed(2)])]
        .map(([v, name]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(name)}</option>`).join('');
      const day = d => d ? toLocal(d).slice(0, 10) : '';
      const dateOf = str => str ? fromLocal(str + 'T00:00') : null;
      const disable = ed ? '' : 'disabled';
      const locked = x => x && x.access !== 'public' && !(x.access_until && new Date(x.access_until) <= new Date());
      const volume = id => dirtyV.get(id) || VOL.find(v => v.id === id);
      const chapter = c => dirtyC.get(c.id) || c;
      const cause = c => locked(SA) ? 'obra' : locked(volume(c.volume_id)) ? 'volumen' : locked(chapter(c)) ? 'capítulo' : '';
      const totalLocked = () => CH.filter(cause).length;
      const labelAccess = x => !locked(x) ? 'Público' : x.access === 'tier' ? 'Nivel de Patreon' : 'Solo mecenas';
      const changeState = () => dirtyS || dirtyV.size > 0 || dirtyC.size > 0;
      const draftV = v => dirtyV.get(v.id) || { ...v, unlockAuto: !!v.access_until };
      const badge = (x, extra = '', inherited = false) => `<span class="wk-access-badge ${locked(x) || inherited ? 'is-locked' : 'is-public'}">${locked(x) || inherited ? '🔒 ' : '✓ '}${esc(extra || labelAccess(x))}</span>`;
      const mark = () => {
        const label = $('#lk-st'), save = $('#lk-save');
        if (label) label.textContent = changeState() ? 'Cambios sin guardar' : 'Todo guardado';
        if (save) save.disabled = !ed || !changeState();
      };
      const drawL = () => {
        const b = B(); if (!b || !SA) return;
        const workLocked = locked(SA);
        const groups = VOL.map(v => ({ v, list: CH.filter(c => c.volume_id === v.id) }));
        const ungrouped = CH.filter(c => !VOL.some(v => v.id === c.volume_id));
        if (ungrouped.length) groups.push({ v: null, list: ungrouped });
        b.innerHTML = `<div class="wk-access-layout">
          ${!connected ? '<p class="wk-access-warning" role="status">El Patreon de este equipo aún no está conectado. Puedes preparar los permisos, pero nadie podrá acceder como mecenas hasta vincularlo desde «Página del equipo».</p>' : ''}
          <div class="wk-access-summary"><span>${badge(SA)} <b>Obra completa</b></span><span class="mono">${totalLocked()} de ${CH.length} capítulos sujetos a bloqueo efectivo</span></div>
          <section class="wk-access-card" aria-labelledby="wk-access-work-title">
            <div class="wk-access-card-title"><span class="wk-access-step">1</span><div><h3 id="wk-access-work-title">Obra completa</h3><p>Úsalo solo si quieres restringir toda la novela. El permiso se hereda a todos los volúmenes y capítulos.</p></div>${badge(SA)}</div>
            <label class="wk-access-field" for="lk-s">Quién puede leer toda la obra
              <select id="lk-s" ${disable}>${opts(enc(SA.access, SA.access_min_price))}</select>
            </label>
            ${SA.access !== 'public' ? `<div class="wk-access-release">
              <label class="wk-lock-auto mono" for="lk-auto"><input id="lk-auto" type="checkbox" ${autoReleaseEnabled ? 'checked' : ''} ${disable}><span>Hacerla pública automáticamente en una fecha (opcional)</span></label>
              <div class="wk-lock-date" id="lk-sud" ${autoReleaseEnabled ? '' : 'hidden'}><label for="lk-su">Fecha de apertura pública</label><input id="lk-su" type="date" value="${day(SA.access_until)}" ${disable}></div>
              <small class="mono">Si no defines una fecha, permanecerá exclusiva hasta que cambies este permiso.</small>
            </div>` : '<p class="wk-access-note">La obra está abierta. Todavía puedes restringir volúmenes o capítulos concretos abajo.</p>'}
          </section>
          <section class="wk-access-card" aria-labelledby="wk-access-vol-title">
            <div class="wk-access-card-title"><span class="wk-access-step">2</span><div><h3 id="wk-access-vol-title">Volúmenes</h3><p>Restringir un volumen bloquea todos sus capítulos. Los permisos de la obra tienen prioridad.</p></div></div>
            <div class="wk-access-volume-list">${VOL.map(v => { const d = draftV(v), isL = locked(d), count = CH.filter(c => c.volume_id === v.id).length;
              return `<article class="wk-access-volume" data-volume="${v.id}">
                <div class="wk-access-volume-head"><div><b>Volumen ${v.num}${v.title && v.title !== String(v.num) ? ' · ' + esc(v.title) : ''}</b><small class="mono">${count} ${count === 1 ? 'capítulo' : 'capítulos'}</small></div>${badge(d, workLocked ? 'Hereda bloqueo de obra' : '', workLocked)}</div>
                <label class="wk-access-field" for="lk-v-${v.id}">Quién puede leer este volumen
                  <select id="lk-v-${v.id}" data-va="${v.id}" ${disable}>${opts(enc(d.access, d.access_min_price))}</select>
                </label>
                ${d.access !== 'public' ? `<div class="wk-access-release">
                  <label class="wk-lock-auto mono" for="lk-vauto-${v.id}"><input id="lk-vauto-${v.id}" data-vauto="${v.id}" type="checkbox" ${d.unlockAuto ? 'checked' : ''} ${disable}><span>Liberar este volumen automáticamente (opcional)</span></label>
                  <div class="wk-lock-date" ${d.unlockAuto ? '' : 'hidden'}><label for="lk-vuntil-${v.id}">Fecha de apertura pública</label><input id="lk-vuntil-${v.id}" data-vuntil="${v.id}" type="date" value="${day(d.access_until)}" ${disable}></div>
                </div>` : '<small class="wk-access-note">Este volumen no añade un bloqueo propio.</small>'}
                ${workLocked ? '<p class="wk-access-inherited">🔒 Aunque este volumen sea público, la obra completa sigue bloqueada.</p>' : ''}
              </article>`; }).join('') || '<p class="wk-access-note">Todavía no hay volúmenes. Créalos en «Volúmenes y capítulos».</p>'}</div>
          </section>
          <section class="wk-access-card" aria-labelledby="wk-access-ch-title">
            <div class="wk-access-card-title"><span class="wk-access-step">3</span><div><h3 id="wk-access-ch-title">Capítulos individuales</h3><p>Solo restringe un capítulo si quieres que sea diferente del resto. Los candados de obra o volumen se mantienen.</p></div></div>
            <p class="wk-access-note">Las fechas de aquí liberan el acceso público; las fechas de <b>publicación</b> se configuran por separado en el editor.</p>
            <div class="wk-access-chapters">${groups.map(({ v, list }) => { const effective = list.filter(cause).length;
              const local = list.filter(c => locked(chapter(c))).length;
              return `<details class="wk-access-group" data-access-group="${v?.id || '_'}" ${expandedGroups.get(v?.id || '_') ?? (local > 0 && list.length <= 8) ? 'open' : ''}><summary><span><b>${v ? 'Volumen ' + v.num : 'Sin volumen'}</b><small class="mono">${effective} de ${list.length} bloqueados · ${local} con regla propia</small></span><span class="wk-access-chevron">⌄</span></summary>
                <div class="wk-access-ch-list">${list.map(c => { const d = chapter(c), why = cause(c), localLock = locked(d);
                  return `<div class="wk-access-ch-row">
                    <div class="wk-access-ch-identity"><b>Cap. ${c.num} · ${esc(c.title || 'Sin título')}</b><small class="mono">${why ? '🔒 Bloqueado por ' + why : '✓ Acceso público'}${!localLock && why && why !== 'capítulo' ? ' · hereda el candado' : ''}</small></div>
                    <label class="wk-access-field">Acceso de este capítulo<select data-lc="${c.id}" ${disable}>${opts(enc(d.access, d.access_min_price))}</select></label>
                    ${localLock ? `<label class="wk-access-field">Liberación pública (opcional)<input type="date" data-lu="${c.id}" value="${day(d.access_until)}" ${disable}></label>` : '<span class="wk-access-note">Sin bloqueo individual</span>'}
                  </div>`; }).join('') || '<p class="wk-access-note">Este volumen aún no tiene capítulos.</p>'}</div>
              </details>`; }).join('') || '<p class="wk-access-note">Aún no hay capítulos.</p>'}</div>
          </section>
          ${ed ? `<div class="wk-access-save"><span class="mono" id="lk-st"></span><button type="button" class="btn" id="lk-save">Guardar cambios de acceso</button></div>` : ''}
          <p class="wk-access-note">El Patreon general de El Obi del Lector nunca desbloquea contenido. Las descargas exclusivas se configuran en la pestaña «Descargas».</p>
        </div>`;
        mark();
        b.querySelectorAll('[data-access-group]').forEach(group => group.addEventListener('toggle', () => expandedGroups.set(group.dataset.accessGroup, group.open)));
        $('#lk-s')?.addEventListener('change', e => {
          [SA.access, SA.access_min_price] = dec(e.target.value);
          if (SA.access === 'public') SA.access_until = null;
          dirtyS = true; drawL();
        });
        $('#lk-auto')?.addEventListener('change', e => {
          autoReleaseEnabled = e.target.checked;
          if (!autoReleaseEnabled) SA.access_until = null;
          dirtyS = true; drawL();
          if (autoReleaseEnabled) $('#lk-su')?.focus();
        });
        $('#lk-su')?.addEventListener('change', e => {
          SA.access_until = dateOf(e.target.value); dirtyS = true; mark();
        });
        b.querySelectorAll('[data-va]').forEach(x => x.onchange = () => {
          const v = volume(x.dataset.va);
          const d = { ...v, unlockAuto: dirtyV.get(v.id)?.unlockAuto ?? !!v.access_until };
          [d.access, d.access_min_price] = dec(x.value);
          if (d.access === 'public') { d.access_until = null; d.unlockAuto = false; }
          dirtyV.set(v.id, d); drawL();
        });
        b.querySelectorAll('[data-vauto]').forEach(x => x.onchange = () => {
          const v = volume(x.dataset.vauto), d = { ...v, unlockAuto: x.checked };
          if (!d.unlockAuto) d.access_until = null;
          dirtyV.set(v.id, d); drawL();
          if (x.checked) $('#lk-vuntil-' + v.id)?.focus();
        });
        b.querySelectorAll('[data-vuntil]').forEach(x => x.onchange = () => {
          const v = volume(x.dataset.vuntil);
          dirtyV.set(v.id, { ...v, unlockAuto: true, access_until: dateOf(x.value) }); mark();
        });
        b.querySelectorAll('[data-lc]').forEach(x => x.onchange = () => {
          const c = CH.find(c => c.id === x.dataset.lc), d = { ...chapter(c) };
          [d.access, d.access_min_price] = dec(x.value);
          if (d.access === 'public') d.access_until = null;
          dirtyC.set(c.id, d); drawL();
        });
        b.querySelectorAll('[data-lu]').forEach(x => x.onchange = () => {
          const c = CH.find(c => c.id === x.dataset.lu), d = { ...chapter(c), access_until: dateOf(x.value) };
          dirtyC.set(c.id, d); mark();
        });
        $('#lk-save')?.addEventListener('click', e => busy(e.currentTarget, async () => {
          if (dirtyS && locked(SA) && autoReleaseEnabled && !SA.access_until) throw new Error('Elige una fecha para liberar la obra, o desmarca la liberación automática.');
          for (const v of dirtyV.values()) if (locked(v) && v.unlockAuto && !v.access_until) throw new Error('Elige una fecha para liberar el volumen ' + v.num + ', o desmarca la liberación automática.');
          const tz = d => d ? new Date(d).toISOString() : null;
          if (dirtyS) {
            const { data, error } = await sb.from('series').update({ access: SA.access, access_min_price: SA.access === 'tier' ? SA.access_min_price : null, access_until: SA.access === 'public' || !autoReleaseEnabled ? null : tz(SA.access_until) }).eq('id', s.id).select('id');
            if (error || !data?.length) throw new Error(errMsg(error) || 'No se pudo guardar el permiso de la obra.');
            dirtyS = false;
          }
          for (const [id, v] of dirtyV) {
            const { data, error } = await sb.from('volumes').update({ access: v.access, access_min_price: v.access === 'tier' ? v.access_min_price : null, access_until: v.access === 'public' || !v.unlockAuto ? null : tz(v.access_until) }).eq('id', id).eq('series_id', s.id).select('id');
            if (error || !data?.length) throw new Error(errMsg(error) || 'No se pudo guardar el volumen ' + v.num);
            const original = VOL.find(x => x.id === id);
            if (original) Object.assign(original, v);
            dirtyV.delete(id);
          }
          for (const [id, d] of dirtyC) {
            const { data, error } = await sb.from('chapters').update({ access: d.access, access_min_price: d.access === 'tier' ? d.access_min_price : null, access_until: d.access === 'public' ? null : tz(d.access_until) }).eq('id', id).eq('series_id', s.id).select('id');
            if (error || !data?.length) throw new Error(errMsg(error) || 'No se pudo guardar el capítulo ' + d.num);
            const original = CH.find(c => c.id === id);
            if (original) Object.assign(original, d);
            dirtyC.delete(id);
          }
          toast('Permisos de lectura guardados');
          drawL();
        }));
      };
      Promise.all([
        sb.from('series').select('access,access_min_price,access_until').eq('id', s.id).single(),
        readPages((from, to) => sb.from('chapters').select('id,num,title,volume_id,access,access_min_price,access_until').eq('series_id', s.id).is('deleted_at', null).order('num').range(from, to), { size: 250 }),
        sb.from('volumes').select('id,num,title,access,access_min_price,access_until').eq('series_id', s.id).is('deleted_at', null).order('num'),
        sb.from('patreon_tiers').select('name,price_usd').eq('team_id', T.team.id).order('price_usd'),
        sb.from('patreon_public').select('owner').eq('owner', T.team.id).maybeSingle()
      ]).then(([a, chapters, v, t, p]) => {
        if (!B()) return;
        if (a.error || chapters?.error || !Array.isArray(chapters?.data) || v.error || t.error || p.error || !a.data) {
          const cause = a.error || chapters?.error || v.error || t.error || p.error || new Error('Respuesta incompleta de capítulos o datos de obra');
          B().innerHTML = `<p class="wk-access-warning" role="alert">${esc(errMsg(cause))}</p>`;
          return;
        }
        SA = a.data; CH = chapters.data; VOL = v.data || []; tiers = t.data || [];
        connected = !!p.data; autoReleaseEnabled = !!SA.access_until;
        drawL();
      }).catch(e => { if (B()) B().innerHTML = `<p class="wk-access-warning" role="alert">${esc(errMsg(e))}</p>`; });
    }
    if (tab === 'datos') {
      let dirty = false;
      const mark = () => { dirty = true; const d = $('#wk-dirty'); if (d) d.textContent = 'Cambios sin guardar'; };
      const RL = [...(Array.isArray(s.relations) ? s.relations : [])];
        let relStatus = work.relatedSaved?.id === s.id ? work.relatedSaved.text : '';
        if (work.relatedSaved?.id === s.id) delete work.relatedSaved;
        const setRelStatus = (message, isError = false) => {
          relStatus = message; work.relatedEditor?.setStatus(message,isError);
        };
      const relEditor = mountWorkRelationsEditor({
        container: $('#wk-rel-b'), sb, teamId:T.team.id, seriesId:s.id,
        relations:RL, editable:can('edit'), esc, onDirty:mark,
        onSave:() => $('#wk-savebtn')?.click(), initialStatus:relStatus
      });
      work.relatedEditor = relEditor;
        sb.from('series').select('id,title,relations,teams(name)').filter('relations', 'cs', JSON.stringify([{ id: s.id }])).then(({ data }) => { const l = (data || []).filter(x => x.id !== s.id && !RL.some(r => r.id === x.id)); if (!l.length) return; const INV = { precuela: 'Secuela', secuela: 'Precuela', adaptacion: 'Obra original' }, KL = Object.fromEntries(KINDS);
          $('#wk-rel-b')?.insertAdjacentHTML('afterend', `<div style="display:grid;gap:6px;margin-top:12px"><span class="mono" style="font-size:12px">Enlazada desde otras obras · se muestran solas en la ficha pública</span>${l.map(x => { const k = (x.relations || []).find(r => r?.id === s.id)?.kind; return `<div style="display:flex;justify-content:space-between;gap:8px;padding:8px;border:1px dashed #2f2a20"><span><b>${esc(x.title)}</b><br><small class="mono">${esc(x.teams?.name || '')}</small></span><span class="mono" style="font-size:12px">${esc(INV[k] || KL[k] || 'Relacionada')}</span></div>`; }).join('')}</div>`); });

      app.querySelectorAll('[data-d]').forEach(i => i[i.type === 'checkbox' || i.tagName === 'SELECT' ? 'onchange' : 'oninput'] = () => { D[i.dataset.d] = i.type === 'checkbox' ? i.checked : i.value; if (i.dataset.d === 'synopsis') $('#syncount').textContent = i.value.length + ' / 1500'; if (i.dataset.d === 'demographic') $('#wk-dem-desc').textContent = (WORK_DEMOGRAPHICS.find(x => x[0] === i.value) || WORK_DEMOGRAPHICS[0])[2]; mark(); });
      $('#wk-gen-search').oninput = e => { const q = e.target.value.toLocaleLowerCase('es'); $('#wk-gen').querySelectorAll('[data-gen]').forEach(b => b.hidden = !!q && !b.dataset.gen.toLocaleLowerCase('es').includes(q) && !b.classList.contains('on')); };
      $('#wk-gen').onclick = e => { const b = e.target.closest('[data-gen]'); if (!b) return; const g = b.dataset.gen, has = D.genres.includes(g); if (!has && D.genres.length >= 4) return toast('Máximo 4 géneros'); D.genres = has ? D.genres.filter(x => x !== g) : [...D.genres, g]; b.classList.toggle('on', !has); b.setAttribute('aria-pressed', !has); mark(); };
      const drawTags = () => { const box = $('#wk-tags'), inpT = $('#wk-tag'); box.querySelectorAll('span').forEach(x => x.remove()); inpT.insertAdjacentHTML('beforebegin', D.tags.map((t, i) => `<span>#${esc(t)}<button type="button" data-untag="${i}" aria-label="Quitar ${esc(t)}">×</button></span>`).join('')); };
      $('#wk-tags').onclick = e => { const b = e.target.closest('[data-untag]'); if (b) { D.tags.splice(+b.dataset.untag, 1); drawTags(); mark(); } else $('#wk-tag').focus(); };
      $('#wk-tag').onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); const v = e.target.value.trim().replace(/^#/, '').toLowerCase(); if (v && !D.tags.includes(v)) { if (D.tags.length >= 20) return toast('Máximo 20 etiquetas'); D.tags.push(v); drawTags(); mark(); } e.target.value = ''; } };
      on('#wk-savebtn', async () => {
        if (!D.title.trim()) throw new Error('El título no puede quedar vacío');
        const patch = { title: D.title.trim(), short: D.short.trim() || D.title.trim().slice(0, 26), original: D.original.trim() || null, title_romaji: D.title_romaji.trim() || null, publisher: D.publisher.trim() || null, author: D.author.trim() || null, illustrator: D.illustrator.trim() || null, work_type: D.work_type, demographic: D.demographic || null, translation_status: D.translation_status, original_status: D.original_status || null, synopsis: D.synopsis.trim() || null, adult: D.adult, genres: D.genres, tags: D.tags, relations: RL.map(r => ({ id:r.id, kind:r.kind })) };
        const pendingQuery = relEditor?.pendingSearchText();
        if (pendingQuery) {
          const msg = 'La búsqueda «' + pendingQuery.slice(0, 80) + '» no se ha añadido. Pulsa una obra de los resultados antes de guardar.';
          setRelStatus(msg, true); throw new Error(msg);
        }
        try {
          setRelStatus('Guardando y comprobando ' + patch.relations.length + ' obras relacionadas…');
          await saveWorkWithRelations(sb, s.id, T.team.id, patch);
          s.relations = patch.relations; dirty = false;
          work.relatedSaved = { id:s.id, text:'Guardado confirmado en Supabase: ' + patch.relations.length + ' obras relacionadas. Se incluirá en la Bitácora.' };
          toast('Datos y obras relacionadas guardados'); again();
        } catch(error) {
          setRelStatus('No se guardaron las obras relacionadas: ' + errMsg(error), true);
          throw error;
        } });
      const leave = e => { if (dirty && document.body.contains($('#wk-savebtn'))) { e.preventDefault(); e.returnValue = ''; } else removeEventListener('beforeunload', leave); }; addEventListener('beforeunload', leave);
    }
    if (can('edit')) initCollaborationTeamPicker({ sb, input: $('#inv'), list: $('#wk-inv-results'), status: $('#wk-inv-state'), invite: $('#invite'), ownTeamId: T.team.id, seriesId: s.id, collaborations: cols || [], media, toast, busy, onSuccess: again });
    on('[data-revoke]', async b => { if (!await confirmObi(b.textContent.trim() === 'Retirar' ? '¿Retirar la colaboración? El otro equipo dejará de aparecer en los créditos y perderá el acceso a los volúmenes. Recibirá un aviso.' : '¿Cancelar la invitación pendiente? El otro equipo recibirá un aviso.', { title: b.textContent.trim() === 'Retirar' ? 'Retirar colaboración' : 'Revocar invitación', acceptLabel: b.textContent.trim(), danger: true })) return; const { data: revoked, error } = await sb.from('collaborations').update({ status: COLLABORATION_STATUS.revoked }).eq('id', b.dataset.revoke).in('status', [COLLABORATION_STATUS.pending, COLLABORATION_STATUS.active]).select('id').maybeSingle(); if (error) throw error; if (!revoked) throw new Error('No se pudo revocar: la invitación ya cambió o no tienes permiso'); invalidateTeamBase(); toast('Invitación revocada'); again(); });
    on('[data-reinvite]', async b => { const { data, error } = await sb.rpc('invite_series_collaboration', { p_series_id: s.id, p_invited_team: b.dataset.reinvite }); if (error) throw collaborationInviteError(error); toast('Invitación reenviada a ' + (b.dataset.reinviteName || 'el equipo')); again(); });
  }

  async function deleteChapters(ids, extra = []){
    let paths = extra.filter(Boolean);
    if (ids.length) {
      const { data } = await sb.from('chapters').select('body').in('id', ids);
      (data || []).forEach(c => (c.body || []).forEach(b => { const p = pathOf(b.url || b.src); if (p) paths.push(p); }));
      const { error } = await sb.from('chapters').delete().in('id', ids); if (error) throw error;
    }
    paths = [...new Set(paths)]; if (!paths.length) return 0;
    const { data: used } = await sb.rpc('media_in_use', { p_team: T.team.id, p_paths: paths });
    const free = paths.filter(p => !(used || []).includes(p) && p.startsWith(T.team.id + '/'));
    if (free.length) await sb.storage.from('obi-media').remove(free);
    if (free.length) toast(`${free.length} archivos sin uso eliminados`);
    return free.length;
  }

  async function names(ids){
    ids = [...new Set(ids.filter(Boolean))];
    if (!ids.length) return {};
    // No consultar profiles directamente: solo nombres de colegas cuyo equipo comparte sesión.
    const { data, error } = await sb.rpc('studio_profile_names', { p_ids: ids.slice(0, 100) });
    if (error) throw new Error(errMsg(error));
    return Object.fromEntries((data || []).map(p => [p.id, p.username]));
  }
  let editorTask = null;
  async function editor(id){
    if(!app.querySelector('.ed')) app.innerHTML=shell('Editar capítulo','<div class="ed-loading" role="status" aria-label="Cargando editor"><span class="ed-load-bar"></span><span class="ed-load-line"></span><span class="ed-load-page"></span></div>','/estudio/obras');
    if (!editorTask) editorTask = import('./studio-editor.js?v=2')
      .then(m => m.createEditor({ sb, app, $, esc, toast, go, getUser, getMe, url, PUB, media, pathOf, T, can, ensure, fmtTz, fromLocal, toLocal, tzHint, busy, shell, bindPicker, names, home, errMsg, rpc, LIMITS, SEC }))
      .catch(e => { editorTask = null; throw e; });
    return (await editorTask)(id);
  }

  // ---------- EPUB/DOCX/PDF, importación dinámica ----------
  let importerTask = null;
  async function importer(){
    if (!importerTask) importerTask = import('./studio-importer.js?v=8')
      .then(m => m.createImporter({ sb, app, $, esc, toast, go, getUser, getMe, url, PUB, media, pathOf, T, can, ensure, fmtTz, fromLocal, toLocal, tzHint, busy, shell, bindPicker, LIMITS, SEC }))
      .catch(e => { importerTask = null; throw e; });
    return (await importerTask)();
  }

  // ---------- multimedia (módulo diferido) ----------
  let libraryTask = null;
  async function library(folder = '', page = 0){
    if (!libraryTask) libraryTask = import('./studio-media.js?v=1')
      .then(m => m.createLibrary({ sb, app, $, esc, toast, go, getUser, getMe, url, PUB, media, pathOf, T, can, ensure, fmtTz, fromLocal, toLocal, tzHint, busy, shell, bindPicker, errMsg, LIMITS }))
      .catch(e => { libraryTask = null; throw e; });
    return (await libraryTask)(folder, page);
  }

  // ---------- glosario (módulo diferido: studio-glossary.js) ----------
  async function glossary(slug){
    if (!(await ensure())) return;
    const G = await import('./studio-glossary.js?v=1');
    return G.glossaryPage({ sb, app, $, esc, toast, go, T, shell, bindPicker, can, busy, confirmObi, media, errMsg, reload: () => glossary() }, slug);
  }
  // Equipo: roles, tablero, bitácora y perfil
  const PERMS = STUDIO_TEAM_PERMS;
  const SWATCH = ['#f2c230','#d9922b','#f59e7a','#c9a8f2','#8cc3f2','#a9d18e','#a89f8a'];
  const ini = s => (s || '?').replace(/^@/, '').slice(0, 2).toUpperCase();
  const fmtAt = d => fmtTz(d, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const errMsg = e => e?.hint || ({ forbidden: 'No tienes permiso para esta acción', duplicate: 'Ya existe', not_found: 'No se encontró' })[e?.message] || e?.message || 'Error';
  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw new Error(errMsg(error)); return data; };
  async function teamMembers(){
    // Tras SEG-02 Fase C, profiles no es legible directamente.
    // La RPC restringida al mismo equipo devuelve solo nombre y avatar.
    const [{ data: mem, error: memberError }, { data: roles, error: roleError }, { data: identities, error: identityError }] = await Promise.all([
      sb.from('team_members').select('user_id,role,role_id,overrides').eq('team_id', T.team.id),
      sb.from('team_roles').select('id,name,color,description,perms,base,sort').eq('team_id', T.team.id).order('sort'),
      sb.rpc('studio_team_member_profiles', { p_team: T.team.id })]);
    if (memberError || roleError || identityError) throw new Error(errMsg(memberError || roleError || identityError));
    const byId = Object.fromEntries((identities || []).map(p => [p.user_id, { username: p.username, avatar_url: p.avatar_url }]));
    return { mem: (mem || []).map(m => ({ ...m, profiles: byId[m.user_id] || null }))
      .sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : 0) || (a.profiles?.username || '').localeCompare(b.profiles?.username || '')), roles: roles || [] };
  }

  async function team(){
    if (!(await ensure())) return;
    const { mem, roles } = await teamMembers();
    const manage = can('members'), owner = !!T.perms.owner, me = getUser()?.id;
    const rById = Object.fromEntries(roles.map(r => [r.id, r]));
    const gated = r => r?.perms?.members && !owner;
    const open = team.open || null, editing = team.editing ?? null;
    const memberRow = m => {
      const isOwner = m.role === 'owner', r = rById[m.role_id], name = m.profiles?.username || m.user_id.slice(0, 8), self = m.user_id === me;
      const lockSelf = self && !owner, editable = manage && !isOwner && !lockSelf && !gated(r);
      const ov = m.overrides || {}, nov = Object.keys(ov).length;
      return `<div class="tm-row"><span class="tm-av" style="background:${isOwner ? T.team.color || '#f2c230' : r?.color || '#a89f8a'}">${m.profiles?.avatar_url ? `<img src="${esc(m.profiles.avatar_url)}" alt="">` : esc(ini(name))}</span>
        <span class="tm-n"><b>${esc(name)}${self ? ' <small>(tú)</small>' : ''}</b><small>${isOwner ? 'Acceso completo · no se puede modificar' : nov ? nov + (nov === 1 ? ' excepción' : ' excepciones') + ' sobre su rol' : 'Permisos de su rol'}</small></span>
        <span>${editable ? `<select data-mrole="${m.user_id}" aria-label="Rol de ${esc(name)}">${roles.map(x => `<option value="${x.id}" ${x.id === m.role_id ? 'selected' : ''} ${gated(x) ? 'disabled' : ''}>${esc(x.name)}</option>`).join('')}</select>` : `<b style="color:${isOwner ? T.team.color || '#f2c230' : r?.color || '#a89f8a'}">${isOwner ? 'Propietario' : esc(r?.name || ROLE_L[m.role] || 'Sin rol')}</b>`}</span>
        <span class="tm-a">${editable ? `<button class="lnk" data-mx="${m.user_id}" aria-expanded="${open === m.user_id}">Excepciones</button><button class="lnk danger" data-mrm="${m.user_id}">Retirar</button>` : self && !isOwner ? '<button class="lnk danger" data-leave="1">Salir del equipo</button>' : ''}</span>
        ${open === m.user_id && editable ? `<div class="tm-ov"><p class="mono">Cada permiso puede seguir al rol, permitirse o negarse solo para esta persona.</p>${PERMS.filter(([k]) => k !== 'view').map(([k, l]) => { const v = ov[k], base = !!r?.perms?.[k], st = v === true ? 'allow' : v === false ? 'deny' : 'inherit'; const dis = k === 'members' && !owner; return `<label class="tm-p"><span>${l}</span><select data-ov="${k}" data-u="${m.user_id}" ${dis ? 'disabled' : ''}><option value="inherit" ${st === 'inherit' ? 'selected' : ''}>Según el rol (${base ? 'sí' : 'no'})</option><option value="allow" ${st === 'allow' ? 'selected' : ''}>Permitir</option><option value="deny" ${st === 'deny' ? 'selected' : ''}>Negar</option></select></label>`; }).join('')}</div>` : ''}</div>`;
    };
    const roleCard = r => {
      const n = mem.filter(m => m.role_id === r.id).length, yes = PERMS.filter(([k]) => r.perms?.[k] && k !== 'view'), no = PERMS.filter(([k]) => !r.perms?.[k]);
      const mine = mem.find(m => m.user_id === me)?.role_id === r.id, lock = !manage || gated(r) || (mine && !owner);
      if (editing === r.id) return roleForm(r, n);
      return `<div class="rl-card" style="border-top-color:${r.color}"><span class="rl-h"><b>${esc(r.name)}</b><span class="mono">${n} ${n === 1 ? 'persona' : 'personas'}</span></span>${r.description ? `<span class="rl-d">${esc(r.description)}</span>` : ''}
        <span class="rl-l">${yes.map(([, l]) => `<span><i class="y">✓</i>${l}</span>`).join('')}${no.map(([, l]) => `<span class="no"><i>✕</i>${l}</span>`).join('')}</span>
        ${lock ? (manage ? `<span class="mono">${mine && !owner ? 'Es tu rol: solo el propietario lo edita' : 'Solo el propietario edita este rol'}</span>` : '') : `<button class="btn ghost" data-redit="${r.id}">Editar rol</button>`}</div>`;
    };
    const roleForm = (r, n = 0) => `<form class="rl-card rl-form" id="rform" style="border-top-color:${r?.color || '#a89f8a'}" data-id="${r?.id || ''}">
      <label>Nombre<input name="name" maxlength="40" required value="${esc(r?.name || '')}" placeholder="p. ej. Redes y anuncios"></label>
      <span class="rl-sw" role="radiogroup" aria-label="Color del rol">${SWATCH.map(c => `<button type="button" role="radio" aria-checked="${(r?.color || '#a89f8a') === c}" aria-label="${c}" data-sw="${c}" style="background:${c}"></button>`).join('')}<input type="hidden" name="color" value="${r?.color || '#a89f8a'}"></span>
      <label>Descripción<input name="desc" maxlength="200" value="${esc(r?.description || '')}" placeholder="Qué hace este rol en el equipo"></label>
      <fieldset class="rl-perms"><legend>Puede…</legend>${PERMS.map(([k, l, h]) => `<label class="rl-chk"><input type="checkbox" name="p_${k}" ${k === 'view' || r?.perms?.[k] ? 'checked' : ''} ${k === 'view' || (k === 'members' && !owner) ? 'disabled' : ''}><span><b>${l}</b><small>${h}</small></span></label>`).join('')}</fieldset>
      <span class="rl-fa"><button class="btn" type="submit">${r ? 'Guardar rol' : 'Crear rol'}</button><button class="btn ghost" type="button" data-rcancel="1">Cancelar</button>
        ${r ? `<span class="rl-del">${n ? `<select name="move" aria-label="Pasar sus integrantes a">${roles.filter(x => x.id !== r.id && !gated(x)).map(x => `<option value="${x.id}">Pasar a ${esc(x.name)}</option>`).join('')}</select>` : ''}<button class="lnk danger" type="button" data-rdel="${r.id}">Borrar rol</button></span>` : ''}</span></form>`;
    app.innerHTML = shell('Miembros y permisos', `<div class="tm">
      <section class="tm-box"><div class="tm-bh"><h2>Integrantes · ${mem.length}</h2>${manage ? `<form class="tm-inv" id="inv"><input type="email" id="mail" required placeholder="Correo del integrante" aria-label="Correo del integrante"><select id="nrole" aria-label="Rol">${roles.filter(x => !gated(x)).map(x => `<option value="${x.id}" ${x.base === 'collaborator' ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><button class="btn">Agregar</button></form>` : ''}</div>
        ${mem.map(memberRow).join('')}
        <p class="mono" style="padding:10px 16px;margin:0">${manage ? 'La persona necesita una cuenta en El Obi del Lector con ese correo. Cada cambio queda en la bitácora.' : 'Solo quien gestiona integrantes puede cambiar roles.'}</p></section>
      <section><div class="tm-sh"><h2>Qué puede hacer cada rol</h2><span class="mono">Las mismas reglas se aplican en el servidor.</span></div>
        <div class="rl-grid">${roles.map(roleCard).join('')}${manage ? (editing === 'new' ? roleForm(null) : '<button class="rl-add" data-redit="new">＋ Nuevo rol</button>') : ''}</div></section></div>`, '/estudio/equipo');
    bindPicker(team);
    const again = (o = {}) => { Object.assign(team, o); team(); };
    const memOf = u => mem.find(m => m.user_id === u);
    $('#inv')?.addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, async () => { const n = await rpc('team_member_add', { p_team: T.team.id, p_email: $('#mail').value, p_role: $('#nrole').value }); toast((n || 'Integrante') + ' agregado'); again(); }); });
    app.querySelectorAll('[data-mrole]').forEach(s => s.onchange = () => busy(null, async () => { const m = memOf(s.dataset.mrole); await rpc('team_member_set', { p_team: T.team.id, p_user: m.user_id, p_role: s.value, p_overrides: m.overrides || {} }); toast('Rol actualizado'); again(); }));
    app.querySelectorAll('[data-mx]').forEach(b => b.onclick = () => again({ open: open === b.dataset.mx ? null : b.dataset.mx }));
    app.querySelectorAll('[data-ov]').forEach(s => s.onchange = () => busy(null, async () => { const m = memOf(s.dataset.u), o = { ...(m.overrides || {}) }; if (s.value === 'inherit') delete o[s.dataset.ov]; else o[s.dataset.ov] = s.value === 'allow'; await rpc('team_member_set', { p_team: T.team.id, p_user: m.user_id, p_role: null, p_overrides: o }); toast('Excepción guardada'); again(); }));
    app.querySelectorAll('[data-mrm]').forEach(b => b.onclick = () => busy(b, async () => { const m = memOf(b.dataset.mrm); if (!await confirmObi(`¿Retirar a ${m.profiles?.username || 'este integrante'} del equipo? Sus tarjetas quedan sin asignar.`)) return; await rpc('team_member_remove', { p_team: T.team.id, p_user: m.user_id }); toast('Integrante retirado'); again(); }));
    $('[data-leave]')?.addEventListener('click', e => busy(e.currentTarget, async () => { if (!await confirmObi('¿Salir de este equipo? Perderás el acceso a su Estudio.')) return; await rpc('team_member_remove', { p_team: T.team.id, p_user: me }); T.teams = []; T.team = null; go('/'); }));
    app.querySelectorAll('[data-redit]').forEach(b => b.onclick = () => again({ editing: b.dataset.redit }));
    $('[data-rcancel]')?.addEventListener('click', () => again({ editing: null }));
    const f = $('#rform');
    if (f) {
      f.querySelector('input[name=name]').focus();
      f.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => { f.color.value = b.dataset.sw; f.style.borderTopColor = b.dataset.sw; f.querySelectorAll('[data-sw]').forEach(x => x.setAttribute('aria-checked', x === b)); });
      f.onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => { const perms = Object.fromEntries(PERMS.map(([k]) => [k, !!f['p_' + k]?.checked])); await rpc('team_role_save', { p_team: T.team.id, p_id: f.dataset.id || null, p_name: f.name.value, p_color: f.color.value, p_desc: f.desc.value, p_perms: perms }); toast(f.dataset.id ? 'Rol guardado' : 'Rol creado'); await pickTeam(T.team.id); again({ editing: null }); }); };
      f.querySelector('[data-rdel]')?.addEventListener('click', e => busy(e.currentTarget, async () => { const r = rById[f.dataset.id]; if (!await confirmObi(`¿Borrar el rol «${r.name}»?`)) return; await rpc('team_role_delete', { p_team: T.team.id, p_id: r.id, p_move_to: f.move?.value || null }); toast('Rol borrado'); again({ editing: null }); }));
    }
  }

  // tablero
  const COLS = [['traduciendo','Traduciendo','#d9922b'],['correccion','En corrección','#8cc3f2'],['listo','Listo','#a9d18e'],['programado','Programado','#f2c230']];
  async function board(){
    const path = '/estudio/flujo';
    if (!(await ensure())) return;
    const teamId = T.team.id, uid = getUser()?.id;
    const live = () => studioLive(path, teamId, uid);
    if (!live()) return;
    app.innerHTML = shell('Flujo de trabajo', skel('Cargando el tablero…', 'cols'), path); bindPicker(board);
    const { data: works, error: workError } = await studioBounded(sb.from('series')
      .select('id,slug,title,short,theme').eq('team_id', teamId).is('archived_at', null).order('title'), 11000);
    if (!live()) return;
    if (workError) throw new Error('No se pudieron recuperar las obras del tablero: ' + errMsg(workError));
    const ids = (works || []).map(w => w.id);
    const { readPages } = await import('/paging.js?v=1');
    const reviewRequest = studioOptional(ids.length ? sb.from('review_requests')
      .select('chapter_id,status,base_version,created_at')
      .order('created_at',{ascending:false}).limit(1500) : Promise.resolve({ data: [] }),
      { data: [], error: { message: 'Revisiones no verificadas' } }, 1250);
    const [chapterResult, { mem }, reviewResult] = await studioBounded(Promise.all([
      ids.length ? readPages((from, to) => sb.from('chapters')
        .select('id,num,vol,title,section_type,status,stage,assigned_to,stage_at,publish_at,updated_at,series_id,version')
        .in('series_id', ids).in('status', ['draft','scheduled'])
        .is('deleted_at', null).order('id').range(from, to), { size: 250 })
        : Promise.resolve({ data: [] }),
      teamMembers(),
      reviewRequest
    ]), 16000);
    if (!live()) return;
    const chs = (chapterResult.data || []).sort((a, b) =>
      (+a.vol || 0) - (+b.vol || 0) || (+a.num || 0) - (+b.num || 0));
    const reviewRows = reviewResult?.data || [];
    const reviewsOk = !reviewResult?.error;
    const latestReview={};(reviewRows||[]).forEach(r=>{if(!latestReview[r.chapter_id])latestReview[r.chapter_id]=r;});
    const W = Object.fromEntries((works || []).map(w => [w.id, w])), me = getUser()?.id;
    const F = board.f || (board.f = { work: '', mine: false });
    const colOf = c => c.status === 'scheduled' ? 'programado' : c.stage || 'traduciendo';
    const label = c => editorialChapterLabel(c) + ' — ' + (c.title || '').replace(/^(Cap[íi]tulo|Cap\.)\s*\d+\s*[—–:-]?\s*/, '');
    const list = (chs || []).filter(c => (!F.work || c.series_id === F.work) && (!F.mine || c.assigned_to === me));
    const mv = can('board');
    const reviewByWork=reviewCountsForWorks(list,latestReview);
    const reviewSummary=Object.entries(reviewByWork).map(([id,n])=>({work:W[id],...n})).filter(x=>x.work);
    const card = c => {
      const k = colOf(c), i = COLS.findIndex(x => x[0] === k), w = W[c.series_id];
      const back = i > 0 && mv && (k !== 'programado' || can('schedule')), fwd = i < 3 && mv && (i < 2 || can('schedule'));
      return `<article class="tb-card" draggable="${mv}" data-card="${c.id}" style="border-left-color:${wcolor(w)}" aria-label="${esc(label(c))}">
        <span class="mono">${esc((w?.short || w?.title || '').toUpperCase())} · VOL. ${c.vol}</span><b>${esc(label(c))}</b>
        ${latestReview[c.id]?`<span class="mono ed-board-review">◎ ${latestReview[c.id].base_version!==c.version?'Revisión caducada':latestReview[c.id].status==='approved'?'Versión aprobada':latestReview[c.id].status==='pending'?'En revisión':'Correcciones solicitadas'}</span>`:''}
        ${k === 'programado' ? `<span class="tb-at">◷ ${fmtAt(c.publish_at)}</span>` : `<span class="mono">${c.stage_at ? 'En esta etapa ' + ago(c.stage_at) : 'Editado ' + ago(c.updated_at)}</span>`}
        ${mv ? `<span class="tb-asg"><span class="tb-av${c.assigned_to ? '' : ' none'}" data-av="${c.id}" aria-hidden="true">${c.assigned_to ? esc(ini(mem.find(m => m.user_id === c.assigned_to)?.profiles?.username || '?')) : '+'}</span><select data-asg="${c.id}" aria-label="Asignar"><option value="">Sin asignar</option>${mem.map(m => `<option value="${m.user_id}" ${m.user_id === c.assigned_to ? 'selected' : ''}>${esc(m.profiles?.username || '—')}${m.user_id === me ? ' (tú)' : ''}</option>`).join('')}</select></span>` : `<span class="mono">${esc(mem.find(m => m.user_id === c.assigned_to)?.profiles?.username || 'Sin asignar')}</span>`}
        <span class="tb-ac">${back ? `<button class="tb-b" data-mv="${c.id}" data-dir="-1" aria-label="Mover a ${COLS[i - 1][1]}">←</button>` : '<span></span>'}<a class="tb-b" href="/estudio/editar/${c.id}">Abrir</a>${fwd ? `<button class="tb-b f" data-mv="${c.id}" data-dir="1" aria-label="Mover a ${COLS[i + 1][1]}">→</button>` : '<span></span>'}</span>
        <div data-schedfor="${c.id}"></div></article>`;
    };
    app.querySelector('.s2-main').innerHTML = app.querySelector('.s2-head').outerHTML + `<div class="tb">
      <div class="tb-f"><label class="tb-inl">Obra<select id="fw"><option value="">Todas</option>${(works || []).map(w => `<option value="${w.id}" ${F.work === w.id ? 'selected' : ''}>${esc(w.short || w.title)}</option>`).join('')}</select></label>
        <label class="tb-inl"><input type="checkbox" id="fm" ${F.mine ? 'checked' : ''}> Solo lo asignado a mí</label>
        <span class="mono" style="margin-left:auto">${mv ? 'Mueve las tarjetas con ← → o arrastrándolas. Quien queda asignado recibe un aviso.' : 'Tu rol puede ver el tablero, pero no mover tarjetas.'}</span></div>
      ${reviewsOk ? '' : '<p class="mono" role="status">No se pudieron verificar todas las revisiones. Vuelve a abrir el tablero para consultar su estado.</p>'}
      ${reviewSummary.length?'<aside class="tb-review-summary" aria-label="Resumen de revisiones por obra"><strong>Revisiones por obra</strong><div>'+reviewSummary.map(x=>'<span><b>'+esc(x.work.short||x.work.title)+'</b>: '+x.pending+' en revisión · '+x.changes+' con correcciones · '+x.expired+' caducadas · '+x.approved+' aprobadas</span>').join('')+'</div></aside>':''}
      <p class="mono s2-scroll-tip">Desliza horizontalmente para recorrer las etapas del tablero. También puedes mover tarjetas con las flechas.</p><div class="tb-cols" role="region" aria-label="Etapas del flujo editorial" tabindex="0">${COLS.map(([k, l, c]) => { const cs = list.filter(x => colOf(x) === k); return `<section class="tb-col" data-col="${k}" style="border-top-color:${c}"><h2><span>${l}</span><span class="mono">${cs.length}</span></h2>${cs.map(card).join('') || `<p class="tb-empty">${k === 'programado' ? 'Nada programado.' : 'Sin capítulos aquí.'}</p>`}</section>`; }).join('')}</div>
      ${!(chs || []).length ? '<p class="mono">Los capítulos en borrador o programados aparecen aquí. Los publicados salen del tablero.</p>' : ''}</div>`;
    const cOf = id => chs.find(c => c.id === id);
    $('#fw').onchange = e => { F.work = e.target.value; board(); };
    $('#fm').onchange = e => { F.mine = e.target.checked; board(); };
    const schedAsk = c => { const box = app.querySelector(`[data-schedfor="${c.id}"]`); box.innerHTML = `<div class="tb-sch"><input type="datetime-local" aria-label="Fecha de publicación">${tzHint()}<button class="tb-b f">Programar</button><button class="tb-b" data-x="1">✕</button></div>`; const inp = box.querySelector('input'); inp.focus();
      box.querySelector('[data-x]').onclick = () => { box.innerHTML = ''; };
      box.querySelector('.f').onclick = e => busy(e.currentTarget, async () => { if (!inp.value || new Date(fromLocal(inp.value)) <= new Date()) throw new Error('Elige una fecha futura'); const { error } = await sb.from('chapters').update({ status: 'scheduled', publish_at: fromLocal(inp.value), stage: 'listo' }).eq('id', c.id); if (error) throw new Error(errMsg(error)); toast('Programado para ' + fmtAt(fromLocal(inp.value))); board(); }); };
    const moveTo = async (c, k) => {
      const from = colOf(c); if (from === k) return;
      if (k === 'programado') return schedAsk(c);
      if (from === 'programado') { if (!await confirmObi('¿Cancelar la programación y devolverlo a «' + COLS.find(x => x[0] === k)[1] + '»?')) return; const { error } = await sb.from('chapters').update({ status: 'draft' }).eq('id', c.id); if (error) throw new Error(errMsg(error)); }
      await rpc('chapter_move', { p_id: c.id, p_stage: k, p_assignee: null, p_set_assignee: false }); board();
    };
    app.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => busy(b, () => { const c = cOf(b.dataset.mv), i = COLS.findIndex(x => x[0] === colOf(c)); return moveTo(c, COLS[i + +b.dataset.dir][0]); }));
    app.querySelectorAll('[data-asg]').forEach(s => s.onchange = () => busy(null, async () => { const av = app.querySelector(`[data-av="${s.dataset.asg}"]`); if (av) { av.textContent = s.value ? ini(s.selectedOptions[0].text.replace(' (tú)', '')) : '+'; av.classList.toggle('none', !s.value); } await rpc('chapter_move', { p_id: s.dataset.asg, p_stage: null, p_assignee: s.value || null, p_set_assignee: true }); toast(s.value ? 'Asignado a ' + s.selectedOptions[0].text.replace(' (tú)', '') : 'Sin asignar'); }));
    let drag = null;
    app.querySelectorAll('[data-card]').forEach(el => { el.ondragstart = e => { drag = el.dataset.card; e.dataTransfer.effectAllowed = 'move'; el.classList.add('drag'); }; el.ondragend = () => el.classList.remove('drag'); });
    app.querySelectorAll('[data-col]').forEach(col => { col.ondragover = e => { if (drag) { e.preventDefault(); col.classList.add('over'); } }; col.ondragleave = () => col.classList.remove('over'); col.ondrop = e => { e.preventDefault(); col.classList.remove('over'); const c = cOf(drag); drag = null; if (c) busy(null, () => moveTo(c, col.dataset.col)); }; });
  }

  // bitácora
  const LOGK = { publicacion: ['Publicación', '#f2c230'], edicion: ['Edición', '#8cc3f2'], tablero: ['Tablero', '#d9922b'], permisos: ['Permisos', '#c9a8f2'], borrado: ['Borrado', '#f59e7a'], equipo: ['Equipo', '#a9d18e'] };
  async function log(){
    if (!(await ensure())) return;
    if (!can('log')) { app.innerHTML = shell('Bitácora', '<p>Tu rol no permite ver la bitácora. Pídeselo a quien gestiona el equipo.</p>', '/estudio/bitacora'); return bindPicker(log); }
    const F = log.f || (log.f = { kind: '', who: '', n: 100 });
    app.innerHTML = shell('Bitácora del equipo', skel('Cargando la bitácora…'), '/estudio/bitacora'); bindPicker(log);
    let q = sb.from('team_log').select('id,actor,kind,summary,detail,chapter_id,created_at').eq('team_id', T.team.id).order('created_at', { ascending: false }).limit(F.n + 1);
    if (F.kind) q = q.eq('kind', F.kind); if (F.who) q = q.eq('actor', F.who);
    const [{ data, error }, { mem }] = await Promise.all([q, teamMembers()]);
    if (error) { app.querySelector('.s2-main').insertAdjacentHTML('beforeend', `<p class="mono">${esc(error.message)}</p>`); return; }
    const rows = (data || []).slice(0, F.n), more = (data || []).length > F.n;
    const nm = await names(rows.map(r => r.actor));
    const day = d => { const k = z => fmtTz(z, { year: 'numeric', month: '2-digit', day: '2-digit' }), x = new Date(d); return k(x) === k(new Date()) ? 'Hoy' : k(x) === k(new Date(Date.now() - 864e5)) ? 'Ayer' : fmtTz(x, { weekday: 'long', day: 'numeric', month: 'long' }); };
    let last = '';
    app.querySelector('.s2-main').innerHTML = app.querySelector('.s2-head').outerHTML + `<div class="lg">
      <div class="lg-f"><span class="lg-chips">${[['', 'Todo'], ...Object.entries(LOGK).map(([k, [l]]) => [k, l])].map(([k, l]) => `<button class="ed-chip ${F.kind === k ? 'on' : ''}" aria-pressed="${F.kind === k}" data-k="${k}">${l}</button>`).join('')}</span>
        <select id="lw" aria-label="Integrante"><option value="">Todo el equipo</option>${mem.map(m => `<option value="${m.user_id}" ${F.who === m.user_id ? 'selected' : ''}>${esc(m.profiles?.username || '—')}</option>`).join('')}</select></div>
      <div class="lg-list">${rows.map(r => { const d = day(r.created_at), head = d !== last ? (last = d, `<h3 class="lg-day">${d}</h3>`) : ''; const [kl, kc] = LOGK[r.kind] || [r.kind, '#a89f8a'];
        return head + `<div class="lg-row"><span class="mono">${fmtTz(r.created_at, { hour: '2-digit', minute: '2-digit' })}</span><b>${esc(r.actor ? nm[r.actor] || 'Exintegrante' : 'Sistema')}</b><span>${r.chapter_id ? `<a href="/estudio/editar/${r.chapter_id}">${esc(r.summary)}</a>` : esc(r.summary)}${r.detail?.at ? ' para el ' + fmtAt(r.detail.at) : ''}${r.detail?.version ? ` <span class="mono">v${r.detail.version}</span>` : ''}</span><span class="lg-k" style="color:${kc}">${kl.toUpperCase()}</span></div>`; }).join('') || '<p class="tb-empty">Todavía no hay movimientos con este filtro. Se registran desde hoy: publicaciones, versiones guardadas, tablero, permisos y borrados.</p>'}</div>
      ${more ? '<button class="btn ghost" id="lmore">Cargar más</button>' : ''}
      <p class="mono">Visible para quien tenga el permiso «Ver la bitácora». Se conserva 12 meses.</p></div>`;
    app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { F.kind = b.dataset.k; F.n = 100; log(); });
    $('#lw').onchange = e => { F.who = e.target.value; F.n = 100; log(); };
    $('#lmore')?.addEventListener('click', () => { F.n += 100; log(); });
  }

  // ---------- Página del equipo: identidad, contenido, apariencia y temporadas en un solo borrador ----------
  const LANGS = [['ja','Japonés'],['ko','Coreano'],['zh','Chino'],['en','Inglés']];
  const LINKS = [['website','Sitio web','https://…'],['patreon','Patreon','https://patreon.com/…'],['kofi','Ko-fi','https://ko-fi.com/…'],['discord','Discord','https://discord.gg/…'],['twitter','X / Twitter','https://x.com/…']];
  // «Secciones visibles» (settings.show_*) y «Obra destacada» (featured_works) pasan al ojo de «Secciones y orden»
  // y a las destacadas del diseño. Al publicar, show_* se sincroniza con design.hidden (team_public_members lo usa).
  const LEGACY_SECT = { show_featured: 'featured', show_stats: 'stats', show_works: 'works', show_members: 'members' };
  const PTABS = [['identidad', 'Identidad'], ['contenido', 'Contenido'], ['apariencia', 'Apariencia'], ['animacion', 'Animación y temporadas'], ['enlaces', 'Enlaces y apoyo'], ['ajustes', 'Ajustes']];
  const PKEYS = { identidad: { p: ['name', 'slug', 'bio', 'langs', 'avatar_path', 'banner_path', 'show_team_logo', 'show_reader_logo'], d: ['motto'] },
    contenido: { d: ['order', 'hidden', 'featured', 'composition', 'savedCompositions', 'mobile', 'editorial', 'community', 'announce'] },
    apariencia: { d: ['theme', 'template', 'bg', 'accent', 'font', 'cover', 'button', 'logo', 'pattern', 'patternOp', 'custom', 'layout'] }, animacion: { d: ['anim', 'intensity', 'part', 'seasons'] },
    enlaces: { p: ['links'] }, ajustes: { p: ['timezone', 'anniversary', 'anniversary_msg', 'seo'] } };
  const PSECT = [['.tp2-links', 'enlaces'], ['.tp2-sec,.tp2-stats,.tp2-ann,.tp2-next,.tp2-feat,.tp2-greet,.tp2-cta', 'contenido'], ['.tp2-hero,.tp2-ed,.tp2-name,.tp2-motto,.tp2-meta,.tp2-bio,.tp2-logo', 'identidad']];
  const SW = ['#f2c230', '#d9922b', '#f59e7a', '#d9668a', '#c9a8f2', '#8cc3f2', '#3f7a4f', '#a9d18e'];
  // La antigua ruta /estudio/preferencias abre la pestaña de apariencia de la página unificada.
  async function prefs(){ const s = new URLSearchParams(location.search).get('s'); history.replaceState({}, '', '/estudio/perfil?s=' + (PTABS.some(t => t[0] === s) ? s : 'apariencia')); return profile(); }
  async function profile(){
    if (!(await ensure())) return;
    const TAB = '/estudio/perfil';
    if (!can('profile')) { app.innerHTML = shell('Página pública', `<p class="tb-empty">Tu rol puede ver la página del equipo, pero no editarla. Pide el permiso «Editar la página del equipo» a quien administra el equipo.</p><p><a class="btn ghost" href="/equipo/${esc(T.team.slug)}" target="_blank" rel="noopener">Ver la página publicada ↗</a></p>`, TAB); bindPicker(profile); return; }
    const [TP, AN] = await Promise.all([import('./teampage.js?v=20'), import('./anim.js?v=8')]); TP.ensureFonts(TP.ALL_FONTS);
    app.innerHTML = shell('Página pública', skel('Cargando la página del equipo…'), TAB); bindPicker(profile);
    const [D, drR, { data: ct }, { data: an }] = await Promise.all([TP.loadTeamData(sb, T.team.slug), sb.from('team_design_drafts').select('design,profile,token,updated_at').eq('team_id', T.team.id).maybeSingle(), sb.from('team_custom_themes').select('id,name,design,updated_at').eq('team_id', T.team.id).order('name'), sb.from('teams').select('anniversary,anniversary_msg').eq('id', T.team.id).maybeSingle()]);
    // Sin la migración 20261202 no existe la columna «profile»: la identidad se guarda directo al publicar.
    let dr = drR.data, legacy = false;
    if (drR.error) { legacy = true; dr = (await sb.from('team_design_drafts').select('design,token,updated_at').eq('team_id', T.team.id).maybeSingle()).data; }
    let mine = ct || [];
    if (!D) throw new Error('No encontré la página del equipo');
    Object.assign(D.t, { anniversary: an?.anniversary || '', anniversary_msg: an?.anniversary_msg || '' });
    // Integrantes para la vista previa del borrador aunque la sección esté oculta en lo publicado.
    let draftMem = D.mem;
    if (!draftMem.length) { try { const { mem, roles } = await teamMembers(); const rb = Object.fromEntries(roles.map(r => [r.id, r])); draftMem = mem.map(x => ({ role: x.role, profiles: { username: x.profiles?.username || '—' }, team_roles: rb[x.role_id] ? { name: rb[x.role_id].name, color: rb[x.role_id].color } : null })); } catch { draftMem = []; } }
    const S0 = () => D.t.settings || {};
    const idOf = t => { const S = t.settings || {}; return { name: t.name || '', slug: t.slug || '', bio: t.bio || '', langs: [...(t.langs || [])].sort(), avatar_path: t.avatar_path || null, banner_path: t.banner_path || null, show_team_logo: S.show_team_logo !== false, show_reader_logo: S.show_reader_logo !== false, links: Object.fromEntries(LINKS.map(([k]) => [k, S[k] || ''])), timezone: S.timezone || devTz(), anniversary: t.anniversary || '', anniversary_msg: t.anniversary_msg || '', seo: cleanSeo(S.seo, { allowedImages: [t.avatar_path, t.banner_path].filter(Boolean) }) }; };
    const normID = x => { const b = idOf(D.t), s = x && typeof x === 'object' ? x : {}; return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, k === 'links' ? Object.fromEntries(LINKS.map(([l]) => [l, String(s.links?.[l] ?? v[l] ?? '')])) : k === 'seo' ? cleanSeo(s.seo ?? v, { allowedImages: [s.avatar_path ?? b.avatar_path, s.banner_path ?? b.banner_path].filter(Boolean) }) : k === 'langs' ? (Array.isArray(s.langs) ? [...s.langs].sort() : v) : k in s ? s[k] : v])); };
    const fold = x => { const S = S0(), y = { ...(x && typeof x === 'object' ? x : {}) }, h = Array.isArray(y.hidden) ? [...y.hidden] : []; Object.entries(LEGACY_SECT).forEach(([k, sec]) => { if (S[k] === false && !h.includes(sec)) h.push(sec); }); y.hidden = h; if (!(Array.isArray(y.featured) && y.featured.length) && S.featured_works) y.featured = [S.featured_works]; return y; };
    const pubD = () => TP.normalize(fold(D.t.design), D.t.color), pubID = () => idOf(D.t);
    const hasDraft = !!(dr?.design && Object.keys(dr.design).length);
    let d = TP.normalize(fold(hasDraft ? dr.design : D.t.design), D.t.color), ID = normID(dr?.profile), token = dr?.token || null, saveT = 0, savedAt = dr?.updated_at || null, saving = false;
    const J = JSON.stringify, idChanged = () => J(ID) !== J(pubID()), pending = () => J(d) !== J(pubD()) || idChanged();
    const snapState = () => J({ d, p: idChanged() ? ID : null });
    let savedDesign = hasDraft ? snapState() : null;
    const tabDirty = k => { const g = PKEYS[k], a = pubD(), b = pubID(); return (g.d || []).some(x => J(d[x]) !== J(a[x])) || (g.p || []).some(x => J(ID[x]) !== J(b[x])); };
    const q0 = new URLSearchParams(location.search).get('s');
    const UI = { tab: PTABS.some(t => t[0] === q0) ? q0 : 'identidad', dev: matchMedia('(max-width:767px)').matches ? 'mobile' : 'desk', mobDeco: null, open: new Set() };
    const CLIP = [['.pf-mine', 3, 'temas'], ['.pf-themes', 4, 'temas'], ['.pf-fonts', 6, 'tipografías'], ['.pf-pats', 8, 'patrones'], ['#pf-hist', 3, 'versiones'], ['.pf-featpick', 5, 'obras']];
    const clip = () => CLIP.forEach(([sel, n, w]) => { const box = app.querySelector(sel); if (!box) return; const kids = [...box.children].filter(k => !k.classList.contains('pf-more')); box.querySelector(':scope > .pf-more')?.remove(); if (kids.length <= n) return; const open = UI.open.has(sel), hid = kids.slice(n).filter(k => !k.classList.contains('on') && !k.querySelector('.on')); kids.forEach(k => k.hidden = false); if (!open) hid.forEach(k => k.hidden = true); const b = document.createElement('button'); b.type = 'button'; b.className = 'pf-more'; b.setAttribute('aria-expanded', open); b.textContent = open ? 'Ver menos' : `Ver más ${w} (${hid.length})`; b.onclick = () => { open ? UI.open.delete(sel) : UI.open.add(sel); clip(); }; box.appendChild(b); });
    const seg = (k, opts, extra = '') => `<div class="pf-seg" role="radiogroup">${Object.entries(opts).map(([v, l]) => `<button type="button" role="radio" aria-checked="${d[k] === v}" class="${d[k] === v ? 'on' : ''}" data-k="${k}" data-v="${v}" ${extra}>${esc(Array.isArray(l) ? l[0] : l)}</button>`).join('')}</div>`;
    const segLayout = (key, values) => `<div class="pf-seg" role="radiogroup" aria-label="${esc(key)}">${Object.entries(values).map(([value, label]) => `<button type="button" role="radio" aria-checked="${d.layout[key] === value}" class="${d.layout[key] === value ? 'on' : ''}" data-lk="${key}" data-lv="${value}">${esc(label)}</button>`).join('')}</div>`;
    const segEditorial = (key, opts) => `<div class="pf-seg" role="radiogroup" aria-label="${esc(key)}">${Object.entries(opts).map(([value, label]) => `<button type="button" role="radio" data-ek="${key}" data-ev="${value}" aria-checked="${String(d.editorial[key]) === value}" class="${String(d.editorial[key]) === value ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>`;
    const segCommunity = (key, opts) => `<div class="pf-seg" role="radiogroup" aria-label="${esc(key)}">${Object.entries(opts).map(([value, label]) => `<button type="button" role="radio" data-ck="${key}" data-cv="${value}" aria-checked="${String(d.community[key]) === value}" class="${String(d.community[key]) === value ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>`;
    const segMobile = (key, opts) => `<div class="pf-seg pf-mobile-seg" role="radiogroup" aria-label="Móvil: ${esc(key)}">${Object.entries(opts).map(([value, label]) => `<button type="button" role="radio" data-mobile-key="${key}" data-mobile-value="${value}" aria-checked="${d.mobile[key] === value}" class="${d.mobile[key] === value ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>`;
    const compOptions = (value, opts) => Object.entries(opts).map(([key, label]) => `<option value="${key}" ${value === key ? 'selected' : ''}>${esc(label)}</option>`).join('');
    const mineHTML = () => { const curId = d.theme?.startsWith?.('mine:') ? +d.theme.slice(5) : null; return `<section class="pf-g"><h3>Mis temas</h3>
        ${mine.length ? `<div class="pf-mine">${mine.map(m => { const x = TP.normalize(m.design, D.t.color), B = TP.palette(x); return `<div class="pf-mt ${curId === m.id ? 'on' : ''}"><button type="button" class="pf-th" data-mine="${m.id}" style="background:${B.bg};color:${B.fg}" aria-pressed="${curId === m.id}"><span class="pf-sw" style="background:${x.accent}"></span><b style="font-family:${TP.TFONTS[x.font][1]}">${esc(m.name)}</b><small style="color:${B.mu}">${TP.TEMPLATES[x.template][0]} · ${TP.BGS[x.bg].l}</small></button><span class="pf-ma"><button class="lnk" data-mexp="${m.id}">Exportar</button>${curId === m.id ? `<button class="lnk" data-mupd="${m.id}">Guardar cambios en este tema</button>` : ''}<button class="lnk" data-mren="${m.id}">Renombrar</button><button class="lnk danger" data-mdel="${m.id}">Borrar</button></span></div>`; }).join('')}</div>` : '<p class="pf-note">Aún no tienes temas propios. Ajusta colores, fondo, tipografía y formas, y guárdalo con un nombre.</p>'}
        ${mine.length < 12 ? `<div class="pf-save"><input id="pf-tname" maxlength="40" placeholder="Nombre del tema, p. ej. Otoño del equipo" aria-label="Nombre del tema"><button type="button" class="btn sm" id="pf-tsave">Guardar como tema</button></div>` : '<p class="pf-note">Llegaste al máximo de 12 temas propios.</p>'}
        <div class="pf-io"><button type="button" class="lnk" id="pf-exp">Exportar el diseño actual</button><label class="lnk" style="cursor:pointer">Importar tema…<input type="file" id="pf-imp" accept=".json,application/json" hidden></label></div>
        <p class="pf-note">Los temas del equipo solo modifican el borrador.</p></section>`; };
    const cnt = (id, n, max) => `<span class="mono" id="${id}">${n} / ${max}</span>`;
    const identidadHTML = () => `
      <section class="pf-g"><h3>Nombre y dirección</h3>
        <label class="pf-lbl">Nombre del equipo<input id="pf-name" maxlength="80" required value="${esc(ID.name)}"></label>
        <label class="pf-lbl">Dirección<span class="pf-slug"><span class="mono">elobidellector.com/equipo/</span><input id="pf-slug" maxlength="40" spellcheck="false" value="${esc(ID.slug)}"></span><span class="pf-note">Solo minúsculas, números y guiones. Si la cambias, los enlaces viejos dejarán de funcionar.</span></label>
        <label class="pf-lbl"><span class="pf-lh">Presentación${cnt('pf-bc', ID.bio.length, 600)}</span><textarea id="pf-bio" rows="4" maxlength="600">${esc(ID.bio)}</textarea></label></section>`;
    const logoHTML = () => { const logo = ID.avatar_path ? media(ID.avatar_path) : ''; return `
      <section class="pf-g"><h3>Logo</h3><div class="pf-up"><span class="pf-logo">${logo ? `<img src="${esc(logo)}" alt="Logo actual">` : '<span class="mono">Sin logo</span>'}</span><span style="display:grid;gap:6px"><label class="btn ghost pf-file">${logo ? 'Cambiar logo' : 'Subir logo'}<input type="file" id="pf-flogo" accept="image/png,image/webp,image/jpeg" hidden></label><span class="pf-note">PNG transparente · mínimo 512×512 · hasta 1 MB</span>${logo ? '<button type="button" class="lnk danger" id="pf-nologo">Quitar logo</button>' : ''}</span></div>
        <label class="pf-sw2"><input type="checkbox" id="pf-lu" ${ID.show_team_logo ? 'checked' : ''}><span>Mostrarlo en la lista de actualizaciones</span></label>
        <label class="pf-sw2"><input type="checkbox" id="pf-lr" ${ID.show_reader_logo ? 'checked' : ''}><span>Al inicio de cada capítulo, en lugar de «Traducido por…»</span></label>
        <div class="pf-reader"><span class="mono">ASÍ SE VE AL INICIO DE UN CAPÍTULO</span><div>${ID.show_reader_logo && logo ? `<img src="${esc(logo)}" alt="${esc(ID.name)}">` : `<span class="mono">TRADUCIDO POR ${esc(ID.name.toUpperCase())}</span>`}<b>Capítulo 1</b></div></div></section>
      <section class="pf-g"><h3>Portada</h3><div class="pf-up"><label class="btn ghost pf-file">${ID.banner_path ? 'Cambiar portada' : 'Subir portada'}<input type="file" id="pf-fban" accept="image/png,image/jpeg,image/webp" hidden></label>${ID.banner_path ? '<button type="button" class="lnk danger" id="pf-noban">Quitar</button>' : ''}</div><p class="pf-note">1600×400 recomendado · hasta 3 MB. Sin portada se usa el color del equipo.</p></section>
      <section class="pf-g"><h3>Traducimos del</h3><span class="ed-chips">${LANGS.map(([k, l]) => `<button type="button" class="ed-chip ${ID.langs.includes(k) ? 'on' : ''}" aria-pressed="${ID.langs.includes(k)}" data-lang="${k}">${l}</button>`).join('')}</span></section>`; };
    const enlacesHTML = () => `
      <section class="pf-g"><h3>Redes y apoyo</h3><p class="pf-note">Solo se muestran los que tengan enlace. Deben empezar con https://</p>
        ${LINKS.map(([k, l, ph]) => `<label class="pf-link">${l}<input type="url" data-link="${k}" value="${esc(ID.links[k])}" placeholder="${ph}"></label>`).join('')}<p class="pf-note" id="pf-lerr" style="color:#f59e7a"></p></section>
      <div class="pf-g" id="pt-team"><p class="pf-note">Cargando Patreon…</p></div>`;
    const ajustesHTML = () => `
      <section class="pf-g"><h3>Zona horaria del equipo</h3><select id="pf-tz" aria-label="Zona horaria del equipo">${[...TZS, ...(TZS.some(x => x[0] === ID.timezone) ? [] : [[ID.timezone, ID.timezone.replace(/_/g, ' ')]])].map(([k, l]) => `<option value="${k}" ${k === ID.timezone ? 'selected' : ''}>${l} · ${new Date().toLocaleTimeString('es-MX', { timeZone: k, hour: '2-digit', minute: '2-digit' })}</option>`).join('')}</select>
        <p class="pf-note">Es la hora de referencia del equipo. Cada integrante programa con la hora de su dispositivo y, junto al campo de fecha, puede cambiar a esta. Los lectores ven cada lanzamiento en su propia hora.</p></section>
      <section class="pf-g"><h3>Aniversario</h3><label class="pf-lbl">Fecha<input type="date" id="pf-aniv" value="${esc(ID.anniversary)}"></label>
        <label class="pf-lbl"><span class="pf-lh">Mensaje${cnt('pf-ac2', ID.anniversary_msg.length, 200)}</span><input id="pf-anivm" maxlength="200" value="${esc(ID.anniversary_msg)}" placeholder="Si lo dejas vacío: «N años de ${esc(ID.name)}»"></label>
        <p class="pf-note">Sin fecha se usa el día en que el equipo se creó en el Obi. Sale en el Calendario, con un sello en tu página ese día y un aviso a quien sigue sus obras.</p></section>
      <section class="pf-g"><h3>SEO y tarjetas del equipo</h3><p class="pf-note">Campos opcionales. No modifican tu URL ni hacen públicos los borradores del equipo.</p>
        <label class="pf-lbl">Título SEO<input data-tseo="title" maxlength="70" value="${esc(ID.seo.title)}"></label>
        <label class="pf-lbl">Descripción SEO<textarea data-tseo="description" rows="3" maxlength="170">${esc(ID.seo.description)}</textarea></label>
        <label class="pf-lbl">Título para compartir<input data-tseo="socialTitle" maxlength="90" value="${esc(ID.seo.socialTitle)}"></label>
        <label class="pf-lbl">Descripción para compartir<textarea data-tseo="socialDescription" rows="3" maxlength="200">${esc(ID.seo.socialDescription)}</textarea></label>
        <label class="pf-lbl">Imagen de la tarjeta<select data-tseo="imagePath"><option value="">Banner o logo automático</option>${[ID.banner_path, ID.avatar_path].filter(Boolean).map((p, i) => `<option value="${esc(p)}" ${ID.seo.imagePath === p ? 'selected' : ''}>${i || !ID.banner_path ? 'Logo' : 'Banner'}</option>`).join('')}</select></label>
        <label class="pf-sw2"><input data-tseo="noindex" type="checkbox" ${ID.seo.noindex ? 'checked' : ''}><span>Ocultar en buscadores (sin cambiar visibilidad)</span></label>
        <a class="lnk" target="_blank" rel="noopener noreferrer" href="/api/og-image?kind=equipo&slug=${encodeURIComponent(D.t.slug)}">Ver tarjeta PNG del equipo (lo publicado) ↗</a></section>`;
    const VIEWS = {
      identidad: () => `
${identidadHTML()}
      <section class="pf-g"><h3>Lema</h3><label class="pf-lbl"><span class="pf-lh">Aparece bajo el nombre del equipo<span class="mono" id="pf-mc">${d.motto.length} / 120</span></span><input id="pf-motto" maxlength="120" value="${esc(d.motto)}" placeholder="p. ej. Traducciones con cariño desde 2019"></label></section>
${logoHTML()}`,
      contenido: () => `
      <section class="pf-g"><h3>Secciones y orden</h3><p class="pf-note">Arrastra o usa flechas; el ojo oculta sin borrar.</p>
        <ol class="pf-ord" id="pf-ord">${d.order.map((k, i) => `<li draggable="true" data-sec="${k}" class="${d.hidden.includes(k) ? 'off' : ''}"><span class="pf-grip" aria-hidden="true">⋮⋮</span><b>${TP.SECTIONS[k]}</b><select data-comp-emphasis="${k}" aria-label="Presentación de ${esc(TP.SECTIONS[k])}" class="pf-comp-emphasis">${compOptions(d.composition.emphasis[k], TP.SECTION_EMPHASIS)}</select><span class="pf-oa"><button type="button" data-up="${i}" aria-label="Subir ${TP.SECTIONS[k]}" ${i ? '' : 'disabled'}>↑</button><button type="button" data-dn="${i}" aria-label="Bajar ${TP.SECTIONS[k]}" ${i < d.order.length - 1 ? '' : 'disabled'}>↓</button><button type="button" data-eye="${k}" aria-pressed="${!d.hidden.includes(k)}" aria-label="${d.hidden.includes(k) ? 'Mostrar' : 'Ocultar'} ${TP.SECTIONS[k]}">${d.hidden.includes(k) ? '◌' : '◉'}</button></span></li>`).join('')}</ol></section>
      <section class="pf-g"><h3>Composición de la portada</h3>
        <p class="pf-note">Los diseños reorganizan secciones sin mostrar las que ocultaste.</p>
        <div class="pf-compose-presets">${Object.entries(TP.COMPOSITION_PRESETS).map(([id, p]) => `<button type="button" class="pf-comp-preset" data-comp-preset="${id}" aria-label="Usar composición ${esc(p.label)}"><b>${esc(p.label)}</b><small>${esc(p.description)}</small></button>`).join('')}</div>
        <div class="pf-row"><span>Distribución de escritorio</span><div class="pf-seg" role="radiogroup" aria-label="Columnas de la portada">${Object.entries(TP.COMPOSITION_COLUMNS).map(([key,label])=>`<button type="button" role="radio" data-comp-cols="${key}" aria-checked="${d.composition.columns === key}" class="${d.composition.columns === key ? 'on' : ''}">${esc(label)}</button>`).join('')}</div></div>
        <p class="pf-note">En móvil las columnas se adaptan automáticamente. Ajusta el orden abajo.</p>
        <button type="button" class="btn ghost sm" id="pf-comp-reset">Restablecer orden recomendado</button>
      </section>
      <section class="pf-g"><h3>Mis composiciones</h3>
        <p class="pf-note">Guarda hasta seis composiciones por equipo, sin cambiar obras ni colores.</p>
        ${d.savedCompositions.length ? `<div class="pf-saved-comps">${d.savedCompositions.map(x=>`<div class="pf-saved-comp"><b>${esc(x.name)}</b><span><button type="button" class="btn ghost sm" data-comp-apply="${x.id}">Aplicar</button><button type="button" class="lnk danger" data-comp-remove="${x.id}" aria-label="Borrar composición ${esc(x.name)}">Borrar</button></span></div>`).join('')}</div>` : '<p class="pf-note">Aún no hay composiciones guardadas.</p>'}
        ${d.savedCompositions.length < 6 ? `<div class="pf-save"><input id="pf-comp-name" maxlength="40" aria-label="Nombre de la composición" placeholder="Nombre, p. ej. Portada de otoño"><button type="button" class="btn sm" id="pf-comp-save">Guardar composición actual</button></div>` : '<p class="pf-note">Máximo 6. Borra una para guardar otra.</p>'}
      </section>
      <section class="pf-g"><h3>Composición móvil independiente</h3>
        <p class="pf-note">Los ajustes móviles no afectan escritorio ni muestran secciones ocultas.</p>
        <div class="pf-row"><span>Orden en teléfono</span>${segMobile('orderMode', TP.MOBILE_ORDER_MODE)}</div>
        ${d.mobile.orderMode === 'propio' ? `<p class="pf-note">Ordena con flechas; las secciones sin contenido no aparecen.</p>
          <ol class="pf-mobile-order" id="pf-mobile-order">${d.mobile.order.map((key,i) => `<li class="${d.hidden.includes(key) ? 'off' : ''}"><span>${esc(TP.SECTIONS[key])}${d.hidden.includes(key) ? ' (oculto)' : ''}</span><span class="pf-mobile-order-buttons"><button type="button" data-mobile-up="${i}" aria-label="Subir ${esc(TP.SECTIONS[key])}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-mobile-down="${i}" aria-label="Bajar ${esc(TP.SECTIONS[key])}" ${i === d.mobile.order.length-1 ? 'disabled' : ''}>↓</button></span></li>`).join('')}</ol>
          <button type="button" class="btn ghost sm" id="pf-mobile-copy">Copiar el orden de escritorio</button>` : '<p class="pf-note">El móvil hereda el orden de escritorio.</p>'}
        <div class="pf-row"><span>Cabecera móvil</span>${segMobile('hero', TP.MOBILE_HERO)}</div>
        <div class="pf-row"><span>Tamaño de tarjetas</span>${segMobile('cards', TP.MOBILE_CARDS)}</div>
        <div class="pf-row"><span>Columnas del catálogo</span>${segMobile('catalog', TP.MOBILE_CATALOG)}</div>
        <div class="pf-row"><span>Barra inferior Seguir</span>${segMobile('follow', TP.MOBILE_FOLLOW)}</div>
        <button type="button" class="btn ghost sm" id="pf-mobile-preview">Ver el resultado en móvil</button>
        <p class="pf-note">Ocultar la barra no desactiva el seguimiento.</p>
      </section>
      <section class="pf-g"><h3>Obras destacadas</h3><p class="pf-note">Hasta 3. Con más de una se muestran en carrusel.</p>
        <div class="pf-featpick">${D.works.map(w => { const i = d.featured.indexOf(w.slug); return `<label class="pf-fw ${i >= 0 ? 'on' : ''}"><input type="checkbox" data-feat="${esc(w.slug)}" ${i >= 0 ? 'checked' : ''}><span>${esc(w.short || w.title)}</span>${i >= 0 ? `<em>${i + 1}</em>` : ''}</label>`; }).join('') || '<p class="pf-note">Aún no hay obras publicadas.</p>'}</div></section>
      <section class="pf-g"><h3>Portada editorial y publicaciones</h3>
        <p class="pf-note">Las novedades se generan automáticamente a partir de publicaciones públicas.</p>
        <div class="pf-row"><span>Presentación destacada</span>${segEditorial('featureStyle', TP.FEATURE_STYLES)}</div>
        <div class="pf-row"><span>Próximo lanzamiento</span>${segEditorial('nextStyle', TP.NEXT_STYLES)}</div>
        <label class="pf-sw2"><input type="checkbox" id="pf-show-next" ${!d.hidden.includes('next') ? 'checked' : ''}><span>Mostrar sección Próximo lanzamiento (cuando haya fecha programada)</span></label>
        <label class="pf-sw2"><input type="checkbox" id="pf-show-recent" ${!d.hidden.includes('recent') ? 'checked' : ''}><span>Mostrar sección Novedades recientes</span></label>
        <div class="pf-row"><span>Cantidad de novedades</span>${segEditorial('recentCount', TP.UPDATE_COUNTS)}</div>
        <div class="pf-row"><span>Tipo de publicación</span>${segEditorial('recentKind', TP.UPDATE_KINDS)}</div>
        <div class="pf-row"><span>Distribución de novedades</span>${segEditorial('recentStyle', TP.UPDATE_STYLES)}</div>
        <p class="pf-note">Los capítulos se administran en <a href="/estudio/obras">Obras</a>; los volúmenes requieren anuncio confirmado.</p>
      </section>
      <section class="pf-g"><h3>Comunidad, equipo y anuncios</h3>
        <p class="pf-note">Solo nombres y roles públicos, con iniciales; sin perfiles privados.</p>
        <label class="pf-sw2"><input type="checkbox" id="pf-show-members" ${!d.hidden.includes('members') ? 'checked' : ''}><span>Mostrar integrantes públicos</span></label>
        <div class="pf-row"><span>Presentación del equipo</span>${segCommunity('memberStyle', TP.MEMBER_STYLES)}</div>
        <div class="pf-row"><span>Integrantes visibles inicialmente</span>${segCommunity('memberCount', TP.MEMBER_COUNTS)}</div>
        <label class="pf-sw2"><input type="checkbox" data-cbool="showRoles" ${d.community.showRoles ? 'checked' : ''}><span>Mostrar rol de cada integrante</span></label>
        <p class="pf-note">El resto aparece en «Ver más». Respeta lo que ocultes en Secciones y orden.</p>
        <label class="pf-sw2"><input type="checkbox" id="pf-show-announce" ${!d.hidden.includes('announce') ? 'checked' : ''}><span>Mostrar anuncio activo</span></label>
        <div class="pf-row"><span>Estilo del anuncio</span>${segCommunity('announceStyle', TP.ANNOUNCE_STYLES)}</div>
        <p class="pf-note">Edita textos y vigencia en <a href="/estudio/anuncios">Anuncios en la página</a>; aquí, aspecto y orden.</p>
        <label class="pf-sw2"><input type="checkbox" data-cbool="showCta" ${d.community.showCta ? 'checked' : ''}><span>Mostrar invitación a seguir al final</span></label>
        ${d.community.showCta ? `<label class="pf-lbl"><span class="pf-lh">Mensaje de cierre <span class="mono" id="pf-cta-count">${d.community.ctaText.length} / 120</span></span><input id="pf-cta-text" maxlength="120" value="${esc(d.community.ctaText)}" placeholder="Gracias por apoyar nuestras traducciones"></label>` : ''}
        <p class="pf-note">El seguimiento se sincroniza automáticamente.</p>
      </section>
      <section class="pf-g"><h3>Anuncio</h3><p class="pf-note">Edita el contenido en <a href="/estudio/anuncios">Anuncios en la página</a> y el orden aquí.</p></section>`,
      apariencia: () => `
      <section class="pf-g"><h3>Temas listos</h3><div class="pf-themes">${Object.entries(TP.THEMES).map(([k, th]) => { const B = TP.BGS[th.d.bg]; return `<button type="button" class="pf-th ${d.theme === k ? 'on' : ''}" data-theme="${k}" aria-pressed="${d.theme === k}" style="background:${B.bg};color:${B.fg}"><span class="pf-sw" style="background:${th.d.accent}"></span><b style="font-family:${TP.TFONTS[th.d.font][1]}">${th.l}</b><small style="color:${B.mu}">${TP.TEMPLATES[th.d.template][0]} · ${B.l}</small></button>`; }).join('')}</div>
        <p class="pf-note">Aplica un tema y ajusta sus opciones. El tema también cambia el color del equipo.</p></section>
${mineHTML()}
      <section class="pf-g"><h3>Plantilla</h3><div class="pf-tpls">${Object.entries(TP.TEMPLATES).map(([k, [l, h]]) => `<button type="button" class="pf-tpl ${d.template === k ? 'on' : ''}" data-k="template" data-v="${k}" aria-pressed="${d.template === k}"><i class="pf-ic pf-ic-${k}" aria-hidden="true"></i><b>${l}</b><small>${h}</small></button>`).join('')}</div></section>
      <section class="pf-g"><h3>Cabecera y navegación del grupo</h3>
         <p class="pf-note">Los ajustes se aplican a las tres plantillas. Revisa la vista previa.</p>
         <div class="pf-row"><span>Altura del banner</span>${segLayout('header', TP.HERO_SIZES)}</div>
         <div class="pf-row"><span>Alineación</span>${segLayout('align', TP.HERO_ALIGN)}</div>
         ${[['showBio','Mostrar descripción'],['showMeta','Mostrar idioma y número de obras'],['showLinks','Mostrar enlaces sociales']].map(([key, label]) => `<label class="pf-sw2"><input type="checkbox" data-lbool="${key}" ${d.layout[key] ? 'checked' : ''}><span>${label}</span></label>`).join('')}
         <label class="pf-sw2"><input type="checkbox" data-lbool="nav" ${d.layout.nav ? 'checked' : ''}><span>Mostrar navegación interna</span></label>
         ${d.layout.nav ? `<div class="pf-cust"><p class="pf-note">Inicio siempre aparece; el resto requiere contenido público.</p>
           ${[['navWorks','Obras'],['navNext','Lanzamientos'],['navRecent','Novedades'],['navMembers','Integrantes']].map(([key,label]) => `<label class="pf-sw2"><input type="checkbox" data-lbool="${key}" ${d.layout[key] ? 'checked' : ''}><span>Pestaña ${label}</span></label>`).join('')}
         </div>` : ''}
         <div class="pf-row"><span>Estadísticas</span>${segLayout('stats', TP.STATS_LOCATION)}</div>
         <p class="pf-note">Las estadísticas ocultas en Contenido › Secciones y orden no aparecen.</p>
         <div class="pf-row"><span>Botón de seguimiento</span>${segLayout('followLabel', TP.FOLLOW_LABELS)}</div>
       </section>
       <section class="pf-g"><h3>Color y fondo</h3>
        <div class="pf-row"><span>Color del equipo</span><span class="pf-col"><span class="rl-sw" role="radiogroup" aria-label="Colores sugeridos">${SW.map(c => `<button type="button" role="radio" aria-checked="${d.accent === c}" aria-label="${c}" data-acc="${c}" style="background:${c}"></button>`).join('')}</span></span></div>
        <label class="pf-row"><span>Otro color</span><span class="pf-col"><input type="color" id="pf-ac" value="${d.accent}" aria-label="Color de acento"><input id="pf-hex" value="${d.accent}" maxlength="7" spellcheck="false" aria-label="Código del color"></span></label>
        <p class="pf-note">Es el acento de la página y el color con el que se identifica al equipo en el resto del sitio.</p>
        <div class="pf-row"><span>Fondo</span>${seg('bg', Object.fromEntries(Object.entries(TP.BGS).map(([k, v]) => [k, v.l])))}</div>
        ${d.bg === 'propio' ? `<div class="pf-cust">${[['bg', 'Fondo'], ['sf', 'Tarjetas'], ['fg', 'Texto']].map(([k, l]) => `<label class="pf-row"><span>${l}</span><span class="pf-col"><input type="color" data-cc="${k}" value="${d.custom[k]}" aria-label="Color de ${l.toLowerCase()}"><input data-cx="${k}" value="${d.custom[k]}" maxlength="7" spellcheck="false" aria-label="Código de ${l.toLowerCase()}" class="pf-hx"></span></label>`).join('')}</div>` : ''}
        <p class="pf-note" id="pf-ctr"></p></section>
      <section class="pf-g"><h3>Tipografía de títulos</h3><div class="pf-fonts">${Object.entries(TP.TFONTS).map(([k, [l, f, w]]) => `<button type="button" class="pf-f ${d.font === k ? 'on' : ''}" data-k="font" data-v="${k}" aria-pressed="${d.font === k}"><b style="font-family:${f};font-weight:${w}">${esc(ID.name)}</b><small>${l}</small></button>`).join('')}</div></section>
      <section class="pf-g"><h3>Formas</h3>
        <div class="pf-row"><span>Portadas</span>${seg('cover', TP.COVERS)}</div>
        <div class="pf-row"><span>Botones</span>${seg('button', TP.BUTTONS)}</div>
        <div class="pf-row"><span>Logo</span>${seg('logo', TP.LOGOS)}</div></section>
      <section class="pf-g"><h3>Patrón de fondo</h3><div class="pf-pats">${Object.entries(TP.PATTERNS).map(([k, l]) => `<button type="button" class="pf-pt ${d.pattern === k ? 'on' : ''}" data-k="pattern" data-v="${k}" aria-pressed="${d.pattern === k}" title="${l}"><span style="${TP.vars({ ...d, pattern: k, patternOp: 40 })}"></span><small>${l.split(' · ')[0]}</small></button>`).join('')}</div>
        <label class="pf-row"><span>Intensidad</span><span class="pf-col"><input type="range" id="pf-op" min="0" max="30" value="${d.patternOp}" ${d.pattern === 'none' ? 'disabled' : ''} aria-label="Intensidad del patrón"><output id="pf-opv">${d.patternOp} %</output></span></label></section>`,
      animacion: () => `
      <section class="pf-g"><h3>Animaciones</h3>
        <div class="pf-tg">${Object.entries(TP.ANIMS).map(([k, l]) => `<label class="pf-sw2"><input type="checkbox" data-an="${k}" ${d.anim[k] ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <div class="pf-row"><span>Intensidad</span>${seg('intensity', TP.INTENS)}</div>
        ${d.anim.particles ? `<div class="pf-cust"><label class="pf-lbl">Partículas<select id="pf-pt">${Object.entries(TP.PARTS).map(([k, l]) => `<option value="${k}" ${d.part.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <div class="pf-row"><span>Cantidad</span><div class="pf-seg">${Object.entries(TP.DENS).map(([k, l]) => `<button type="button" data-pk="density" data-pv="${k}" class="${d.part.density === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <div class="pf-row"><span>Dónde</span><div class="pf-seg">${[['banner', 'Solo banner'], ['page', 'Toda la página']].map(([k, l]) => `<button type="button" data-pk="where" data-pv="${k}" class="${d.part.where === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <div class="pf-row"><span>Color</span><span class="pf-col"><div class="pf-seg">${[['accent', 'Acento'], ['custom', 'Propio']].map(([k, l]) => `<button type="button" data-pk="mode" data-pv="${k}" class="${d.part.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>${d.part.mode === 'custom' ? `<input type="color" id="pf-pc" value="${d.part.color}" aria-label="Color de las partículas">` : ''}</span></div></div>` : ''}
        <p class="pf-note">Las animaciones respetan «reducir movimiento».</p></section>
      <section class="pf-g"><h3>Temas de temporada</h3>
        <p class="pf-note">Activa automáticamente las temporadas que prefieras.</p>
        <div class="pf-row"><span>Hemisferio</span>${(() => { const h = d.seasons.hemi; return `<div class="pf-seg">${[['norte', 'Norte'], ['sur', 'Sur']].map(([k, l]) => `<button type="button" data-hemi="${k}" class="${h === k ? 'on' : ''}">${l}</button>`).join('')}</div>`; })()}</div>
        <div class="pf-row"><span>Decoración</span><div class="pf-seg">${[['full', 'Completa'], ['min', 'Solo colores']].map(([k, l]) => `<button type="button" data-deco="${k}" class="${d.seasons.deco === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <p class="pf-note">Completa: patrón, esquinas, sello y adornos.</p>
        <label class="pf-lbl">Activar uno ahora (sin esperar su fecha)<select id="pf-sman"><option value="">Ninguno · seguir el calendario</option>${Object.entries(TP.SEASONS).map(([k, s]) => `<option value="${k}" ${d.seasons.manual === k ? 'selected' : ''}>${s.l}</option>`).join('')}</select></label>
        ${Object.entries(TP.SGROUPS || {}).length ? '' : ''}
        <div class="pf-seas">${Object.entries(AN.SGROUPS).map(([g, gl]) => `<details class="pf-sg" ${UI.sg === g ? 'open' : ''} data-sgd="${g}"><summary>${gl}<span class="mono">${Object.entries(TP.SEASONS).filter(([k, s]) => s.g === g && d.seasons.auto.includes(k)).length} automáticos</span></summary>
          ${Object.entries(TP.SEASONS).filter(([, s]) => s.g === g).map(([k, s]) => `<div class="pf-se"><label class="pf-sw2"><input type="checkbox" data-sauto="${k}" ${d.seasons.auto.includes(k) ? 'checked' : ''}><span><i class="pf-sw" style="background:${s.ac}"></i> ${s.l}</span></label><button type="button" class="lnk" data-sedit="${k}">${UI.se === k ? 'Cerrar' : 'Saludo y adorno'}</button>
            ${UI.se === k ? `<div class="pf-cust"><label class="pf-lbl">Saludo (opcional)<input data-sgreet="${k}" maxlength="140" value="${esc(d.seasons.greet[k] || '')}" placeholder="p. ej. ¡Feliz ${esc(s.l)} de parte del equipo!"></label>
              <label class="pf-sw2"><input type="checkbox" data-snoorn="${k}" ${d.seasons.noOrn.includes(k) ? '' : 'checked'}> Mostrar adorno en el banner${d.seasons.orn[k] ? ' (el tuyo)' : ' (incluido: guirnalda de la temporada)'}</label>
              <div class="pf-row"><span>Adorno propio</span><span class="pf-col">${d.seasons.orn[k] ? `<button class="lnk danger" data-sorn0="${k}">Quitar</button>` : ''}<label class="lnk" style="cursor:pointer">${d.seasons.orn[k] ? 'Cambiar' : 'Subir imagen'}<input type="file" accept="image/png,image/webp,image/gif" data-sorn="${k}" hidden></label></span></div>
              <p class="pf-note">Opcional: reemplaza la guirnalda incluida. PNG o WebP con fondo transparente, ancho; se repite a lo largo del borde inferior del banner. Máx. 2 MB.</p><button type="button" class="btn ghost sm" data-ssim="${k}">Ver en la vista previa</button></div>` : ''}</div>`).join('')}</details>`).join('')}</div></section>`,
      enlaces: () => `
${enlacesHTML()}`,
      ajustes: () => `
${ajustesHTML()}
      <section class="pf-g"><h3>Historial</h3><div id="pf-hist"><p class="pf-note">Cargando…</p></div><p class="pf-note">Se guardan las últimas 10 versiones publicadas del diseño. Restaurar una la pone en el borrador; no se publica hasta que pulses «Publicar cambios».</p></section>
      <p class="pf-note">Atajos: Ctrl+Z deshace y Ctrl+Shift+Z rehace.</p>`
    };
    const tabsHTML = () => PTABS.map(([k, l]) => `<button type="button" role="tab" id="pf-tab-${k}" aria-controls="pf-panel" aria-selected="${UI.tab === k}" class="${UI.tab === k ? 'on' : ''}" data-ptab="${k}">${l}${tabDirty(k) ? '<i class="pf-dot" title="Cambios sin publicar" aria-label="con cambios sin publicar"></i>' : ''}</button>`).join('');
    const panel = () => VIEWS[UI.tab]();
    app.querySelector('.s2-main').innerHTML = app.querySelector('.s2-head').outerHTML + `<div class="pfx">
      <div class="pf-bar"><span class="pf-st" id="pf-st" role="status"></span><span class="pf-acts"><button class="btn ghost sm" id="pf-share" title="Compartir el borrador ya guardado, sin guardar ni publicar cambios">Copiar enlace de vista previa</button><button class="btn ghost sm" id="pf-discard">Descartar cambios</button><button class="btn sm" id="pf-pub">Publicar cambios</button><a class="lnk" href="/equipo/${esc(D.t.slug)}" target="_blank" rel="noopener" id="pf-live">Ver página publicada ↗</a></span></div>
      ${legacy ? '<p class="pf-mob" style="display:block">Falta ejecutar el SQL 20261202_pagina_equipo_unificada.sql: los cambios de nombre, logo, redes y ajustes se guardan solo al publicar.</p>' : ''}
      <p class="pf-mob">Para editar la página usa una computadora o tableta. Aquí puedes simular temporadas sin guardar cambios y copiar el enlace de un borrador ya guardado.</p>
      <div class="pf-grid"><div class="pf-side"><nav class="pf-tabs" role="tablist" aria-label="Partes de la página" id="pf-tabs">${tabsHTML()}</nav><aside class="pf-panel" id="pf-panel" role="tabpanel" aria-labelledby="pf-tab-${UI.tab}">${panel()}</aside></div>
                <div class="pf-pvw"><div class="pf-mobile-sim" aria-label="Simulación móvil de temporadas">
          <strong>Temas de temporada · Vista previa móvil</strong>
          <p class="pf-note">Puedes visualizar temporadas y adornos sin guardar ni publicar cambios. La edición completa está disponible en tableta o computadora.</p>
          <label class="pf-lbl" for="pf-msim">Temporada a visualizar</label>
          <select id="pf-msim" aria-label="Temporada a visualizar"><option value="auto">Según la fecha del equipo</option><option value="">Sin temporada</option>${Object.entries(AN.SEASONS).map(([k,s]) => `<option value="${k}">${esc(s.l)}</option>`).join('')}</select>
          <span class="pf-note">Tipo de decoración (solo simulación)</span>
          <div class="pf-mobile-dec" role="group" aria-label="Tipo de decoración">
            <button type="button" data-mdeco="full" aria-pressed="false">Completa</button>
            <button type="button" data-mdeco="min" aria-pressed="false">Solo colores</button>
          </div>
          <span class="pf-note" role="status">La simulación no altera el borrador ni el tema publicado.</span>
        </div><div class="pf-pvbar"><span class="mono" id="pf-pvl">VISTA PREVIA DEL BORRADOR</span><button type="button" class="ed-btn" id="pf-cmp" aria-pressed="false">Comparar con lo publicado</button><select id="pf-sim" aria-label="Simular temporada" class="pf-simsel"><option value="auto">Temporada: según la fecha</option><option value="">Sin temporada</option>${Object.entries(AN.SEASONS).map(([k, s]) => `<option value="${k}">Simular ${s.l}</option>`).join('')}</select><span class="pf-seg"><button type="button" data-dev="desk">Escritorio</button><button type="button" data-dev="mobile">Móvil</button></span></div><p class="pf-note pf-pvhint">Haz clic en una parte de la vista previa para editarla.</p><div class="pf-frame" id="pf-frame"></div></div></div></div>`;
    // Lectura de equipo independiente de vista previa.
    const teamDefaultsUser = getUser()?.id, teamDefaultsTeam = T.team.id;
    void mountTeamReaderDefaults({ app, sb, teamId: teamDefaultsTeam, esc, notify: toast,
      allowed: () => getUser()?.id === teamDefaultsUser && T.team?.id === teamDefaultsTeam && can('profile')
    }).catch(e => toast(e.message || 'No se pudieron cargar los predeterminados de lectura'));
    // Datos de la vista previa: la identidad del borrador sobre los datos publicados.
    const draftData = () => { const S = { ...S0() }; delete S.featured_works; Object.entries(LEGACY_SECT).forEach(([k, sec]) => { S[k] = !d.hidden.includes(sec); }); LINKS.forEach(([k]) => { if (ID.links[k]) S[k] = ID.links[k]; else delete S[k]; }); return { ...D, mem: draftMem, t: { ...D.t, name: ID.name, slug: ID.slug, bio: ID.bio, langs: ID.langs, avatar_path: ID.avatar_path, banner_path: ID.banner_path, color: d.accent, settings: { ...S, show_team_logo: ID.show_team_logo, show_reader_logo: ID.show_reader_logo, timezone: ID.timezone } } }; };
    let pvQ = 0, showPub = false;
    const pvNow = () => { pvQ = 0; const f = $('#pf-frame'); if (!f) return; const previewBase = showPub ? D.t.design : d, previewDesign = matchMedia('(max-width:767px)').matches && UI.mobDeco ? { ...previewBase, seasons: { ...previewBase?.seasons, deco: UI.mobDeco } } : previewBase; const data = showPub ? D : draftData(); const cmp = $('#pf-cmp'); if (cmp) { cmp.classList.toggle('on', showPub); cmp.setAttribute('aria-pressed', showPub); cmp.textContent = showPub ? 'Viendo lo publicado' : 'Comparar con lo publicado'; } $('#pf-pvl').textContent = showPub ? 'VERSIÓN PUBLICADA' : 'VISTA PREVIA DEL BORRADOR'; f.classList.toggle('mobile', UI.dev === 'mobile'); f.classList.toggle('pf-pick', !showPub); UI.stop?.(); f.innerHTML = TP.render(data, previewDesign, { esc, media, sim: UI.sim, top: '<div class="tp2-top"><a class="tp2-edit" href="#">⚙ Personalizar</a></div>' + (pending() && !showPub ? '<div class="tp2-draft"><b>Vista previa del borrador</b><span>Así se verá la página cuando publiques los cambios.</span></div>' : '') }); f.querySelectorAll('a').forEach(a => a.addEventListener('click', e => e.preventDefault())); const rt = f.querySelector('.tp2'); TP.bind(rt); TP.fillFollow(rt, false, 0); UI.stop = AN.animate(rt, TP.effective(previewDesign, data.t.color, UI.sim), { scroller: f, mobile: UI.dev === 'mobile' }); const sl = $('#pf-sim'); if (sl) sl.value = UI.sim ?? 'auto'; const ms = $('#pf-msim'); if (ms) ms.value = UI.sim ?? 'auto'; app.querySelectorAll('[data-mdeco]').forEach(b => { const chosen = (UI.mobDeco || TP.normalize(previewBase, D.t.color).seasons.deco) === b.dataset.mdeco; b.classList.toggle('on', chosen); b.setAttribute('aria-pressed', String(chosen)); }); app.querySelectorAll('[data-dev]').forEach(b => b.classList.toggle('on', b.dataset.dev === UI.dev)); };
    const pv = () => { if (!pvQ) pvQ = requestAnimationFrame(pvNow); };
    const contrastNote = () => { const el = $('#pf-ctr'); if (!el) return; const v = TP.vars(d), act = v.match(/--act:(#[0-9a-f]{6})/i)[1]; const tc = TP.textContrast(d); el.textContent = [tc < 4.5 ? `El texto casi no se lee sobre el fondo (contraste ${tc.toFixed(1)}:1; se recomienda 4.5 o más).` : '', act.toLowerCase() !== d.accent ? 'Este color tiene poco contraste con el fondo: en los textos se usa una versión más legible.' : ''].filter(Boolean).join(' '); el.style.color = tc < 4.5 ? '#f59e7a' : ''; };
    const status = () => { const s = $('#pf-st'); if (!s) return; s.className = 'pf-st' + (pending() ? ' warn' : ''); const n = PTABS.filter(([k]) => tabDirty(k)).length; s.textContent = saving ? 'Guardando borrador…' : pending() ? `● Borrador sin publicar · ${n === 1 ? '1 pestaña' : n + ' pestañas'} con cambios` + (savedAt && !legacy ? ' · guardado ' + fmtTz(savedAt, { hour: '2-digit', minute: '2-digit' }) : '') : '✓ Lo que ves es lo publicado'; $('#pf-pub').disabled = !pending(); $('#pf-discard').disabled = !pending(); const tb = $('#pf-tabs'); if (tb) { tb.innerHTML = tabsHTML(); bindTabs(); } };
    const saveNow = () => legacy ? sb.rpc('team_design_save', { p_team: T.team.id, p_design: d }) : sb.rpc('team_page_save', { p_team: T.team.id, p_design: d, p_profile: idChanged() ? ID : null });
    const save = () => { clearTimeout(saveT); saveT = setTimeout(async () => { saving = true; status(); saveT = 0; const snapshot = snapState(); const { data, error } = await saveNow(); saving = false; if (error) { toast(errMsg(error)); } else { savedAt = data; savedDesign = snapshot; } status(); }, 700); };
    const redraw = (keep = true) => { const pn = $('#pf-panel'), y = keep ? pn.scrollTop : 0; pn.innerHTML = panel(); pn.setAttribute('aria-labelledby', 'pf-tab-' + UI.tab); bindPanel(); clip(); pn.scrollTop = y; if (UI.tab === 'ajustes') hist(); contrastNote(); };
    const goTab = k => { if (!VIEWS[k] || k === UI.tab) return; UI.tab = k; history.replaceState({}, '', location.pathname + '?s=' + k); status(); redraw(false); };
    function bindTabs(){ app.querySelectorAll('[data-ptab]').forEach(b => { b.onclick = () => goTab(b.dataset.ptab); b.onkeydown = e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); const i = PTABS.findIndex(t => t[0] === UI.tab), j = (i + (e.key === 'ArrowRight' ? 1 : -1) + PTABS.length) % PTABS.length; goTab(PTABS[j][0]); $('#pf-tab-' + UI.tab)?.focus(); }; }); }
    const set = (o, full) => { d = TP.normalize({ ...d, ...o }, D.t.color); showPub = false; if (!('theme' in o) && Object.keys(o).some(k => !['order', 'hidden', 'composition', 'savedCompositions', 'mobile', 'featured', 'announce', 'motto', 'layout', 'editorial', 'community', 'seasons', 'anim', 'part', 'intensity'].includes(k)) && !String(d.theme).startsWith('mine:')) d.theme = 'custom'; pv(); contrastNote(); status(); save(); track?.(); if (full) redraw(); };
    const setID = (o, full) => { ID = { ...ID, ...o }; showPub = false; pv(); status(); save(); track?.(); if (full) redraw(); };
    async function hist(){
      const { data } = await sb.from('team_design_versions').select('id,created_at,design,created_by').eq('team_id', T.team.id).order('created_at', { ascending: false }).limit(10);
      const nm = await names((data || []).map(x => x.created_by)), box = $('#pf-hist'); if (!box) return;
      box.innerHTML = (data || []).map((v, i) => { const x = TP.normalize(v.design, D.t.color); return `<div class="pf-h"><span class="pf-sw" style="background:${x.accent}"></span><span><b>${i === 0 ? 'Publicada ahora' : fmtTz(v.created_at, { dateStyle: 'medium', timeStyle: 'short' })}</b><small>${esc((TP.THEMES[x.theme]?.l || 'Personalizado') + ' · ' + TP.TEMPLATES[x.template][0] + ' · ' + (nm[v.created_by] || ''))}</small></span>${i ? `<button class="lnk" data-rest="${v.id}">Restaurar</button>` : '<span></span>'}</div>`; }).join('') || '<p class="pf-note">Aún no publicas ningún diseño.</p>'; clip();
      box.querySelectorAll('[data-rest]').forEach(b => b.onclick = () => busy(b, async () => { const r = await rpc('team_design_restore', { p_version: +b.dataset.rest }); d = TP.normalize(r, D.t.color); savedAt = new Date().toISOString(); savedDesign = snapState(); redraw(); pv(); status(); toast('Versión restaurada en el borrador'); }));
    }
    const upImg = async (file, kind, max) => {
      if (!file) return; if (file.size > max) throw new Error(`La imagen pesa más de ${max / 1048576} MB`);
      if (kind === 'logo') { const img = await createImageBitmap(file).catch(() => null); if (img && (img.width < 512 || img.height < 512)) toast('Aviso: el logo mide menos de 512×512 y puede verse borroso'); }
      // Banner: WebP hasta 2400 px de ancho si ahorra ≥20 %. El logo se sube tal cual.
      if (kind === 'banner') file = await optimizeStudioCover(file, 2400, 2400, { quality: .86, minSaving: .2, reencodeWebp: false });
      const ext = file.type === 'image/webp' ? 'webp' : (file.name?.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
      const path = `${T.team.id}/profile/${kind}-${Date.now()}.${ext}`;
      const { error } = await sb.storage.from('obi-media').upload(path, file, { contentType: file.type }); if (error) throw error;
      return path;
    };
    function bindPanel(){
      const P = $('#pf-panel');
      // identidad, enlaces y ajustes (borrador de identidad: ID)
      const on = (sel, ev, fn) => { const el = P.querySelector(sel); if (el) el[ev] = fn; };
      on('#pf-name', 'oninput', e => setID({ name: e.target.value }));
      on('#pf-slug', 'oninput', e => { const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); e.target.value = v; setID({ slug: v }); });
      on('#pf-bio', 'oninput', e => { $('#pf-bc').textContent = e.target.value.length + ' / 600'; setID({ bio: e.target.value }); });
      on('#pf-lu', 'onchange', e => setID({ show_team_logo: e.target.checked }));
      on('#pf-lr', 'onchange', e => setID({ show_reader_logo: e.target.checked }, true));
      on('#pf-flogo', 'onchange', e => busy(null, async () => { const p = await upImg(e.target.files[0], 'logo', 1048576); e.target.value = ''; if (p) setID({ avatar_path: p }, true); }));
      on('#pf-fban', 'onchange', e => busy(null, async () => { const p = await upImg(e.target.files[0], 'banner', 3 * 1048576); e.target.value = ''; if (p) setID({ banner_path: p }, true); }));
      on('#pf-nologo', 'onclick', () => setID({ avatar_path: null, seo: { ...ID.seo, imagePath: ID.seo.imagePath === ID.avatar_path ? '' : ID.seo.imagePath } }, true));
      on('#pf-noban', 'onclick', () => setID({ banner_path: null, seo: { ...ID.seo, imagePath: ID.seo.imagePath === ID.banner_path ? '' : ID.seo.imagePath } }, true));
      P.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { const k = b.dataset.lang, add = !ID.langs.includes(k); b.classList.toggle('on', add); b.setAttribute('aria-pressed', add); setID({ langs: (add ? [...ID.langs, k] : ID.langs.filter(x => x !== k)).sort() }); });
      P.querySelectorAll('[data-link]').forEach(i => i.oninput = () => { setID({ links: { ...ID.links, [i.dataset.link]: i.value.trim() } }); const bad = LINKS.filter(([k]) => ID.links[k] && !/^https:\/\//.test(ID.links[k])).map(x => x[1]); $('#pf-lerr').textContent = bad.length ? bad.join(', ') + ': el enlace debe empezar con https://' : ''; });
      if (UI.tab === 'enlaces') import('/patreon.js?v=1').then(m => { const el = document.getElementById('pt-team'); if (el) { el.innerHTML = ''; m.campaignBox(el, { sb, url, esc, toast, owner: T.team.id, edit: true }); } });
      on('#pf-tz', 'onchange', e => setID({ timezone: e.target.value }));
      on('#pf-aniv', 'oninput', e => setID({ anniversary: e.target.value }));
      on('#pf-anivm', 'oninput', e => { $('#pf-ac2').textContent = e.target.value.length + ' / 200'; setID({ anniversary_msg: e.target.value }); });
      P.querySelectorAll('[data-tseo]').forEach(i => i[i.type === 'checkbox' || i.tagName === 'SELECT' ? 'onchange' : 'oninput'] = () => setID({ seo: { ...ID.seo, [i.dataset.tseo]: i.type === 'checkbox' ? i.checked : i.value } }));
      const previewPhone = () => { UI.dev = 'mobile'; pv(); };
      P.querySelectorAll('[data-mobile-key]').forEach(button => button.onclick = () => {
        const key = button.dataset.mobileKey, value = button.dataset.mobileValue;
        const order = key === 'orderMode' && value === 'propio' && d.mobile.orderMode !== 'propio'
          ? [...d.order] : d.mobile.order;
        UI.dev = 'mobile';
        set({ mobile: { ...d.mobile, [key]: value, order } }, key === 'orderMode');
        if (key !== 'orderMode') P.querySelectorAll('[data-mobile-key="' + key + '"]').forEach(x => {
          const on = x.dataset.mobileValue === value;
          x.classList.toggle('on', on);
          x.setAttribute('aria-checked', String(on));
        });
      });
      const mobileMove = (from, to) => {
        if (d.mobile.orderMode !== 'propio' || from < 0 || to < 0 || from >= d.mobile.order.length || to >= d.mobile.order.length) return;
        const order = [...d.mobile.order], [item] = order.splice(from, 1);
        order.splice(to, 0, item);
        UI.dev = 'mobile';
        set({ mobile: { ...d.mobile, order } }, true);
      };
      P.querySelectorAll('[data-mobile-up]').forEach(b => b.onclick = () => mobileMove(+b.dataset.mobileUp, +b.dataset.mobileUp - 1));
      P.querySelectorAll('[data-mobile-down]').forEach(b => b.onclick = () => mobileMove(+b.dataset.mobileDown, +b.dataset.mobileDown + 1));
      P.querySelector('#pf-mobile-copy')?.addEventListener('click', () => {
        UI.dev = 'mobile';
        set({ mobile: { ...d.mobile, orderMode: 'propio', order: [...d.order] } }, true);
        toast('Orden de escritorio copiado al diseño móvil');
      });
      P.querySelector('#pf-mobile-preview')?.addEventListener('click', previewPhone);
      P.querySelectorAll('[data-comp-preset]').forEach(b => b.onclick = () => {
        const preset = TP.compositionPreset(b.dataset.compPreset);
        if (!preset) return;
        set({ order: preset.order, composition: preset.composition }, true);
        toast('Composición aplicada al borrador. Los bloques ocultos se conservan.');
      });
      P.querySelectorAll('[data-comp-cols]').forEach(b => b.onclick = () => {
        const value = b.dataset.compCols;
        set({ composition: { ...d.composition, columns: value } });
        P.querySelectorAll('[data-comp-cols]').forEach(x => {
          const on = x.dataset.compCols === value;
          x.classList.toggle('on', on);
          x.setAttribute('aria-checked', String(on));
        });
      });
      P.querySelectorAll('[data-comp-emphasis]').forEach(sel => sel.onchange = () => {
        set({ composition: { ...d.composition, emphasis: { ...d.composition.emphasis, [sel.dataset.compEmphasis]: sel.value } } });
      });
      P.querySelector('#pf-comp-reset')?.addEventListener('click', () => {
        const preset = TP.compositionPreset('equilibrada');
        set({ order: preset.order }, true);
        toast('Orden recomendado restaurado. Se conservan la visibilidad y los estilos.');
      });
      P.querySelector('#pf-comp-save')?.addEventListener('click', () => {
        const input = P.querySelector('#pf-comp-name');
        const name = (input?.value || '').trim().slice(0, 40);
        if (!name) return toast('Escribe un nombre para tu composición');
        if (d.savedCompositions.length >= 6) return toast('Máximo de seis composiciones guardadas');
        const id = 'comp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
        set({ savedCompositions: [...d.savedCompositions, { id, name, order: [...d.order], hidden: [...d.hidden], composition: d.composition, mobile: d.mobile }] }, true);
        toast('Composición guardada en el borrador del equipo');
      });
      P.querySelectorAll('[data-comp-apply]').forEach(b => b.onclick = () => {
        const saved = d.savedCompositions.find(x => x.id === b.dataset.compApply);
        if (!saved) return;
        set({ order: [...saved.order], hidden: [...saved.hidden], composition: saved.composition, ...(saved.mobile ? { mobile: saved.mobile } : {}) }, true);
        toast('Composición recuperada en el borrador');
      });
      P.querySelectorAll('[data-comp-remove]').forEach(b => b.onclick = () => {
        set({ savedCompositions: d.savedCompositions.filter(x => x.id !== b.dataset.compRemove) }, true);
        toast('Composición borrada del borrador');
      });
      P.querySelectorAll('[data-ck]').forEach(b => b.onclick = () => {
        const key = b.dataset.ck, value = key === 'memberCount' ? Number(b.dataset.cv) : b.dataset.cv;
        set({ community: { ...d.community, [key]: value } });
        P.querySelectorAll('[data-ck="' + key + '"]').forEach(x => {
          const on = x.dataset.cv === String(value);
          x.classList.toggle('on', on);
          x.setAttribute('aria-checked', String(on));
        });
      });
      P.querySelectorAll('[data-cbool]').forEach(c => c.onchange = () => set({ community: { ...d.community, [c.dataset.cbool]: c.checked } }, c.dataset.cbool === 'showCta'));
      P.querySelector('#pf-cta-text')?.addEventListener('input', e => {
        P.querySelector('#pf-cta-count').textContent = e.target.value.length + ' / 120';
        set({ community: { ...d.community, ctaText: e.target.value } });
      });
      P.querySelectorAll('[data-ek]').forEach(b => b.onclick = () => {
        const key = b.dataset.ek, value = key === 'recentCount' ? Number(b.dataset.ev) : b.dataset.ev;
        set({ editorial: { ...d.editorial, [key]: value } });
        P.querySelectorAll('[data-ek="' + key + '"]').forEach(x => {
          const on = x.dataset.ev === String(value);
          x.classList.toggle('on', on);
          x.setAttribute('aria-checked', String(on));
        });
      });
      const setSectionVisible = (key, visible) => set({ hidden: visible ? d.hidden.filter(k => k !== key) : [...new Set([...d.hidden, key])] }, true);
      P.querySelector('#pf-show-next')?.addEventListener('change', e => setSectionVisible('next', e.target.checked));
      P.querySelector('#pf-show-recent')?.addEventListener('change', e => setSectionVisible('recent', e.target.checked));
      P.querySelector('#pf-show-members')?.addEventListener('change', e => setSectionVisible('members', e.target.checked));
      P.querySelector('#pf-show-announce')?.addEventListener('change', e => setSectionVisible('announce', e.target.checked));
      P.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => {
        const key = b.dataset.lk, value = b.dataset.lv;
        set({ layout: { ...d.layout, [key]: value } });
        P.querySelectorAll('[data-lk="' + key + '"]').forEach(x => {
          const on = x.dataset.lv === value;
          x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on));
        });
      });
      P.querySelectorAll('[data-lbool]').forEach(c => c.onchange = () => set({ layout: { ...d.layout, [c.dataset.lbool]: c.checked } }, c.dataset.lbool === 'nav'));
      P.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => set({ ...TP.THEMES[b.dataset.theme].d, theme: b.dataset.theme }, true));
      P.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { set({ [b.dataset.k]: b.dataset.v }); P.querySelectorAll(`[data-k="${b.dataset.k}"]`).forEach(x => { const o = x.dataset.v === b.dataset.v; x.classList.toggle('on', o); x.setAttribute(x.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-pressed', o); }); if (b.dataset.k === 'pattern') $('#pf-op').disabled = b.dataset.v === 'none'; if (b.dataset.k === 'bg') { if (b.dataset.v === 'propio' && !d._seeded) { d.custom = { ...TP.palette({ ...d, bg: 'oscuro' }) }; d.custom = { bg: d.custom.bg, sf: d.custom.sf, fg: d.custom.fg }; } redraw(); pv(); } P.querySelectorAll('.pf-th').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); });
      P.querySelectorAll('[data-mine]').forEach(b => b.onclick = () => { const m = mine.find(x => x.id === +b.dataset.mine); set({ ...TP.normalize(m.design, D.t.color), layout: d.layout, editorial: d.editorial, community: d.community, composition: d.composition, savedCompositions: d.savedCompositions, mobile: d.mobile, motto: d.motto, theme: 'mine:' + m.id }, true); });
      P.querySelectorAll('[data-mupd]').forEach(b => b.onclick = () => busy(b, async () => { const id = +b.dataset.mupd, { motto, layout, editorial, community, composition, savedCompositions, mobile, ...des } = d; const { error } = await sb.from('team_custom_themes').update({ design: des, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw new Error(errMsg(error)); mine.find(x => x.id === id).design = des; toast('Tema actualizado'); }));
      P.querySelectorAll('[data-mren]').forEach(b => b.onclick = () => busy(b, async () => { const m = mine.find(x => x.id === +b.dataset.mren), n = (await inputObi('Nuevo nombre del tema', {defaultValue:m.name,title:'Renombrar tema'}) || '').trim().slice(0, 40); if (!n || n === m.name) return; const { error } = await sb.from('team_custom_themes').update({ name: n }).eq('id', m.id); if (error) throw new Error(/duplicate|unique/.test(error.message) ? 'Ya tienes un tema con ese nombre' : errMsg(error)); m.name = n; redraw(); }));
      P.querySelectorAll('[data-mdel]').forEach(b => b.onclick = () => busy(b, async () => { const m = mine.find(x => x.id === +b.dataset.mdel); if (!await confirmObi(`¿Borrar el tema «${m.name}»? El borrador actual no cambia.`)) return; const { error } = await sb.from('team_custom_themes').delete().eq('id', m.id); if (error) throw new Error(errMsg(error)); mine = mine.filter(x => x !== m); if (d.theme === 'mine:' + m.id) d.theme = 'custom'; redraw(); }));
      $('#pf-tsave')?.addEventListener('click', e => busy(e.currentTarget, async () => { const n = $('#pf-tname').value.trim().slice(0, 40); if (!n) throw new Error('Ponle nombre al tema'); const { motto, theme, layout, editorial, community, composition, savedCompositions, mobile, seasons, featured, announce, order, hidden, ...des } = d; const { data, error } = await sb.from('team_custom_themes').insert({ team_id: T.team.id, name: n, design: des }).select('id,name,design,updated_at').single(); if (error) throw new Error(/duplicate|unique/.test(error.message) ? 'Ya tienes un tema con ese nombre' : errMsg(error)); mine = [...mine, data].sort((a, b) => a.name.localeCompare(b.name)); d.theme = 'mine:' + data.id; save(); redraw(); toast('Tema «' + n + '» guardado'); }));
      P.querySelectorAll('[data-cc]').forEach(i => i.oninput = () => { P.querySelector(`[data-cx="${i.dataset.cc}"]`).value = i.value; set({ custom: { ...d.custom, [i.dataset.cc]: i.value } }); });
      P.querySelectorAll('[data-cx]').forEach(i => i.oninput = () => { if (/^#[0-9a-f]{6}$/i.test(i.value)) { P.querySelector(`[data-cc="${i.dataset.cx}"]`).value = i.value; set({ custom: { ...d.custom, [i.dataset.cx]: i.value } }); } });
      const dl = (name, txt) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.obi-tema.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
      if ($('#pf-exp')) $('#pf-exp').onclick = () => dl(ID.name + '-diseno', TP.exportTheme(ID.name, d));
      P.querySelectorAll('[data-mexp]').forEach(b => b.onclick = () => { const m = mine.find(x => x.id === +b.dataset.mexp); dl(m.name, TP.exportTheme(m.name, m.design)); });
      if ($('#pf-imp')) $('#pf-imp').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 40000) return toast('El archivo es demasiado grande'); f.text().then(async txt => { try { const th = TP.importTheme(txt), look = TP.normalize(th.design, D.t.color); const { motto, theme, layout, editorial, community, composition, savedCompositions, mobile, featured, announce, order, hidden, ...des } = look; let name = th.name; if (mine.some(x => x.name === name)) name = (name + ' (importado)').slice(0, 40); if (mine.length >= 12) { set({ ...des }, true); return toast('Tema aplicado al borrador (ya tienes 12 temas guardados)'); } const { data, error } = await sb.from('team_custom_themes').insert({ team_id: T.team.id, name, design: des }).select('id,name,design,updated_at').single(); if (error) throw new Error(errMsg(error)); mine = [...mine, data].sort((a, b) => a.name.localeCompare(b.name)); set({ ...des, theme: 'mine:' + data.id }, true); toast('Tema «' + name + '» importado y aplicado'); } catch (er) { toast(er.message || 'No se pudo leer el archivo'); } }); };
      // orden de secciones
      const move = (i, j) => { const o = [...d.order]; const [x] = o.splice(i, 1); o.splice(j, 0, x); set({ order: o }, true); };
      P.querySelectorAll('[data-up]').forEach(b => b.onclick = () => move(+b.dataset.up, +b.dataset.up - 1));
      P.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => move(+b.dataset.dn, +b.dataset.dn + 1));
      P.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const k = b.dataset.eye; set({ hidden: d.hidden.includes(k) ? d.hidden.filter(x => x !== k) : [...d.hidden, k] }, true); });
      let dragK = null; const ord = $('#pf-ord') || document.createElement('ol');
      ord.addEventListener('dragstart', e => { if (e.target.closest('select,button,input')) { e.preventDefault(); return; } const li = e.target.closest('li'); dragK = li?.dataset.sec; li?.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
      ord.addEventListener('dragover', e => { e.preventDefault(); const li = e.target.closest('li'); ord.querySelectorAll('.over').forEach(x => x.classList.remove('over')); if (li && li.dataset.sec !== dragK) li.classList.add('over'); });
      ord.addEventListener('drop', e => { e.preventDefault(); const li = e.target.closest('li'); if (!li || !dragK || li.dataset.sec === dragK) return; move(d.order.indexOf(dragK), d.order.indexOf(li.dataset.sec)); dragK = null; });
      ord.addEventListener('dragend', () => { dragK = null; ord.querySelectorAll('.drag,.over').forEach(x => x.classList.remove('drag', 'over')); });
      // destacadas
      P.querySelectorAll('[data-feat]').forEach(c => c.onchange = () => { const s = c.dataset.feat; let f = d.featured.filter(x => x !== s); if (c.checked) { if (f.length >= 3) { c.checked = false; return toast('Máximo 3 obras destacadas'); } f = [...f, s]; } set({ featured: f }, true); });
      P.querySelectorAll('[data-an]').forEach(c => c.onchange = () => set({ anim: { ...d.anim, [c.dataset.an]: c.checked } }, c.dataset.an === 'particles'));
      P.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => set({ part: { ...d.part, [b.dataset.pk]: b.dataset.pv } }, true));
      $('#pf-pt')?.addEventListener('change', e => set({ part: { ...d.part, type: e.target.value } }));
      $('#pf-pc')?.addEventListener('input', e => set({ part: { ...d.part, color: e.target.value } }));
      const SS = o => set({ seasons: { ...d.seasons, ...o } }, true);
      P.querySelectorAll('[data-deco]').forEach(b => b.onclick = () => SS({ deco: b.dataset.deco }));
      P.querySelectorAll('[data-hemi]').forEach(b => b.onclick = () => SS({ hemi: b.dataset.hemi }));
      if ($('#pf-sman')) $('#pf-sman').onchange = e => SS({ manual: e.target.value });
      P.querySelectorAll('[data-sgd]').forEach(x => x.ontoggle = () => { if (x.open) UI.sg = x.dataset.sgd; else if (UI.sg === x.dataset.sgd) UI.sg = null; });
      P.querySelectorAll('[data-sauto]').forEach(c => c.onchange = () => { const k = c.dataset.sauto; UI.sg = TP.SEASONS[k].g; SS({ auto: c.checked ? [...d.seasons.auto, k] : d.seasons.auto.filter(x => x !== k) }); });
      P.querySelectorAll('[data-sedit]').forEach(b => b.onclick = () => { UI.se = UI.se === b.dataset.sedit ? null : b.dataset.sedit; UI.sg = TP.SEASONS[b.dataset.sedit].g; redraw(); });
      P.querySelectorAll('[data-sgreet]').forEach(i => i.oninput = () => set({ seasons: { ...d.seasons, greet: { ...d.seasons.greet, [i.dataset.sgreet]: i.value } } }));
      P.querySelectorAll('[data-snoorn]').forEach(c => c.onchange = () => { const k = c.dataset.snoorn; UI.sim = k; SS({ noOrn: c.checked ? d.seasons.noOrn.filter(x => x !== k) : [...d.seasons.noOrn, k] }); });
      P.querySelectorAll('[data-sorn0]').forEach(b => b.onclick = () => { const o = { ...d.seasons.orn }; delete o[b.dataset.sorn0]; SS({ orn: o }); });
      P.querySelectorAll('[data-sorn]').forEach(i => i.onchange = async () => { const f = i.files[0]; i.value = ''; if (!f) return; if (f.size > 2e6) return toast('El adorno pesa más de 2 MB'); const k = i.dataset.sorn, path = `${T.team.id}/equipo/temporadas/${k}-${Date.now()}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`; const { error } = await sb.storage.from('obi-media').upload(path, f, { contentType: f.type }); if (error) return toast(errMsg(error)); SS({ orn: { ...d.seasons.orn, [k]: path } }); UI.sim = k; pv(); toast('Adorno subido · se ve en la vista previa'); });
      P.querySelectorAll('[data-ssim]').forEach(b => b.onclick = () => { UI.sim = b.dataset.ssim; pv(); toast('Vista previa con ' + TP.SEASONS[UI.sim].l); });
      const ac = $('#pf-ac'), hx = $('#pf-hex'), swOn = () => P.querySelectorAll('[data-acc]').forEach(x => x.setAttribute('aria-checked', x.dataset.acc === d.accent));
      if (ac) { ac.oninput = () => { hx.value = ac.value; set({ accent: ac.value }); swOn(); }; hx.oninput = () => { if (/^#[0-9a-f]{6}$/i.test(hx.value)) { ac.value = hx.value; set({ accent: hx.value.toLowerCase() }); swOn(); } }; }
      P.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => set({ accent: b.dataset.acc }, true));
      if ($('#pf-op')) $('#pf-op').oninput = e => { $('#pf-opv').textContent = e.target.value + ' %'; set({ patternOp: +e.target.value }); };
      if ($('#pf-motto')) $('#pf-motto').oninput = e => { $('#pf-mc').textContent = e.target.value.length + ' / 120'; set({ motto: e.target.value }); };
    }
    bindTabs(); bindPanel(); clip(); pv(); contrastNote(); status(); if (UI.tab === 'ajustes') hist();
    app.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => { UI.dev = b.dataset.dev; pv(); });
    $('#pf-cmp').onclick = () => { showPub = !showPub; pv(); };
    $('#pf-sim').onchange = e => { UI.sim = e.target.value === 'auto' ? undefined : e.target.value; pv(); };
    $('#pf-msim').onchange = e => { UI.sim = e.target.value === 'auto' ? undefined : e.target.value; pv(); };
    app.querySelectorAll('[data-mdeco]').forEach(b => b.onclick = () => { UI.mobDeco = b.dataset.mdeco; pv(); });
    // Clic en la vista previa: abre la pestaña que edita esa parte.
    $('#pf-frame').addEventListener('click', e => { if (showPub || e.target.closest('[data-car],[data-follow],button')) return; const hit = PSECT.find(([sel]) => e.target.closest(sel)); if (hit) goTab(hit[1]); });
    // deshacer / rehacer (diseño e identidad)
    const past = [], future = []; let lastPush = 0, snap = J({ d, ID });
    const track = () => { const now = Date.now(), cur = J({ d, ID }); if (cur === snap) return; if (now - lastPush > 500 || !past.length) past.push(snap); if (past.length > 60) past.shift(); future.length = 0; snap = cur; lastPush = now; };
    const jump = (from, to) => { if (!from.length) return toast(from === past ? 'Nada que deshacer' : 'Nada que rehacer'); to.push(J({ d, ID })); const x = JSON.parse(from.pop()); d = TP.normalize(x.d, D.t.color); ID = normID(x.ID); snap = J({ d, ID }); redraw(); pv(); contrastNote(); status(); save(); };
    const key = e => { if (!document.body.contains($('#pf-panel') || document.createElement('i'))) return removeEventListener('keydown', key); if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName) && document.activeElement.type !== 'color' && document.activeElement.type !== 'range') return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? jump(future, past) : jump(past, future); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); jump(future, past); } };
    addEventListener('keydown', key);
    // no perder el último cambio al salir
    const flush = () => { if (saveT) { clearTimeout(saveT); saveT = 0; saveNow(); } };
    const leave = e => { if (!document.body.contains($('#pf-panel') || document.createElement('i'))) return removeEventListener('beforeunload', leave); if (saveT || saving || (legacy && idChanged())) { flush(); e.preventDefault(); e.returnValue = ''; } };
    addEventListener('beforeunload', leave);
    document.addEventListener('click', function nav(e){ if (!$('#pf-panel')) return document.removeEventListener('click', nav, true); if (e.target.closest('a[href]')) flush(); }, true);
    const checkID = () => {
      if (ID.name.trim().length < 2) { goTab('identidad'); throw new Error('El nombre del equipo es muy corto'); }
      if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(ID.slug)) { goTab('identidad'); throw new Error('La dirección debe tener de 3 a 40 caracteres: minúsculas, números y guiones'); }
      const bad = LINKS.find(([k]) => ID.links[k] && !/^https:\/\//.test(ID.links[k])); if (bad) { goTab('enlaces'); throw new Error(bad[1] + ': el enlace debe empezar con https://'); }
    };
    $('#pf-pub').onclick = e => busy(e.currentTarget, async () => {
      clearTimeout(saveT); saveT = 0; const idCh = idChanged();
      if (idCh) checkID();
      if (idCh && ID.slug !== D.t.slug && !await confirmObi(`¿Cambiar la dirección a elobidellector.com/equipo/${ID.slug}? Los enlaces viejos dejarán de funcionar.`)) return;
      const seo = cleanSeo(ID.seo, { allowedImages: [ID.banner_path, ID.avatar_path].filter(Boolean) });
      const S = { ...S0() }; delete S.featured_works; Object.entries(LEGACY_SECT).forEach(([k, sec]) => { S[k] = !d.hidden.includes(sec); }); LINKS.forEach(([k]) => { if (ID.links[k]) S[k] = ID.links[k]; else delete S[k]; }); Object.assign(S, { show_team_logo: ID.show_team_logo, show_reader_logo: ID.show_reader_logo, timezone: ID.timezone, seo });
      if (legacy) {
        const { error } = await sb.from('teams').update({ name: ID.name.trim(), slug: ID.slug, bio: ID.bio.trim() || null, color: d.accent, langs: ID.langs, avatar_path: ID.avatar_path, banner_path: ID.banner_path, settings: S, anniversary: ID.anniversary || null, anniversary_msg: ID.anniversary_msg.trim() || null }).eq('id', T.team.id);
        if (error) throw new Error(/teams_slug_key/.test(error.message) ? 'Esa dirección ya la usa otro equipo' : /teams_profile_checks/.test(error.message) ? 'Revisa el nombre, la dirección y la presentación' : errMsg(error));
        await rpc('team_design_save', { p_team: T.team.id, p_design: d });
      } else await rpc('team_page_save', { p_team: T.team.id, p_design: d, p_profile: idCh ? { ...ID, seo } : null });
      await rpc('team_design_publish', { p_team: T.team.id });
      Object.assign(D.t, { name: ID.name.trim(), slug: ID.slug, bio: ID.bio.trim(), langs: [...ID.langs], avatar_path: ID.avatar_path, banner_path: ID.banner_path, anniversary: ID.anniversary, anniversary_msg: ID.anniversary_msg.trim(), color: d.accent, settings: S, design: d });
      ID = idOf(D.t); Object.assign(T.team, { name: D.t.name, color: d.accent, slug: D.t.slug }); T.tz = ID.timezone; snap = J({ d, ID }); savedDesign = snapState();
      $('#pf-live').href = '/equipo/' + D.t.slug; status(); redraw(); pv(); toast('Página publicada');
    });
    $('#pf-discard').onclick = e => busy(e.currentTarget, async () => { if (!await confirmObi('¿Descartar el borrador y volver a lo publicado?')) return; clearTimeout(saveT); saveT = 0; d = pubD(); ID = pubID(); await rpc(legacy ? 'team_design_save' : 'team_page_save', legacy ? { p_team: T.team.id, p_design: d } : { p_team: T.team.id, p_design: d, p_profile: null }); savedDesign = snapState(); redraw(); pv(); status(); toast('Borrador descartado'); });
    $('#pf-share').onclick = e => busy(e.currentTarget, async () => { const shared = await previewShareLink({ origin: location.origin, slug: D.t.slug, token, savedDesign, currentDesign: snapState(), queued: !!saveT, saving, generateToken: () => rpc('team_design_new_token', { p_team: T.team.id }) }); token = shared.token; try { await navigator.clipboard.writeText(shared.link); toast('Enlace copiado · cualquiera con él ve el borrador guardado'); } catch { await inputObi('Copia este enlace:', {defaultValue:shared.link,title:'Enlace para compartir'}); } });
  }

  // ---------- lectores: comunidad, estadísticas y descargas ----------
  const pick = (works, cur, id = 'fs', all = 'Todas las obras') => `<select id="${id}" aria-label="Obra">${all ? `<option value="">${all}</option>` : ''}${(works || []).map(w => `<option value="${w.id}" ${cur === w.id ? 'selected' : ''}>${esc(w.short || w.title)}</option>`).join('')}</select>`;
  const chLbl = (n, t) => 'Cap. ' + n + (t ? ' — ' + String(t).replace(/^(Cap[íi]tulo|Cap\.)\s*\d+\s*[—–:-]?\s*/, '') : '');
  async function teamWorks(){ const { data } = await sb.from('series').select('id,slug,title,short,theme').eq('team_id', T.team.id).is('archived_at', null).order('title'); return data || []; }
  // Obras ajenas con colaboración aceptada: solo para consultar datos (estadísticas).
  async function collabWorks(){
    const { data, error } = await sb.from('collaborations').select('series(id,slug,title,short,theme,archived_at)').eq('invited_team', T.team.id).eq('status', COLLABORATION_STATUS.active);
    if (error) { console.warn('Obras en colaboración', error.message); return []; }
    return (data || []).map(c => c.series).filter(s => s?.id && !s.archived_at)
      .map(s => ({ ...s, collab: true, short: (s.short || s.title) + ' · colaboración' }));
  }

  async function community(){
    if (!(await ensure())) return;
    const F = community.f || (community.f = { tab: 'erratas', st: 'open', work: '', unans: true, n: 50 });
    app.innerHTML = shell('Comunidad', skel('Cargando Comunidad…'), '/estudio/comunidad'); bindPicker(community);
    const works = await teamWorks(), W = Object.fromEntries(works.map(w => [w.id, w])), mod = can('review'), me = getUser()?.id;
    let body = '';
    if (F.tab === 'erratas') {
      const ids = (F.work ? [F.work] : works.map(w => w.id));
      const { data: reps } = ids.length ? await sb.from('reports').select('id,kind,quote,fix,status,created_at,user_id,chapter_id,chapters!inner(num,title,series_id)').in('chapters.series_id', ids).eq('status', F.st).order('created_at', { ascending: false }).limit(F.n + 1) : { data: [] };
      const list = (reps || []).slice(0, F.n), nm = await names(list.map(r => r.user_id));
      body = `<div class="cm-f"><span class="lg-chips">${[['open','Abiertas'],['fixed','Corregidas'],['dismissed','Descartadas']].map(([k, l]) => `<button class="ed-chip ${F.st === k ? 'on' : ''}" aria-pressed="${F.st === k}" data-st="${k}">${l}</button>`).join('')}</span>${pick(works, F.work)}</div>
        <div class="lg-list">${list.map(r => `<div class="cm-row"><span class="cm-w"><span class="mono">${esc((W[r.chapters.series_id]?.short || W[r.chapters.series_id]?.title || '').toUpperCase())} · ${esc(chLbl(r.chapters.num, r.chapters.title))}${r.kind ? ' · ' + esc(r.kind) : ''}</span>
          <span class="cm-q"><q>${esc(r.quote || '')}</q>${r.fix ? ` <span aria-hidden="true">→</span> <b>${esc(r.fix)}</b>` : ''}</span><small>${esc(nm[r.user_id] || 'Lector')} · ${ago(r.created_at)}</small></span>
          <span class="cm-a"><a class="btn ghost" href="/estudio/editar/${r.chapter_id}">Abrir en el editor</a>${mod && F.st === 'open' ? `<button class="btn ghost" data-rfix="${r.id}">Ya está corregida</button><button class="lnk danger" data-rdis="${r.id}">Descartar</button>` : mod && F.st !== 'open' ? `<button class="lnk" data-rre="${r.id}">Reabrir</button>` : ''}</span></div>`).join('') || `<p class="tb-empty">${F.st === 'open' ? 'Sin erratas abiertas. Los lectores las reportan seleccionando texto en el lector.' : 'Nada por aquí.'}</p>`}</div>
        ${(reps || []).length > F.n ? '<button class="btn ghost" id="more">Cargar más</button>' : ''}
        <p class="mono">Al marcarla como corregida, quien la reportó recibe un aviso de agradecimiento. Para aplicar la corrección en el texto, ábrela en el editor.</p>`;
    } else {
      const { data: coms, error } = await sb.rpc('team_comments', { p_team: T.team.id, p_unanswered: F.unans, p_series: F.work || null, p_limit: F.n + 1, p_before: null });
      if (error) throw error;
      const list = (coms || []).slice(0, F.n);
      body = `<div class="cm-f"><label class="tb-inl"><input type="checkbox" id="unans" ${F.unans ? 'checked' : ''}> Solo sin respuesta del equipo</label>${pick(works, F.work)}</div>
        <div class="lg-list">${list.map(m => `<div class="cm-row" data-c="${m.id}"><span class="cm-w"><span class="mono"><a href="/leer/${esc(m.series_slug)}/${m.ch_num}">${esc((m.series_title || '').toUpperCase())} · ${esc(chLbl(m.ch_num, m.ch_title))}</a>${m.para != null ? ' · párrafo ' + (m.para + 1) : ''}${m.pinned ? ' · <b style="color:#f2c230">FIJADO</b>' : ''}</span>
          <span class="cm-body">${m.spoiler ? '<span class="cm-sp">SPOILER</span> ' : ''}${esc(m.body)}</span>
          <small>${esc(m.username || 'Lector')}${m.from_team ? ' · <b style="color:#f2c230">EQUIPO</b>' : ''} · ${ago(m.created_at)}${m.replies ? ' · ' + m.replies + (m.replies === 1 ? ' respuesta' : ' respuestas') : ''}${m.team_replied ? ' · <span style="color:#a9d18e">✓ respondido</span>' : ''}</small>
          <div class="cm-reply" hidden><textarea rows="2" maxlength="2000" placeholder="Responder como ${esc(T.team.name)}…" aria-label="Respuesta"></textarea><span><button class="btn" data-send="${m.id}" data-ch="${m.chapter_id}">Responder</button><button class="btn ghost" data-cancel="1">Cancelar</button></span></div></span>
          <span class="cm-a"><button class="btn ghost" data-rep="${m.id}">Responder</button>${mod ? `<button class="lnk" data-pin="${m.id}" data-on="${!m.pinned}">${m.pinned ? 'Desfijar' : 'Fijar'}</button><button class="lnk danger" data-del="${m.id}">Borrar</button>` : ''}</span></div>`).join('') || `<p class="tb-empty">${F.unans ? 'Ningún comentario espera respuesta.' : 'Aún no hay comentarios.'}</p>`}</div>
        ${(coms || []).length > F.n ? '<button class="btn ghost" id="more">Cargar más</button>' : ''}
        <p class="mono">Tu respuesta aparece con tu usuario y la marca EQUIPO, y quien comentó recibe un aviso. Fijar deja un comentario arriba en su capítulo.</p>`;
    }
    app.querySelector('.s2-main').innerHTML = app.querySelector('.s2-head').outerHTML + `<div class="lg"><div class="cm-tabs" role="tablist">${[['erratas','Erratas'],['comentarios','Comentarios']].map(([k, l]) => `<button role="tab" aria-selected="${F.tab === k}" class="${F.tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>${body}</div>`;
    const again = o => { Object.assign(F, o); community(); };
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => again({ tab: b.dataset.tab, n: 50 }));
    app.querySelectorAll('[data-st]').forEach(b => b.onclick = () => again({ st: b.dataset.st, n: 50 }));
    $('#fs').onchange = e => again({ work: e.target.value, n: 50 });
    $('#unans')?.addEventListener('change', e => again({ unans: e.target.checked, n: 50 }));
    $('#more')?.addEventListener('click', () => again({ n: F.n + 50 }));
    const setRep = (id, status) => async () => { const { error } = await sb.from('reports').update({ status }).eq('id', id); if (error) throw new Error(errMsg(error)); toast(status === 'fixed' ? 'Errata corregida · avisamos a quien la reportó' : status === 'dismissed' ? 'Errata descartada' : 'Errata reabierta'); community(); };
    app.querySelectorAll('[data-rfix]').forEach(b => b.onclick = () => busy(b, setRep(b.dataset.rfix, 'fixed')));
    app.querySelectorAll('[data-rdis]').forEach(b => b.onclick = () => busy(b, setRep(b.dataset.rdis, 'dismissed')));
    app.querySelectorAll('[data-rre]').forEach(b => b.onclick = () => busy(b, setRep(b.dataset.rre, 'open')));
    app.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => { const box = b.closest('.cm-row').querySelector('.cm-reply'); box.hidden = false; box.querySelector('textarea').focus(); });
    app.querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => { b.closest('.cm-reply').hidden = true; });
    app.querySelectorAll('[data-send]').forEach(b => b.onclick = () => busy(b, async () => { const tx = b.closest('.cm-reply').querySelector('textarea').value.trim(); if (!tx) throw new Error('Escribe una respuesta'); const { error } = await sb.from('comments').insert({ chapter_id: b.dataset.ch, parent_id: +b.dataset.send, user_id: me, body: tx }); if (error) throw new Error(errMsg(error)); toast('Respuesta publicada'); community(); }));
    app.querySelectorAll('[data-pin]').forEach(b => b.onclick = () => busy(b, async () => { await rpc('comment_pin', { p_id: +b.dataset.pin, p_on: b.dataset.on === 'true' }); toast(b.dataset.on === 'true' ? 'Comentario fijado' : 'Comentario desfijado'); community(); }));
    app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => busy(b, async () => { if (!await confirmObi('¿Borrar este comentario y sus respuestas?')) return; const { error } = await sb.from('comments').delete().eq('id', b.dataset.del); if (error) throw new Error(errMsg(error)); toast('Comentario borrado'); community(); }));
  }

  async function stats(){
    if (!(await ensure())) return;
    const [own, shared] = await Promise.all([teamWorks(), collabWorks()]);
    const works = [...own, ...shared.filter(s => !own.some(w => w.id === s.id))];
    const F = stats.f || (stats.f = { work: '', days: 30, sort: 'order' });
    if (!F.work || !works.some(w => w.id === F.work)) F.work = works[0]?.id || '';
    app.innerHTML = shell('Estadísticas', works.length ? skel('Calculando estadísticas…', 'kpi') : '<p class="tb-empty">Aún no hay obras.</p>', '/estudio/estadisticas'); bindPicker(stats);
    if (!works.length) return;
    const d = await rpc('series_stats', { p_series: F.work, p_days: F.days });
    const fbP = sb.rpc('series_feedback', { p_series: F.work });
    const chs = d.chapters || [], daily = d.daily || [], w = works.find(x => x.id === F.work), c = wcolor(w);
    const sum = k => chs.reduce((a, x) => a + (+x[k] || 0), 0), fmt = n => (+n || 0).toLocaleString('es-MX');
    const base = Math.max(1, +chs[0]?.finished || 0), scale = dailyViewsScale(daily), maxD = scale.top;
    const meaning=viewsColumnMeaning(F.days);
    const kpi = (l, v, n, col) => `<div class="s2-kpi" style="--c:${col}"><small>${l}</small><b>${v}</b><span>${n}</span></div>`;
    const sorted = [...chs].sort((a, b) => F.sort === 'order' ? 0 : (+b[F.sort] || 0) - (+a[F.sort] || 0));
    const col = (k, l, help='') => `<th scope="col"><button class="st-sort ${F.sort === k ? 'on' : ''}" data-sort="${k}"${help ? ` title="${esc(help)}"` : ''}>${l}</button></th>`;
    const dayL = s => s ? fmtTz(s + 'T12:00', { day: 'numeric', month: 'short' }) : '—';
    const hasData = sum('views_total') + sum('finished') + sum('comments') > 0;
    app.querySelector('.s2-main').innerHTML = app.querySelector('.s2-head').outerHTML + `<div class="lg">
      <div class="cm-f">${pick(works, F.work, 'fs', '')}<span class="lg-chips">${[[7,'7 días'],[30,'30 días'],[90,'90 días']].map(([k, l]) => `<button class="ed-chip ${F.days === k ? 'on' : ''}" aria-pressed="${F.days === k}" data-days="${k}">${l}</button>`).join('')}</span></div>
      <div class="s2-kpis" style="margin:0">${kpi('Vistas · ' + F.days + ' días', fmt(sum('views')), fmt(sum('views_total')) + ' en total', c)}${kpi('Seguidores', fmt(d.followers), 'reciben aviso de cada volumen', '#8cc3f2')}${kpi('Lecturas completas', fmt(sum('finished')), 'capítulos terminados por lectores con cuenta', '#a9d18e')}${kpi('Comentarios', fmt(sum('comments')), fmt(sum('reactions')) + ' reacciones', '#c9a8f2')}</div>
      <div id="st-profile-visits"></div><div id="st-fb"></div>
      <section class="s2-box"><div class="s2-bh"><h2>Vistas por día</h2><span class="mono">${dayL(daily[0]?.day)} – ${dayL(daily[daily.length - 1]?.day)}</span></div>
        <div class="st-plot" aria-label="Gráfico diario con escala visible">
          <div class="st-axis-y" aria-hidden="true">${scale.ticks.map(v=>`<span>${fmt(v)}</span>`).join('')}</div>
          <div class="st-plot-data">
            <div class="st-bars" role="img" aria-label="Vistas por día en los últimos ${F.days} días; valor máximo ${fmt(maxD)}">${daily.map(x => `<span title="${dayL(x.day)}: ${fmt(x.n)} vistas" style="height:${Math.max(2, Math.round(+x.n / maxD * 100))}%;background:${+x.n ? c : '#2f2a20'}"></span>`).join('')}</div>
            <div class="st-axis-x"><span>${dayL(daily[0]?.day)}</span><span>${dayL(daily[daily.length-1]?.day)}</span></div>
          </div>
        </div>
        ${hasData ? '' : '<p class="mono" style="margin:8px 0 0">Las vistas por capítulo se cuentan desde hoy: una por lector, capítulo y día.</p>'}</section>
      <p class="mono st-metric-help" id="st-metric-help">${esc(meaning.caption)}</p>
      <div class="st-tw" role="region" aria-label="Estadísticas de capítulos" aria-describedby="st-metric-help" tabindex="0"><table class="st-t"><thead><tr>${col('order', 'Capítulo')}${col('views', 'Vistas', meaning.views)}${col('views_total', 'Total', meaning.total)}${col('finished', 'Terminaron')}<th scope="col">Retención</th>${col('here', 'Se quedaron aquí')}${col('comments', 'Coment.')}${col('reactions', 'Reacc.')}${col('reports', 'Erratas')}</tr></thead>
        <tbody>${sorted.map(x => { const r = Math.min(100, Math.round(+x.finished / base * 100)); return `<tr><th scope="row"><a href="/estudio/editar/${x.id}">${esc(editorialChapterLabel(x))}</a><small>Vol. ${x.vol}${x.publish_at ? ' · ' + fmtTz(x.publish_at, { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</small></th>
          <td>${fmt(x.views)}</td><td>${fmt(x.views_total)}</td><td>${fmt(x.finished)}</td><td><span class="st-ret" title="${r} % de quienes terminaron el primero"><i style="width:${r}%;background:${c}"></i></span><small>${r} %</small></td><td>${+x.here ? fmt(x.here) : '—'}</td><td>${fmt(x.comments)}</td><td>${fmt(x.reactions)}</td><td style="color:${+x.reports ? '#f59e7a' : ''}">${+x.reports ? fmt(x.reports) : '—'}</td></tr>`; }).join('') || '<tr><td colspan="9" class="tb-empty">Sin capítulos publicados.</td></tr>'}</tbody></table></div>
      <p class="mono">«Terminaron» y «Se quedaron aquí» solo cuentan lectores con cuenta. Retención: terminaron este capítulo / terminaron el primero. «Se quedaron aquí» son quienes lo empezaron y no han seguido: un número alto puede indicar un capítulo difícil.</p></div>`;
    void paintProfileVisitStats(sb, F.work, F.days, app.querySelector('#st-profile-visits'));
    fbP.then(({ data: fb, error }) => { const el = document.getElementById('st-fb'); if (!el || error || !fb) return;
      const RL = { leidas: 'Más leídas', tendencia: 'Tendencia', calificadas: 'Mejor calificadas', terminadas: 'Más terminadas', novedades: 'Novedades en ascenso' }, PL = { semana: 'esta semana', historico: 'histórico' };
      const mx = Math.max(1, ...(fb.dist || []));
      el.innerHTML = `<section class="s2-box"><div class="s2-bh"><h2>Recepción</h2><span class="mono">calificaciones, reseñas y ranking</span></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:18px 28px">
          <div><b style="font-size:34px;font-family:'Shippori Mincho B1',serif;color:#f2c230">${fb.n ? (+fb.avg).toFixed(1) : '—'}</b><span class="mono"> / 5 · ${fmt(fb.n)} votos (${fmt(fb.month)} en 30 días)</span>
            <div style="display:grid;gap:4px;margin-top:8px">${[5, 4, 3, 2, 1].map(v => `<div style="display:grid;grid-template-columns:28px minmax(0,1fr) 36px;gap:8px;align-items:center;font-size:12px"><span class="mono">${v}★</span><span style="height:6px;background:#2f2a20"><i style="display:block;height:100%;width:${Math.round((fb.dist?.[v - 1] || 0) / mx * 100)}%;background:#f2c230"></i></span><span class="mono" style="text-align:right">${fb.dist?.[v - 1] || 0}</span></div>`).join('')}</div></div>
          <div><span class="mono" style="font-size:12px">EN EL RANKING</span>${(fb.ranks || []).length ? `<div style="display:grid;gap:6px;margin-top:8px">${fb.ranks.slice(0, 6).map(r => `<a href="/ranking?lista=${r.list}&periodo=${r.period}" style="display:flex;gap:10px;align-items:baseline;color:inherit;text-decoration:none"><b style="font-family:'Shippori Mincho B1',serif;font-size:20px;color:#f2c230;min-width:44px">#${r.pos}</b><span>${RL[r.list] || r.list} · ${PL[r.period] || r.period}${r.prev && r.prev !== r.pos ? ` <small class="mono" style="color:${r.prev > r.pos ? '#a9d18e' : '#f59e7a'}">${r.prev > r.pos ? '▲' : '▼'}${Math.abs(r.prev - r.pos)}</small>` : ''}</span></a>`).join('')}</div>` : '<p class="mono" style="margin:8px 0 0;font-size:13px">Todavía no entra en el Top 100. Las listas se recalculan cada 6 horas.</p>'}</div>
          <div style="grid-column:1/-1"><span class="mono" style="font-size:12px">RESEÑAS · ${fmt(fb.reviews_n)}</span>${(fb.reviews || []).length ? `<div style="display:grid;gap:10px;margin-top:8px">${fb.reviews.map(r => `<div style="padding:12px;border:1px solid #2f2a20"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><b>${esc(r.username || 'Lector')}</b><span style="color:#f2c230">${r.score ? '★'.repeat(r.score) : ''}</span></div><p style="margin:6px 0 0;font-size:14px;line-height:1.5">${esc(r.body)}</p></div>`).join('')}</div>` : '<p class="mono" style="margin:8px 0 0;font-size:13px">Aún no hay reseñas de esta obra.</p>'}</div>
        </div></section>`; });
    $('#fs').onchange = e => { F.work = e.target.value; stats(); };
    app.querySelectorAll('[data-days]').forEach(b => b.onclick = () => { F.days = +b.dataset.days; stats(); });
    app.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { F.sort = b.dataset.sort; stats(); });
  }

  const PROV = [[/drive\.google|docs\.google/, 'Google Drive'], [/mega\.(nz|io)/, 'MEGA'], [/mediafire/, 'MediaFire'], [/dropbox/, 'Dropbox'], [/terabox/, 'TeraBox'], [/1drv\.ms|onedrive/, 'OneDrive'], [/pixeldrain/, 'Pixeldrain']];
  const provOf = u => (PROV.find(([re]) => re.test(u)) || [, 'Enlace'])[1];
  const FMTS = ['EPUB','PDF','MOBI','AZW3','CBZ','DOCX','ZIP'];
  const STORES = ['Amazon Japón','BookWalker','Kindle','Kobo','Google Play Libros','Apple Books','J-Novel Club','Yen Press','Seven Seas','Ivrea','Panini','Planeta Cómic','Norma Editorial','Kamite','Editorial Kemuri','Otra tienda'];
  const REGIONS = ['Japón','EE. UU.','México','Argentina','España','Latinoamérica','Global'];
  const validHttps = value => { try { const u = new URL(value); return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password; } catch { return false; } };
  async function renderDownloads(seriesId, target){
    if (!target) return;
    target.innerHTML = skel('Cargando enlaces…');
    const [volumeResult, linkResult, buyResult, patreonResult] = await Promise.all([
      sb.from('volumes').select('id,num,title,status').eq('series_id', seriesId).is('deleted_at', null).order('num'),
      sb.from('download_links').select('*').eq('series_id', seriesId).order('sort').order('id'),
      sb.from('purchase_links').select('*').eq('series_id', seriesId).order('id'),
      sb.rpc('series_downloads_v2', { p_series: seriesId })
    ]);
    if (!target.isConnected) return;
    const failure = volumeResult.error || linkResult.error || buyResult.error;
    if (failure) { target.innerHTML = `<p class="mono" role="alert">No se pudieron cargar los enlaces: ${esc(errMsg(failure))}</p>`; return; }
    const vols = volumeResult.data || [], links = linkResult.data || [], buys = buyResult.data || [];
    const patreonDlReady = !patreonResult.error; // Si falta la migración, solo los enlaces públicos están disponibles.
    const ed = can('edit');
    const editLink = l => `<form class="dl-add dl-edit" data-editform="${l.id}" style="display:none">
      <select name="fmt" aria-label="Formato de la descarga">${FMTS.map(f => `<option ${l.fmt === f ? 'selected' : ''}>${f}</option>`).join('')}</select>
      <label class="dl-field">URL de descarga<input name="url" type="url" required value="${esc(l.url)}" aria-label="URL de descarga"></label>
      <label class="dl-field">Nombre del enlace<input name="label" maxlength="60" value="${esc(l.label || '')}" placeholder="Nombre (opcional)" aria-label="Nombre del enlace"></label>
      <button class="btn sm" type="submit">Guardar cambios</button>
      <button class="btn ghost sm" type="button" data-dcancel>Cancelar</button></form>`;
    target.innerHTML = `<div class="lg">
      <div class="cm-f"><span class="mono">Aparecen en la ficha de la obra, debajo de cada volumen. Los enlaces de compra van primero.</span></div>
      ${(vols || []).map(v => { const ls = (links || []).filter(l => l.volume_id === v.id || (!l.volume_id && l.vol === v.num)); return `<section class="tm-box"><div class="tm-bh"><h2>Volumen ${v.num}${v.title && v.title !== String(v.num) && v.title.length > 2 && !/^volumen\s*\d+(?:\.\d+)?$/i.test(v.title.trim()) ? ' · ' + esc(v.title) : ''}</h2><span class="mono">${v.status === 'published' ? 'Publicado' : 'Sin publicar'} · ${ls.length} ${ls.length === 1 ? 'enlace' : 'enlaces'}</span></div>
        ${ls.map(l => `<div class="dl-row"><span class="dl-f">${esc(l.fmt)}</span><span class="tm-n"><b>${esc(l.label || l.provider || provOf(l.url))}</b><small><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.url.replace(/^https:\/\//, '').slice(0, 60))}</a></small></span><span class="mono">${l.patreon_only ? '🔒︎ Solo Patreon del equipo' : 'Para todos'} · ${(l.clicks || 0).toLocaleString('es-MX')} descargas</span>${ed ? `<span class="tm-a"><select data-daccess="${l.id}" aria-label="Permiso de descarga"><option value="public" ${!l.patreon_only ? 'selected' : ''}>Público</option>${patreonDlReady ? `<option value="patreon" ${l.patreon_only ? 'selected' : ''}>Solo Patreon del equipo</option>` : ''}</select><button type="button" class="lnk" data-dedit="${l.id}">Editar</button><button type="button" class="lnk danger" data-ddel="${l.id}">Quitar</button></span>` : '<span></span>'}</div>${ed ? editLink(l) : ''}`).join('')}
        ${(() => { const bs = buys.filter(b => b.volume_id === v.id || (!b.volume_id && b.vol === v.num)); return `<div class="dl-buyh"><b>Compra oficial</b><span class="mono">El Bibliotecario verifica cada enlace antes de que se muestre</span></div>${bs.map(b => `<div class="dl-row"><span class="dl-f buy">${esc(b.fmt || 'Digital')}</span><span class="tm-n"><b>${esc(b.store)}${b.region ? ' · ' + esc(b.region) : ''}</b><small><a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.url.replace(/^https:\/\//, '').slice(0, 60))}</a></small></span><span class="mono" style="color:${b.verified ? '#a9d18e' : '#f2c230'}">${b.verified ? '✓ Verificado · ' + (b.clicks || 0).toLocaleString('es-MX') + ' clics' : '◷ Pendiente de verificar'}</span>${ed ? `<span class="tm-a"><button class="lnk danger" data-bdel="${b.id}">Quitar</button></span>` : '<span></span>'}</div>`).join('')}${ed ? `<form class="dl-add buy-add" data-vol="${v.id}" data-num="${v.num}"><select name="store" aria-label="Tienda">${STORES.map(s => `<option>${s}</option>`).join('')}</select><select name="region" aria-label="Región">${REGIONS.map(s => `<option>${s}</option>`).join('')}</select><select name="fmt" aria-label="Formato"><option>Digital</option><option>Físico</option><option>Audiolibro</option></select><label class="dl-field">URL de compra oficial<input name="url" type="url" required placeholder="https://… (tienda oficial)" aria-label="Enlace de compra"></label><button class="btn ghost">Proponer</button></form>` : ''}`; })()}
        ${ed ? `<form class="dl-add" data-vol="${v.id}" data-num="${v.num}"><select name="fmt" aria-label="Formato">${FMTS.map(f => `<option>${f}</option>`).join('')}</select><label class="dl-field">URL de descarga<input name="url" type="url" required placeholder="https://drive.google.com/…" aria-label="Enlace"></label><label class="dl-field">Nombre del enlace<input name="label" maxlength="60" placeholder="Nombre (opcional)" aria-label="Nombre del enlace"></label><select name="access" aria-label="Quién puede descargar"><option value="public">Público</option>${patreonDlReady ? '<option value="patreon">Solo Patreon del equipo</option>' : ''}</select><button class="btn">Agregar</button></form>` : ''}</section>`; }).join('') || '<p class="tb-empty">Esta obra aún no tiene volúmenes.</p>'}
      ${patreonDlReady ? '' : '<p class="mono" role="status">Las descargas exclusivas del equipo se habilitarán tras aplicar la migración de Patreon en Supabase. Los enlaces públicos siguen funcionando.</p>'}<p class="mono">Los enlaces exclusivos son únicamente para mecenas activos del Patreon del equipo que publica la obra. El Patreon de El Obi del Lector es solo para apoyo voluntario y nunca controla estas descargas. El servidor comprueba el permiso antes de entregar el enlace.</p></div>`;
    target.querySelectorAll('.buy-add').forEach(f => f.onsubmit = e => { e.preventDefault(); e.stopImmediatePropagation(); busy(e.submitter, async () => {
      const u = f.url.value.trim(); if (!validHttps(u)) throw new Error('El enlace debe empezar con https://');
      const { error } = await sb.from('purchase_links').insert({ series_id: seriesId, volume_id: f.dataset.vol, vol: +f.dataset.num, store: f.store.value, region: f.region.value, fmt: f.fmt.value, url: u, verified: false, created_by: getUser().id });
      if (error) throw new Error(errMsg(error)); toast('Enlace propuesto · se mostrará cuando el Bibliotecario lo verifique'); renderDownloads(seriesId, target); }); });
    target.querySelectorAll('[data-bdel]').forEach(b => b.onclick = () => busy(b, async () => { if (!await confirmObi('¿Quitar este enlace de compra?')) return; const { error } = await sb.from('purchase_links').delete().eq('id', b.dataset.bdel); if (error) throw new Error(errMsg(error)); renderDownloads(seriesId, target); }));
    target.querySelectorAll('.dl-add:not(.buy-add):not(.dl-edit)').forEach(f => f.onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => {
      const u = f.url.value.trim(); if (!validHttps(u)) throw new Error('El enlace debe empezar con https://');
      const { error } = await sb.from('download_links').insert({ series_id: seriesId, volume_id: f.dataset.vol, vol: +f.dataset.num, fmt: f.fmt.value, url: u, provider: provOf(u), label: f.label.value.trim() || null, donor_only: false, ...(patreonDlReady ? { patreon_only: f.elements.access.value === 'patreon' } : {}), sort: Date.now() % 1e6 });
      if (error) throw new Error(errMsg(error)); toast('Enlace agregado'); renderDownloads(seriesId, target); }); });
    target.querySelectorAll('[data-daccess]').forEach(sel => sel.onchange = () => busy(null, async () => { const access = sel.value; sel.disabled = true; try { const { error } = await sb.from('download_links').update({ donor_only: false, ...(patreonDlReady ? { patreon_only: access === 'patreon' } : {}) }).eq('id', sel.dataset.daccess); if (error) throw new Error(errMsg(error)); renderDownloads(seriesId, target); } finally { sel.disabled = false; } }));
    target.querySelectorAll('[data-ddel]').forEach(b => b.onclick = () => busy(b, async () => { if (!await confirmObi('¿Quitar este enlace?')) return; const { error } = await sb.from('download_links').delete().eq('id', b.dataset.ddel); if (error) throw new Error(errMsg(error)); toast('Enlace quitado'); renderDownloads(seriesId, target); }));    target.querySelectorAll('[data-dedit]').forEach(b => b.onclick = () => {
      const form = target.querySelector(`[data-editform="${b.dataset.dedit}"]`);
      if (form) form.style.display = form.style.display === 'none' ? '' : 'none';
    });
    target.querySelectorAll('[data-dcancel]').forEach(b => b.onclick = () => { b.closest('.dl-edit').style.display = 'none'; });
    target.querySelectorAll('form.dl-edit').forEach(f => f.onsubmit = e => { e.preventDefault(); busy(e.submitter, async () => {
      const u = f.elements.url.value.trim();
      if (!validHttps(u)) throw new Error('El enlace debe ser una URL https:// válida');
      const { error } = await sb.from('download_links').update({ fmt: f.elements.fmt.value, url: u, provider: provOf(u), label: f.elements.label.value.trim() || null })
        .eq('id', f.dataset.editform).eq('series_id', seriesId);
      if (error) throw new Error(errMsg(error));
      toast('Enlace actualizado'); renderDownloads(seriesId, target);
    }); });
  }

  async function downloads(){
    if (!(await ensure())) return;
    const works = await teamWorks();
    const F = downloads.f || (downloads.f = { work: '' });
    if (!F.work || !works.some(w => w.id === F.work)) F.work = works[0]?.id || '';
    const body = works.length
      ? `<div class="lg"><div class="cm-f">${pick(works, F.work, 'fs', '')}</div><div id="st-dl-panel">${skel('Cargando enlaces…')}</div></div>`
      : '<p class="tb-empty">Aún no hay obras.</p>';
    app.innerHTML = shell('Compra y archivos', body, '/estudio/descargas');
    bindPicker(downloads);
    if (!works.length) return;
    $('#fs').onchange = e => { F.work = e.target.value; downloads(); };
    renderDownloads(F.work, app.querySelector('#st-dl-panel'));
  }

  // ---------- Anuncios: tarjeta destacada en la página pública del equipo ----------
  async function announcements(){
    if (!(await ensure())) return;
    const TAB = '/estudio/anuncios';
    const [TP, { data: tm }] = await Promise.all([import('./teampage.js?v=20'), sb.from('teams').select('design,color').eq('id', T.team.id).maybeSingle()]);
    TP.ensureFonts();
    const pub = TP.normalize(tm?.design, tm?.color).announce, ed = can('profile');
    let A = { ...pub };
    const today = () => new Date().toISOString().slice(0, 10), live = x => (x.title || x.text) && (!x.until || x.until >= today());
    const state = x => !x.title && !x.text ? ['Sin anuncio', '#a89f8a'] : x.until && x.until < today() ? ['Caducado · ya no se muestra', '#f59e7a'] : ['Publicado · visible en la página', '#a9d18e'];
    app.innerHTML = shell('Anuncios en la página', `<p class="pf-note" style="margin:0 0 14px">Lo que tus lectores ven en la página pública del grupo y en las fichas de tus obras. Para avisar en Discord o Telegram usa <a href="/estudio/difusion">Difusión externa</a>.</p><div class="an">
      <section class="an-box"><div class="an-h"><h2>Anuncio del equipo</h2><span class="mono" id="an-st" style="color:${state(pub)[1]}">● ${state(pub)[0]}</span></div>
        <p class="mono">Se muestra como tarjeta destacada en <a href="/equipo/${esc(T.team.slug)}" target="_blank" rel="noopener">tu página pública ↗</a>. El lugar en la página se elige en <a href="/estudio/perfil?s=contenido">Página pública › Contenido</a>.</p>
        ${ed ? '' : '<p class="tb-empty">Tu rol no permite publicar anuncios. Pide el permiso «Perfil».</p>'}
        <div class="an-f">
          <label>Título<input id="an-t" maxlength="80" value="${esc(A.title)}" placeholder="p. ej. ¡Volumen 3 este viernes!" ${ed ? '' : 'disabled'}></label>
          <label><span class="an-lh">Texto<span class="mono" id="an-c">${A.text.length} / 300</span></span><textarea id="an-x" rows="4" maxlength="300" ${ed ? '' : 'disabled'}>${esc(A.text)}</textarea></label>
          <div class="an-2"><label>Texto del botón<input id="an-l" maxlength="30" value="${esc(A.label)}" placeholder="Ver más" ${ed ? '' : 'disabled'}></label><label>Enlace<input id="an-u" maxlength="400" value="${esc(A.url)}" placeholder="https://… o /serie/…" ${ed ? '' : 'disabled'}></label></div>
          <label>Se oculta solo después del<input id="an-d" type="date" value="${esc(A.until)}" ${ed ? '' : 'disabled'}></label>
          <p class="mono" id="an-n"></p>
          ${ed ? '<div class="an-a"><button class="btn" id="an-pub">Publicar anuncio</button><button class="btn ghost" id="an-del">Quitar anuncio</button><span class="mono" id="an-dirty"></span></div>' : ''}
        </div></section>
      <section class="an-box"><div class="an-h"><h2>Vista previa</h2><span class="mono">con el diseño publicado de tu página</span></div><div class="an-pv" id="an-pv"></div></section></div>`, TAB);
    bindPicker(announcements);
    const draw = () => { const d = TP.normalize({ ...(tm?.design || {}), announce: A }, tm?.color); $('#an-pv').innerHTML = live(TP.normalize({ announce: A }).announce) ? `<div class="tp2w"><div class="tp2" data-cover="${d.cover}" data-btn="${d.button}" style="${TP.vars(d)};padding:18px;min-height:0">${TP.render({ t: { id: T.team.id, name: T.team.name, slug: T.team.slug, settings: { show_works: false, show_stats: false, show_members: false, show_featured: false } }, works: [], mem: [], next: null }, { ...d, order: ['announce'], hidden: [] }, { esc, media }).match(/<aside class="tp2-ann[^"]*"[^>]*>[\s\S]*?<\/aside>/)?.[0] || ''}</div></div>` : `<p class="tb-empty">${A.title || A.text ? 'Con esa fecha el anuncio ya no se mostraría.' : 'Escribe un título o un texto para ver el anuncio.'}</p>`; const ok = !A.url || /^(https:\/\/|\/)[^\s"'<>]{0,400}$/.test(A.url); $('#an-n').textContent = ok ? '' : 'El enlace debe empezar con https:// o con / (una página del sitio).'; $('#an-n').style.color = '#f59e7a'; const dirty = JSON.stringify(A) !== JSON.stringify(pub); const dd = $('#an-dirty'); if (dd) dd.textContent = dirty ? 'Cambios sin publicar' : ''; const pb = $('#an-pub'); if (pb) pb.disabled = !dirty || !ok; };
    const read = () => { A = { title: $('#an-t').value.trim(), text: $('#an-x').value.trim(), label: $('#an-l').value.trim(), url: $('#an-u').value.trim(), until: $('#an-d').value }; $('#an-c').textContent = $('#an-x').value.length + ' / 300'; draw(); };
    ['#an-t', '#an-x', '#an-l', '#an-u', '#an-d'].forEach(s => $(s).oninput = read);
    const send = async x => { await rpc('team_announce_set', { p_team: T.team.id, p_announce: x }); Object.assign(pub, x); const st = state(pub), el = $('#an-st'); el.textContent = '● ' + st[0]; el.style.color = st[1]; draw(); };
    $('#an-pub')?.addEventListener('click', e => busy(e.currentTarget, async () => { await send(A); toast('Anuncio publicado'); }));
    $('#an-del')?.addEventListener('click', e => busy(e.currentTarget, async () => { if (!await confirmObi('¿Quitar el anuncio de la página del equipo?')) return; A = { title: '', text: '', label: '', url: '', until: '' }; ['#an-t', '#an-x', '#an-l', '#an-u', '#an-d'].forEach(s => $(s).value = ''); $('#an-c').textContent = '0 / 300'; await send(A); toast('Anuncio quitado'); }));
    draw();
  }

  async function diffusion(){
    if (!(await ensure())) return;
    const selected = T.team;
    app.innerHTML = shell('Difusión externa', `<p class="pf-note" style="margin:0 0 14px">Mensajes automáticos o manuales en Discord y Telegram. Para lo que se muestra dentro de El Obi usa <a href="/estudio/anuncios">Anuncios en la página</a>.</p><div id="df-root">${skel('Cargando Difusión…')}</div>`, '/estudio/difusion');
    bindPicker(diffusion);
    const { renderStudioDiffusion } = await import('./studio-diffusion.js?v=6');
    const root = app.querySelector('#df-root');
    if (!root || T.team?.id !== selected.id) return;
    await renderStudioDiffusion({sb,root,team:selected,permissions:T.perms,esc,toast});
  }

  return { diffusion, home, works, newWork, work, editor, importer, library: () => library(), team, board, log, profile, prefs, announcements, community, stats, downloads, glossary, isMember: async () => { const u = getUser(); if (!u) return false; const { count } = await sb.from('team_members').select('*', { count: 'exact', head: true }).eq('user_id', u.id); return count > 0; } };
}
