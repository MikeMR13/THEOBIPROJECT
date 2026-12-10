// Galería de la obra + láminas a color (opción 10).
// La Galería (pestaña «Ficha», #media-sec) muestra lo que el equipo sube a mano. Aquí se completa sola con las
// imágenes de las secciones «Ilustraciones» de cada volumen (RPC volume_images, que respeta los permisos de lectura),
// sin repetir archivos, con filtro por volumen y un acceso «Ver N láminas» en cada volumen.
// Se carga bajo demanda: solo cuando la galería o la lista de volúmenes se acercan a la pantalla.

export const isPlatesSection = c => c?.section_type === 'Ilustraciones' || /^ilustraci/i.test(String(c?.title || '').trim());

// Ruta dentro del bucket obi-media (sirve para comparar una URL pública con una ruta guardada).
export function storageTail(u) {
  const s = String(u || '').split(/[?#]/)[0];
  const i = s.indexOf('/obi-media/');
  return (i >= 0 ? s.slice(i + '/obi-media/'.length) : s).replace(/^\/+/, '');
}
export function volFromPath(p) {
  const m = /\/vol-(\d+(?:\.\d+)?)\//i.exec(String(p || ''));
  return m ? Number(m[1]) : null;
}

// Volúmenes que tienen sección «Ilustraciones» y qué capítulos son, en el orden de los volúmenes.
export function platesPlan(chapters = [], vols = []) {
  const order = new Map(vols.map((v, i) => [v.id, i]));
  const byVol = new Map();
  for (const c of chapters) {
    if (!c?.volume_id || !isPlatesSection(c)) continue;
    if (!byVol.has(c.volume_id)) byVol.set(c.volume_id, { volumeId: c.volume_id, vol: Number(c.vol), nums: new Set() });
    byVol.get(c.volume_id).nums.add(Number(c.num));
  }
  return [...byVol.values()].sort((a, b) => (order.get(a.volumeId) ?? 1e9) - (order.get(b.volumeId) ?? 1e9) || a.vol - b.vol);
}

// Lo subido a mano va primero; las láminas se agregan sin repetir archivos ya presentes.
export function mergeGallery(curated = [], plates = []) {
  const seen = new Set();
  const out = [];
  for (const c of curated) {
    const key = storageTail(c.url);
    if (!c.url || seen.has(key)) continue;
    seen.add(key); out.push({ ...c, vol: c.vol ?? volFromPath(key), auto: false });
  }
  for (const p of plates) {
    const key = storageTail(p.url);
    if (!p.url || seen.has(key)) continue;
    seen.add(key); out.push({ ...p, auto: true });
  }
  return out;
}

export async function loadPlates({ sb, plan, limit = 120, parallel = 4 }) {
  const out = [];
  for (let i = 0; i < plan.length && out.length < limit; i += parallel) {
    const batch = plan.slice(i, i + parallel);
    const rows = await Promise.all(batch.map(v => sb.rpc('volume_images', { p_volume: v.volumeId }).then(r => r.error ? [] : (r.data || []), () => [])));
    batch.forEach((v, k) => rows[k].filter(im => v.nums.has(Number(im.chapter_num)) && im.url)
      .forEach(im => out.push({ url: im.url, caption: im.caption || im.alt || '', vol: v.vol, volumeId: v.volumeId })));
  }
  return out.slice(0, limit);
}

const CSS = `
.ui-gallery .ui-galf{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.ui-gallery .ui-galf button{min-height:40px;padding:0 14px;border:1px solid var(--line);background:transparent;color:#e7dcc2;font:600 13px 'IBM Plex Sans',sans-serif;cursor:pointer}
.ui-gallery .ui-galf button[aria-pressed="true"]{background:var(--wk-accent,var(--gold));border-color:var(--wk-accent,var(--gold));color:#0d0c0a}
.ui-gallery .ui-galf button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.ui-gallery .gl-item{position:relative}
.ui-gallery .gl-item[hidden]{display:none}
.ui-gallery .gl-vol{position:absolute;left:0;bottom:0;padding:3px 7px;background:rgba(13,12,10,.82);color:#f3ecd9;font:600 10px 'IBM Plex Mono',monospace}
.ui-gallery .ui-galnote{margin:8px 0 0;font-size:12px;color:#a89f8a}
.ui-v-plates{justify-self:start;min-height:40px;padding:0 12px;border:1px solid #71582e;background:transparent;color:#e7d3a5;font:600 13px 'IBM Plex Sans',sans-serif;cursor:pointer}
.ui-v-plates:hover,.ui-v-plates:focus-visible{border-color:var(--gold);color:#f3ecd9}
`;
function css() {
  if (document.getElementById('ui-gallery-plates-css')) return;
  const st = document.createElement('style'); st.id = 'ui-gallery-plates-css'; st.textContent = CSS; document.head.append(st);
}

// Visor: mismo diseño que la Galería actual (.ui-lightbox), recorre solo la lista indicada.
export function openGalleryViewer({ items, list, start = 0, esc }) {
  if (!list?.length) return;
  let k = Math.max(0, list.indexOf(start));
  const back = document.activeElement;
  let d = document.getElementById('gl-lb');
  if (!d) {
    d = document.createElement('div'); d.id = 'gl-lb'; d.className = 'ui-lightbox';
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Galería de imágenes');
    document.body.appendChild(d);
  }
  const paint = () => {
    const g = items[list[k]];
    d.innerHTML = `<img src="${esc(g.url)}" alt="${esc(g.caption || '')}"><div class="ui-lightbox-bar"><button type="button" data-lb="-1" aria-label="Anterior">‹</button><span class="ui-lightbox-caption">${g.vol != null ? 'Vol. ' + esc(g.vol) + (g.caption ? ' · ' : '') : ''}${esc(g.caption || '')} <span class="mono">${k + 1} / ${list.length}</span></span><button type="button" data-lb="1" aria-label="Siguiente">›</button><button type="button" data-lb="x" aria-label="Cerrar">×</button></div>`;
    d.querySelector('[data-lb="x"]').focus();
  };
  const step = n => { k = (k + n + list.length) % list.length; paint(); };
  const close = () => { d.remove(); removeEventListener('keydown', key, true); if (back?.isConnected) back.focus(); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); };
  d.onclick = e => { const v = e.target.closest('[data-lb]')?.dataset.lb; if (v === 'x' || e.target === d) close(); else if (v) step(+v); };
  addEventListener('keydown', key, true);
  paint();
}

export function renderGallery({ box, items, esc }) {
  const vols = [...new Set(items.map(i => i.vol).filter(v => v != null && !Number.isNaN(v)))].sort((a, b) => a - b);
  const auto = items.filter(i => i.auto).length;
  const old = box.querySelector('.ui-gallery');
  const sec = document.createElement('section'); sec.className = 'ui-gallery'; sec.dataset.plates = String(auto);
  sec.innerHTML = `<div class="ui-h2"><h2>Galería</h2><span class="mono">${items.length}</span></div>
    ${vols.length > 1 ? `<div class="ui-galf" role="group" aria-label="Filtrar la galería por volumen"><button type="button" data-gv="" aria-pressed="true">Todo</button>${vols.map(v => `<button type="button" data-gv="${esc(v)}" aria-pressed="false">Vol. ${esc(v)}</button>`).join('')}</div>` : ''}
    <div class="gl-wrap"><button type="button" class="gl-nav" data-gs="-1" aria-label="Anteriores">‹</button><div id="gl-track">${items.map((g, i) => `<button type="button" class="gl-item" data-gi="${i}" data-vol="${g.vol ?? ''}" aria-label="Ver imagen ${i + 1}${g.vol != null ? ', volumen ' + esc(g.vol) : ''}${g.caption ? ': ' + esc(g.caption) : ''}" style="background-image:url('${esc(g.url)}')">${g.vol != null ? `<span class="gl-vol" aria-hidden="true">Vol. ${esc(g.vol)}</span>` : ''}</button>`).join('')}</div><button type="button" class="gl-nav" data-gs="1" aria-label="Siguientes">›</button></div>
    ${auto ? `<p class="ui-galnote">${auto} ${auto === 1 ? 'lámina tomada' : 'láminas tomadas'} de las secciones «Ilustraciones» de cada volumen.</p>` : ''}`;
  if (old) old.remove();
  box.prepend(sec); // la galería va antes de Videos y Anime
  const tr = sec.querySelector('#gl-track');
  let visible = items.map((_, i) => i);
  const syncNav = () => sec.querySelectorAll('[data-gs]').forEach(x => { x.disabled = +x.dataset.gs > 0 ? tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 4 : tr.scrollLeft <= 4; });
  sec.querySelectorAll('[data-gs]').forEach(x => x.onclick = () => tr.scrollBy({ left: +x.dataset.gs * tr.clientWidth * .9 }));
  tr.addEventListener('scroll', syncNav, { passive: true }); syncNav();
  tr.onclick = e => { const b = e.target.closest('[data-gi]'); if (b) openGalleryViewer({ items, list: visible, start: +b.dataset.gi, esc }); };
  sec.querySelector('.ui-galf')?.addEventListener('click', e => {
    const b = e.target.closest('button[data-gv]'); if (!b) return;
    sec.querySelectorAll('.ui-galf button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    visible = [];
    tr.querySelectorAll('.gl-item').forEach((it, i) => { const on = !b.dataset.gv || it.dataset.vol === b.dataset.gv; it.hidden = !on; if (on) visible.push(i); });
    tr.scrollLeft = 0; syncNav();
  });
  return sec;
}

// En «Volúmenes», un acceso por volumen que abre el visor en sus láminas.
export function bindVolumePlates({ root, items, esc }) {
  root.querySelectorAll('.ui-vol-book[data-vol-id]').forEach(card => {
    if (card.querySelector('.ui-v-plates')) return;
    // Láminas del volumen: las automáticas de ese volumen y las que el equipo subió en su carpeta vol-N.
    const list = items.map((it, i) => (it.auto ? it.volumeId === card.dataset.volId : it.vol != null && String(it.vol) === card.dataset.volNum) ? i : -1).filter(i => i >= 0);
    if (!list.length) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ui-v-plates';
    b.textContent = `▦ Ver ${list.length} ${list.length === 1 ? 'lámina' : 'láminas'}`;
    b.onclick = () => openGalleryViewer({ items, list, start: list[0], esc });
    (card.querySelector('.ui-v-heading') || card).append(b);
  });
}

// Punto de entrada desde la ficha. curated: [{ url, caption }] de series.media.gallery.
export function enhanceSeriesGallery({ sb, root, box, chapters, vols, curated = [], esc }) {
  const plan = platesPlan(chapters, vols);
  if (!plan.length || !box) return;
  css();
  let started = false;
  const start = async () => {
    if (started) return; started = true; io?.disconnect();
    const plates = await loadPlates({ sb, plan });
    if (!plates.length || !box.isConnected) return;
    const items = mergeGallery(curated, plates);
    renderGallery({ box, items, esc });
    bindVolumePlates({ root, items, esc });
  };
  const targets = [box, root.querySelector('#serie-vols')].filter(Boolean);
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) start(); }, { rootMargin: '600px 0px' }) : null;
  if (io) targets.forEach(t => io.observe(t)); else start();
  // Al abrir la pestaña «Volúmenes» (antes oculta) se carga de inmediato.
  root.querySelector('#serie-tab-vols')?.addEventListener('click', start, { once: true });
}
