// Estudio · imagen de la ficha de una obra (portada, estado, volúmenes, sinopsis y grupo traductor) para compartir.
// Se dibuja en un canvas del navegador con las piezas de la tarjeta de cita: sin servidor, sin guardar nada y sin costo.
import { PAL, SIZES, palette, wrapLines, drawCover, fillBg, clean, paras, loadBitmap } from './reader-extras.js?v=1';
import { confirmObi } from './obi-dialog.js';
import { readPages } from './paging.js?v=1';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SERIF = '"Shippori Mincho B1", Literata, serif', SANS = '"IBM Plex Sans", system-ui, sans-serif';
export const CARD_STATUS = { active: 'En traducción', paused: 'En pausa', completed: 'Completada', abandoned: 'Abandonada', withdrawn: 'Retirada' };
const SYN_MIN = 26, SYN_MAX = 38;   // px sobre 1080: por debajo de 26 no se lee en el teléfono

// Volúmenes que el lector ya puede abrir: publicados y con capítulo publicado, enlace externo o archivos.
export function availableVolumes(volumes, chapters, downloads = []) {
  const has = (v, list) => list.some(c => c.volume_id ? c.volume_id === v.id : c.vol != null && +c.vol === +v.num);
  return (volumes || []).filter(v => !v.deleted_at && v.status === 'published' &&
    (!!v.external_url || has(v, (chapters || []).filter(c => c.status === 'published')) || has(v, downloads || [])))
    .sort((a, b) => a.num - b.num);
}
export const volumesLabel = n => n === 1 ? '1 volumen disponible' : n + ' volúmenes disponibles';

// Datos que sí se dibujan, según lo que el traductor dejó marcado. «+18» no se puede ocultar.
export function cardModel(o, st) {
  const person = clean(st.person).slice(0, 60);
  return {
    title: clean(o.title), adult: !!o.adult,
    status: st.showStatus ? CARD_STATUS[o.status] || CARD_STATUS.active : '',
    genres: st.showGenres ? (o.genres || []).slice(0, 4).map(clean).filter(Boolean).join(' · ') : '',
    author: st.showAuthor && clean(o.author) ? 'Autor: ' + clean(o.author) : '',
    volumes: st.showVolumes && o.volumes > 0 ? volumesLabel(o.volumes) : '',
    synopsis: st.showSynopsis ? paras(st.text) : '',
    credit: [o.team, person].filter(Boolean).join(' · ')
  };
}

// Ajusta un texto a un ancho y alto: baja la letra hasta el mínimo y, si aún no cabe, recorta con «…».
export function fitText(x, text, w, h, { max, min, lh, font }) {
  for (let size = max; ; size -= 1) {
    size = Math.max(min, size); x.font = font(size);
    const lines = text.split('\n').flatMap(p => wrapLines(x, p, w)), step = size * lh;
    if (lines.length * step <= h) return { size, lines, step, cut: false };
    if (size > min) continue;
    const out = lines.slice(0, Math.max(0, Math.floor(h / step)));
    if (out.length) {
      let last = out[out.length - 1].replace(/[\s,;:.…]*$/, '');
      while (last && x.measureText(last + '…').width > w) last = last.slice(0, -1).trimEnd();
      out[out.length - 1] = last + '…';
    }
    return { size, lines: out, step, cut: true };
  }
}

export async function workCard(o, st, image) {
  const M = cardModel(o, st), S = palette(o, st), [W, H] = SIZES[st.fmt] || SIZES.post;
  const wide = W > H, story = H / W > 1.5, P = wide ? 80 : 72;
  try { await Promise.all([`800 60px ${SERIF}`, `400 30px ${SANS}`, `600 30px ${SANS}`, `700 30px ${SANS}`].map(f => document.fonts?.load?.(f))); } catch {}
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  fillBg(x, S, 0, 0, W, H); x.fillStyle = S.ac; x.fillRect(0, 0, W, 14); x.textBaseline = 'alphabetic';

  // portada 2:3 completa; sin imagen queda un lomo con el título
  const cover = (X, Y, w) => {
    const h = Math.round(w * 1.5);
    x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 32; x.shadowOffsetY = 14; x.fillStyle = '#1c1a14'; x.fillRect(X, Y, w, h); x.restore();
    if (image) drawCover(x, image, X, Y, w, h, .5);
    else {
      x.fillStyle = S.ac; x.fillRect(X, Y + h - 24, w, 24); x.fillStyle = '#ece2c9';
      const f = fitText(x, M.title, w - 48, h - 120, { max: 48, min: 24, lh: 1.25, font: s => `800 ${s}px ${SERIF}` });
      x.textAlign = 'left'; f.lines.forEach((l, i) => x.fillText(l, X + 24, Y + 40 + f.size + i * f.step, w - 48));
    }
    return h;
  };
  // etiquetas de estado y +18; devuelve el alto usado
  const pills = (X, Y, center) => {
    x.font = `600 28px ${SANS}`;
    const L = [M.status && { t: M.status }, M.adult && { t: '+18', solid: true }].filter(Boolean).map(p => ({ ...p, w: x.measureText(p.t).width + 36 }));
    if (!L.length) return 0;
    let px = center ? X - (L.reduce((a, p) => a + p.w, 0) + 14 * (L.length - 1)) / 2 : X;
    x.textAlign = 'left';
    for (const p of L) {
      if (p.solid) { x.fillStyle = '#b3261e'; x.fillRect(px, Y, p.w, 50); x.fillStyle = '#ffffff'; }
      else { x.strokeStyle = S.ac; x.lineWidth = 3; x.strokeRect(px + 1.5, Y + 1.5, p.w - 3, 47); x.fillStyle = S.fg; }
      x.fillText(p.t, px + 18, Y + 35); px += p.w + 14;
    }
    return 50;
  };
  // etiquetas, título, géneros, autor y volúmenes dentro de w × h
  const info = (X, Y, w, h, center) => {
    const cx = center ? X + w / 2 : X;
    let y = Y; const ph = pills(cx, y, center); y += ph ? ph + 20 : 0;
    const rows = [[M.genres, 400, 28, S.mute, 2], [M.author, 400, 28, S.mute, 1], [M.volumes, 700, 34, S.ac, 1]].filter(r => r[0]).map(([t, wt, size, color, max]) => {
      const f = fitText(x, t, w, max * size * 1.35 + 1, { max: size, min: size - 4, lh: 1.35, font: s => `${wt} ${s}px ${SANS}` });
      return { ...f, wt, color };
    });
    const below = rows.reduce((a, r) => a + r.lines.length * r.step + 10, 14);
    const T = fitText(x, M.title, w, Math.max(48, Y + h - y - below), { max: center ? 64 : 60, min: 30, lh: 1.22, font: s => `800 ${s}px ${SERIF}` });
    x.textAlign = center ? 'center' : 'left';
    x.font = `800 ${T.size}px ${SERIF}`; x.fillStyle = S.fg; T.lines.forEach(l => { x.fillText(l, cx, y + T.size, w); y += T.step; }); y += 14;
    for (const r of rows) { x.font = `${r.wt} ${r.size}px ${SANS}`; x.fillStyle = r.color; r.lines.forEach(l => { x.fillText(l, cx, y + r.size, w); y += r.step; }); y += 10; }
    return y;
  };
  const line = (X, y, w) => { x.save(); x.globalAlpha = .35; x.fillStyle = S.mute; x.fillRect(X, y, w, 2); x.restore(); };
  // pie: grupo traductor y sitio (siempre)
  const foot = (X, w) => {
    x.textAlign = 'left'; let y = H - P * .75;
    x.font = `700 30px ${SANS}`; x.fillStyle = S.fg; x.fillText('帯  ' + (o.site || 'elobidellector.com'), X, y, w); y -= 44;
    if (M.credit) { const f = fitText(x, 'Traducción: ' + M.credit, w, 40, { max: 28, min: 22, lh: 1.3, font: s => `400 ${s}px ${SANS}` }); x.font = `400 ${f.size}px ${SANS}`; x.fillStyle = S.mute; x.fillText(f.lines[0] || '', X, y, w); y -= 44; }
    line(X, y - 4, w); return y - 4;
  };
  let cut = false;
  const synopsis = (X, y, w, bottom) => {
    if (!M.synopsis) return;
    line(X, y, w); y += 30;
    const f = fitText(x, M.synopsis, w, bottom - 26 - y, { max: SYN_MAX, min: SYN_MIN, lh: 1.5, font: s => `400 ${s}px ${SANS}` });
    cut = f.cut; x.textAlign = 'left'; x.font = `400 ${f.size}px ${SANS}`; x.fillStyle = S.fg;
    f.lines.forEach((l, i) => x.fillText(l, X, y + f.size + i * f.step, w));
  };
  if (wide) {
    const w = 440, X = P + w + 64, tw = W - X - P; cover(P, (H - w * 1.5) / 2 + 7, w);
    const bottom = foot(X, tw), y = info(X, P, tw, M.synopsis ? 400 : bottom - P - 20); synopsis(X, y + 14, tw, bottom);
  } else if (story || (H > W && !M.synopsis)) {
    const w = story ? 480 : 420, top = story ? 120 : 70, h = cover((W - w) / 2, top, w), tw = W - 2 * P, bottom = foot(P, tw);
    const y = info(P, top + h + 44, tw, M.synopsis ? 420 : bottom - top - h - 64, true); synopsis(P, y + 18, tw, bottom);
  } else {
    const w = W < H ? 380 : M.synopsis ? 300 : 440, h = cover(P, P + 14, w), X = P + w + 48, tw = W - 2 * P, bottom = foot(P, tw);
    const y = info(X, P + 14, W - X - P, h); synopsis(P, Math.max(y, P + 14 + h) + 44, tw, bottom);
  }
  const png = await new Promise((r, j) => { try { c.toBlob(r, 'image/png'); } catch (e) { j(e); } });
  if (png) png.cut = cut;
  return png;
}

// ---------- datos ----------
export async function loadWorkCard(sb, seriesId, team, media) {
  const need = r => { if (r.error) throw new Error('No se pudieron leer los datos de la obra: ' + r.error.message); return r.data; };
  const [s, vols, chs, dls, cols] = await Promise.all([
    sb.from('series').select('id,slug,title,author,synopsis,genres,adult,cover_path,translation_status,published').eq('id', seriesId).single().then(need),
    sb.from('volumes').select('id,num,status,cover_path,external_url,deleted_at').eq('series_id', seriesId).is('deleted_at', null).order('num').then(need),
    readPages((a, b) => sb.from('chapters').select('id,vol,volume_id,status').eq('series_id', seriesId).eq('status', 'published').is('deleted_at', null).order('id').range(a, b)).then(need),
    sb.from('download_links').select('volume_id,vol').eq('series_id', seriesId).then(need),
    sb.from('collaborations').select('status,invited:teams!collaborations_invited_team_fkey(name)').eq('series_id', seriesId).eq('status', 'active').then(need)
  ]);
  const open = availableVolumes(vols, chs, dls);
  return {
    slug: s.slug, title: s.title, author: s.author, synopsis: s.synopsis || '', genres: s.genres || [], adult: !!s.adult, published: !!s.published,
    status: s.translation_status, volumes: open.length, teamColor: team?.color || null,
    team: [team?.name, ...(cols || []).map(c => c.invited?.name)].filter(Boolean).join(' y '),
    // solo portadas de volúmenes disponibles: no adelanta las de borradores ni programados
    covers: [s.cover_path && { src: media(s.cover_path), label: 'Obra' }, ...open.filter(v => v.cover_path && v.cover_path !== s.cover_path).map(v => ({ src: media(v.cover_path), label: 'Vol. ' + v.num }))].filter(Boolean)
  };
}

// ---------- panel ----------
const KEY = 'obi-work-card', KEEP = ['style', 'fmt', 'showStatus', 'showGenres', 'showAuthor', 'showVolumes', 'showSynopsis', 'person'];
const DEF = { style: 'noche', fmt: 'post', showStatus: true, showGenres: true, showAuthor: false, showVolumes: true, showSynopsis: true, person: '' };
const CSS = `.wc-dlg{box-sizing:border-box;width:min(860px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:18px 20px 20px;overflow:auto;overscroll-behavior:contain;--bg:#1b1710;--fg:#efe9dc;--ln:#5b4d34;--mt:#b9ad95;--ac:#f2c230;background:var(--bg);color:var(--fg);border:1px solid var(--ln);border-top:4px solid var(--ac);font-family:'IBM Plex Sans',sans-serif}
.wc-dlg::backdrop{background:rgba(0,0,0,.78)}.wc-in{display:grid;gap:14px}.wc-top{display:flex;justify-content:space-between;align-items:start;gap:12px}.wc-top h2{margin:2px 0 0;font:700 22px/1.3 'Shippori Mincho B1',serif}
.wc-dlg .qc-row>.mono{font-size:13px}.wc-dlg .btn{min-height:44px;font-family:inherit}.wc-dlg .qc-chk{justify-content:flex-start;font-weight:400}.wc-dlg .qc-chk input{width:20px;height:20px;min-height:0;margin:0;flex:none;accent-color:var(--ac)}.wc-dlg .wc-n{margin:0;font-size:13px;line-height:1.5;color:var(--mt)}.wc-dlg .wc-warn{padding:10px 12px;border:1px solid #d9a441;color:#f5dca6;font-size:14px;line-height:1.5;margin:0}
.wc-dlg .qc-pick button{height:auto;min-height:44px;width:72px;color:var(--fg);font:600 12px/1.3 'IBM Plex Sans',sans-serif;padding-bottom:4px}.wc-dlg .qc-pick img{height:102px}
.wc-dlg :is(button,input,textarea):focus-visible{outline:2px solid var(--ac);outline-offset:2px}
@media(max-width:640px){.wc-dlg .qc-prev{top:-18px}.wc-dlg .qc-prev img{max-width:150px}.wc-dlg .qc-acts .btn{flex:1 1 130px}}`;

export async function openWorkCard({ sb, seriesId, team, media, toast, site, origin }) {
  const from = location.pathname, o = { ...await loadWorkCard(sb, seriesId, team, media), site };
  if (location.pathname !== from) return;   // cambió de página mientras cargaba
  let pref = {}; try { pref = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const st = { ...DEF, ...Object.fromEntries(Object.entries(pref).filter(([k]) => KEEP.includes(k))), text: paras(o.synopsis), pick: 0 };
  if (!PAL[st.style] || st.style === 'temporada' || (st.style === 'equipo' && !o.teamColor)) st.style = 'noche';
  if (!SIZES[st.fmt]) st.fmt = 'post';
  if (!document.getElementById('wc-css')) { const s = document.createElement('style'); s.id = 'wc-css'; s.textContent = CSS; document.head.append(s); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(KEEP.map(k => [k, st[k]])))); } catch {} };
  const chk = (k, l) => `<label class="qc-chk"><input type="checkbox" data-c="${k}" ${st[k] ? 'checked' : ''}> ${l}</label>`;
  const swatch = ([v, [l]]) => { const S = palette(o, { style: v }), bg = Array.isArray(S.bg) ? `linear-gradient(135deg,${S.bg[0]},${S.bg[1]})` : S.bg; return `<button type="button" data-k="style" data-v="${v}"><i style="background:${bg};color:${S.fg};border-color:${esc(S.ac)}">Aa</i>${l}</button>`; };
  const back = document.activeElement, d = document.createElement('dialog');
  d.className = 'wc-dlg'; d.setAttribute('aria-labelledby', 'wc-t');
  d.innerHTML = `<div class="wc-in"><div class="wc-top"><div><span class="mono">Imagen de la ficha</span><h2 id="wc-t">${esc(o.title)}</h2></div><button type="button" class="gl-x" data-a="close" aria-label="Cerrar">×</button></div>
    ${o.published ? '' : '<p class="wc-warn">Esta obra todavía es privada. Si compartes la imagen, se conocerá antes de publicarla.</p>'}
    <div class="qc-body"><div class="qc-prev"><img alt="Vista previa de la imagen de la ficha"><span class="qc-busy" hidden>Preparando…</span></div>
    <div class="qc-ctl">
      <div class="qc-row"><span class="mono">Formato</span><div class="qc-seg" role="group" aria-label="Formato">${Object.entries(SIZES).map(([v, s]) => `<button type="button" class="btn ghost" data-k="fmt" data-v="${v}">${s[2]}</button>`).join('')}</div></div>
      ${o.covers.length > 1 ? `<div class="qc-row"><span class="mono">Portada</span><div class="qc-pick" role="group" aria-label="Portada">${o.covers.map((c, i) => `<button type="button" data-k="pick" data-v="${i}"><img src="${esc(c.src)}" alt="" loading="lazy" decoding="async">${esc(c.label)}</button>`).join('')}</div></div>` : o.covers.length ? '' : '<p class="wc-n">La obra no tiene portada: se usa su título.</p>'}
      <div class="qc-row"><span class="mono">Colores</span><div class="qc-sw" role="group" aria-label="Colores">${Object.entries(PAL).filter(([v]) => v !== 'temporada' && (v !== 'equipo' || o.teamColor)).map(swatch).join('')}</div></div>
      <div class="qc-row"><span class="mono">Mostrar</span>${chk('showStatus', 'Estado de la traducción')}${chk('showVolumes', o.volumes ? volumesLabel(o.volumes) : 'Volúmenes (aún no hay disponibles)')}${chk('showGenres', 'Géneros')}${o.author ? chk('showAuthor', 'Autor') : ''}${chk('showSynopsis', 'Sinopsis')}</div>
      <div class="qc-pane"><label class="qc-row"><span class="mono">Sinopsis en la imagen</span><textarea data-t="text" rows="6" maxlength="1500" aria-describedby="wc-syn">${esc(st.text)}</textarea></label><p class="wc-n" id="wc-syn" aria-live="polite"></p>
      <label class="qc-row"><span class="mono">Traductor (opcional, junto al grupo)</span><input type="text" data-t="person" maxlength="60" value="${esc(st.person)}"></label></div>
    </div></div>
    <p class="wc-n" id="wc-err" aria-live="polite"></p>
    <div class="qc-acts"><button type="button" class="btn" data-a="share">Compartir imagen</button><button type="button" class="btn ghost" data-a="save">Descargar</button><button type="button" class="btn ghost" data-a="copy">Copiar imagen</button><button type="button" class="lnk" data-a="reset">Restablecer</button></div></div>`;
  document.body.append(d);
  const $ = q => d.querySelector(q), img = $('.qc-prev img'), busy = $('.qc-busy');
  let blob = null, url = null, seq = 0, timer = 0, agreed = o.published; const bad = new Set();
  const marks = () => {
    d.querySelectorAll('[data-k]').forEach(b => { const on = String(st[b.dataset.k]) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('.qc-prev').dataset.fmt = st.fmt;
  };
  const draw = async () => {
    const my = ++seq, src = o.covers[st.pick]?.src; busy.hidden = false; blob = null;
    let image = null, next = null;
    if (src && !bad.has(src)) { try { image = await loadBitmap(src); } catch { bad.add(src); } }
    if (my !== seq) return;
    try { next = await workCard(o, { ...st }, image); } catch {}
    if (my !== seq) return;
    blob = next; busy.hidden = true;
    $('#wc-err').textContent = !blob ? 'No se pudo preparar la imagen. Cambia el formato o vuelve a intentarlo.' : src && bad.has(src) ? 'No se pudo cargar la portada: la imagen usa el título en su lugar.' : '';
    $('#wc-syn').textContent = !st.showSynopsis ? 'La sinopsis está oculta en la imagen.' : blob?.cut ? 'No cabe completa y termina en «…». Acórtala aquí: la ficha de la obra no cambia.' : 'Puedes acortarla aquí: la ficha de la obra no cambia.';
    if (!blob) return;
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); img.src = url;
  };
  const later = () => { ++seq; blob = null; busy.hidden = false; clearTimeout(timer); timer = setTimeout(draw, 250); };
  const down = file => { const l = document.createElement('a'); l.href = url; l.download = file.name; document.body.append(l); l.click(); l.remove(); };
  const act = async a => {
    if (a === 'close') return shut();
    if (a === 'reset') {
      Object.assign(st, DEF, { text: paras(o.synopsis), pick: 0 }); try { localStorage.removeItem(KEY); } catch {}
      d.querySelectorAll('[data-c]').forEach(i => { i.checked = st[i.dataset.c]; }); d.querySelectorAll('[data-t]').forEach(i => { i.value = st[i.dataset.t]; });
      marks(); return draw();
    }
    if (!blob) return toast('La imagen se está preparando; inténtalo en un momento');
    if (!agreed) {
      if (!await confirmObi('Esta obra aún es privada. ¿Quieres sacar la imagen de todas formas?', { title: 'Obra privada' })) return;
      agreed = true; if (!blob || !d.open) return;
    }
    const file = new File([blob], `ficha-${o.slug || 'obra'}.png`, { type: 'image/png' });
    if (a === 'copy') { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('Imagen copiada: pégala donde quieras'); } catch { toast('Tu navegador no copia imágenes; usa Descargar'); } return; }
    if (a === 'share') {
      try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: o.title + (o.published ? `\n${origin}/serie/${encodeURIComponent(o.slug)}` : '') }); return; } }
      catch (e) { if (e?.name === 'AbortError') return; }
      toast('Tu navegador no comparte imágenes: se descargó para que la subas');
    }
    down(file);
  };
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a) return void act(b.dataset.a);
    if (b.dataset.k) { st[b.dataset.k] = b.dataset.k === 'pick' ? +b.dataset.v : b.dataset.v; save(); marks(); draw(); }
  });
  d.addEventListener('input', e => { const k = e.target.dataset.t; if (!k) return; st[k] = e.target.value; if (k === 'person') save(); later(); });
  d.addEventListener('change', e => { const k = e.target.dataset.c; if (k) { st[k] = e.target.checked; save(); draw(); } });
  // «×», Escape y «Atrás» limpian igual; cambiar de página no deja el panel encima
  function shut() {
    ++seq; clearTimeout(timer); removeEventListener('popstate', shut);
    if (url) URL.revokeObjectURL(url); url = null;
    if (d.open) d.close(); d.remove();
    if (back?.isConnected) back.focus?.({ preventScroll: true });
  }
  addEventListener('popstate', shut); d.addEventListener('close', shut, { once: true });
  marks(); d.showModal(); draw();
}
