// Estudio · usabilidad (dic 2026): piezas de presentación compartidas.
// No cambia acciones ni permisos: solo cómo se agrupan y se muestran.

// Esqueleto de carga con la forma del contenido; el texto queda para lectores de pantalla.
export const skel = (label, kind = 'list') => `<div class="s2-sk s2-sk-${kind}" role="status" aria-live="polite"><span class="s2-sk-l">${label}</span>${kind === 'kpi' ? '<div class="s2-sk-r"><i></i><i></i><i></i><i></i><i></i></div>' : kind === 'cols' ? '<div class="s2-sk-r"><i></i><i></i><i></i><i></i></div>' : ''}<i style="width:72%"></i><i style="width:94%"></i><i style="width:58%"></i></div>`;

// Índice de «Datos de la obra»: atajos a cada caja con título (solo navegación).
export function datosIndex(app) {
  const dat = app.querySelector('.wk-dat'); if (!dat || dat.querySelector(':scope > .wk-idx')) return;
  const boxes = [...dat.querySelectorAll('.wk-box')].filter(b => b.querySelector(':scope > h2'));
  if (boxes.length < 4) return;
  const nav = document.createElement('nav'); nav.className = 'wk-idx'; nav.setAttribute('aria-label', 'Secciones de la ficha');
  boxes.forEach((b, i) => {
    if (!b.id) b.id = 'wk-sec-' + i;
    const a = document.createElement('a'); a.href = '#' + b.id; a.textContent = b.querySelector(':scope > h2').textContent;
    a.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); b.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
    nav.append(a);
  });
  dat.prepend(nav);
}

// Resumen · «Para hoy»: primero lo que pide acción, con los datos que ya calcula el Resumen.
export function studioTodayHTML({ reps, reportsOk, drafts, uid, up, scheduleOk, until, esc }) {
  const mine = uid ? drafts.filter(c => c.assigned_to === uid).length : 0;
  const items = [
    reportsOk && reps.length ? ['/estudio/comunidad', `${reps.length} ${reps.length === 1 ? 'errata abierta' : 'erratas abiertas'}`, '#f59e7a'] : null,
    mine ? ['/estudio/flujo', `${mine} ${mine === 1 ? 'borrador asignado' : 'borradores asignados'} a ti`, '#8cc3f2']
      : drafts.length ? ['/estudio/flujo', `${drafts.length} ${drafts.length === 1 ? 'borrador pendiente' : 'borradores pendientes'}`, '#8cc3f2'] : null,
    scheduleOk && up[0] ? ['/estudio/obras', `${up[0].what} · ${until(up[0].at)}`, '#f2c230'] : null
  ].filter(Boolean);
  return `<section class="s2-today" aria-labelledby="s2-today-h"><h2 id="s2-today-h">Para hoy</h2>${items.length
    ? items.map(([h, l, c]) => `<a href="${h}" style="--c:${c}">${esc(l)} <span aria-hidden="true">→</span></a>`).join('')
    : '<span class="s2-today-ok">Todo al día: sin erratas ni borradores pendientes.</span>'}</section>`;
}

// Ficha · barra del volumen en tres zonas. Mismos botones y condiciones de permiso que antes.
export function volumeBarHTML({ v, s, nd, can, esc, toLocal, tzHint }) {
  const canSchedule = can('schedule') && v.status !== 'published';
  const canUnschedule = (can('publish') || can('schedule')) && v.status === 'scheduled';
  const canPublish = can('publish') && v.status !== 'published';
  const info = 'Lo muestra en el calendario y abre la ficha pública, sin liberar capítulos.';
  const content = can('create') || can('edit') ? `<div class="wk-vz wk-vz-c" role="group" aria-label="Contenido del volumen ${v.num}"><small>CONTENIDO</small>${can('create') ? `<button class="btn ghost sm gold" data-addch="${v.id}" data-n="${v.num}">＋ Capítulo en este volumen</button>` : ''}${can('edit') ? `<button class="btn ghost sm" data-vedit="${v.id}">Editar volumen</button>` : ''}</div>` : '';
  const publication = canSchedule || canUnschedule || canPublish
    ? `<div class="wk-vz wk-vz-p" role="group" aria-label="Publicación del volumen ${v.num}"><small>PUBLICACIÓN</small>${canSchedule ? `<span class="wk-sch"><input type="datetime-local" data-at="${v.id}" value="${v.status === 'scheduled' && v.published_at ? esc(toLocal(v.published_at)) : ''}" aria-label="Fecha de publicación del volumen ${v.num}">${tzHint()}<label class="tb-inl"><input type="checkbox" data-ann="${v.id}" ${v.announce_prelaunch ? 'checked' : ''}> Anunciar próximo estreno <span class="wk-info" title="${info}" aria-label="${info}" role="img">i</span></label></span>` : ''}<span class="wk-vz-btns">${canSchedule ? `<button class="btn sm" data-sch="${v.id}">◷ Programar</button>` : ''}${canPublish ? `<button class="btn sm green" data-pub="${v.id}">⇪ Publicar ahora</button>` : ''}${canUnschedule ? `<button class="btn ghost sm" data-unsch="${v.id}">Cancelar programación</button>` : ''}</span></div>`
    : `<div class="wk-vz wk-vz-p"><small>PUBLICACIÓN</small><span class="wk-vz-st">${v.status === 'published' ? '● Volumen publicado' : v.status === 'hidden' ? '● Volumen oculto' : 'Tu rol no publica volúmenes.'}</span></div>`;
  const more = `<details class="wk-vz wk-vz-m"><summary aria-label="Más acciones del volumen ${v.num}">⋯ Más</summary><div class="wk-vz-menu"><a class="mono" href="?tab=descargas" data-tab="descargas" style="color:${nd ? '#a9d18e' : '#cfc6b0'}">${nd ? nd + (nd === 1 ? ' descarga' : ' descargas') : 'Sin descargas'}</a>${can('diffusion_publish') && v.status === 'published' ? `<a href="/estudio/difusion?k=v&s=${s.id}&id=${v.id}">Anunciar</a>` : ''}${can('publish') && v.status === 'published' ? `<button class="btn ghost sm" data-hide="${v.id}">Ocultar</button>` : ''}${can('publish') && v.status === 'hidden' ? `<button class="btn ghost sm" data-show="${v.id}">Mostrar</button>` : ''}${can('delete') ? `<button class="lnk danger" data-delvol="${v.id}">Borrar volumen</button>` : ''}</div></details>`;
  return `<div class="wk-vbar"><span class="wk-syn">${v.synopsis ? esc(v.synopsis) : 'Sin sinopsis del volumen.'}</span>${content}${publication}${more}</div>`;
}

// El menú «⋯ Más» del volumen se cierra al hacer clic fuera o con Esc.
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('click', e => document.querySelectorAll('.wk-vz-m[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const d = document.querySelector('.wk-vz-m[open]'); if (d) { d.open = false; d.querySelector('summary')?.focus(); } });
}
