// Estudio · imagen de la ficha de una obra (portada, estado, volúmenes, sinopsis y grupo traductor) para compartir.
// Se dibuja en un canvas del navegador con las piezas de la tarjeta de cita: sin servidor, sin guardar nada y sin costo.
import { PAL, SIZES, palette, wrapLines, drawCover, fillBg, clean, paras, loadBitmap } from './reader-extras.js?v=1';
import { workPalette, fromHex } from './cover-color.js?v=1';
import { confirmObi } from './obi-dialog.js';
import { readPages } from './paging.js?v=1';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SERIF = '"Shippori Mincho B1", Literata, serif', SANS = '"IBM Plex Sans", system-ui, sans-serif';
export const CARD_STATUS = { active: 'En traducción', paused: 'En pausa', completed: 'Completada', abandoned: 'Abandonada', withdrawn: 'Retirada' };
export const CARD_DESIGNS = { clasico: 'Clásico', centrado: 'Centrado', obi: 'Obi', completa: 'Portada completa', dividido: 'Dividido', coleccion: 'Colección' };
export const CARD_FONTS = { mincho: ['Mincho', 800, SERIF], literata: ['Literata', 500, 'Literata, Georgia, serif'], sans: ['Sans', 700, SANS], mano: ['Manuscrita', 600, '"Klee One", "Shippori Mincho B1", cursive'] };
// las de la tarjeta de cita (sin «Temporada») y la del color de la obra
export function cardPalette(o, st) {
  if (st.style !== 'obra') return palette(o, st);
  const p = workPalette(o.workColor);
  return { bg: [p.deep, p.deeper], fg: '#f3ead6', mute: p.soft, ac: p.accent, veil: fromHex(p.deeper) };
}
const MAX_VOLS = 8, SYN_MIN = 26, SYN_MAX = 38;   // px sobre 1080: por debajo de 26 no se lee en el teléfono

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
      while (last && x.measureText(last + '…').width > w) last = (last.includes(' ') ? last.slice(0, last.lastIndexOf(' ')) : last.slice(0, -1)).replace(/[\s,;:.…]*$/, '');
      out[out.length - 1] = last + '…';
    }
    return { size, lines: out, step, cut: true };
  }
}

// Mejor cuadrícula para n portadas 2:3 en w × h: la que las deja más grandes. label = alto del rótulo.
export function coverGrid(n, w, h, gap, label) {
  let best = { cols: 1, rows: n, tile: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), tile = Math.floor(Math.min((w - gap * (cols - 1)) / cols, ((h - gap * (rows - 1)) / rows - label) / 1.5));
    if (tile > best.tile) best = { cols, rows, tile };
  }
  return best;
}

// images: { main: portada elegida | null, volumes: [{ image, num }] } (volumes solo para «Colección»)
export async function workCard(o, st, { main: image = null, volumes = [] } = {}) {
  const M = cardModel(o, st), S = cardPalette(o, st), [W, H] = SIZES[st.fmt] || SIZES.post;
  const wide = W > H, story = H / W > 1.5, sq = W === H, P = wide ? 80 : 72, syn = !!M.synopsis;
  const [, TW, TF] = CARD_FONTS[st.font] || CARD_FONTS.mincho;
  const design = st.design === 'coleccion' && volumes.length < 2 ? 'clasico' : CARD_DESIGNS[st.design] ? st.design : 'clasico';
  try { await Promise.all([`${TW} 60px ${TF}`, `400 30px ${SANS}`, `600 30px ${SANS}`, `700 30px ${SANS}`].map(f => document.fonts?.load?.(f, 'Aá帯'))); } catch {}
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  fillBg(x, S, 0, 0, W, H); x.textBaseline = 'alphabetic';
  const veil = a => `rgba(${S.veil.join(',')},${a})`, topBar = () => { x.fillStyle = S.ac; x.fillRect(0, 0, W, 14); };

  // imagen que llena un área (recortada); sin portada, un fondo liso con el acento
  const fill = (X, Y, w, h, focus = .3) => {
    if (image) return drawCover(x, image, X, Y, w, h, focus);
    x.fillStyle = '#1c1a14'; x.fillRect(X, Y, w, h); x.fillStyle = S.ac; x.fillRect(X, Y, w, 14);
  };
  // portada 2:3 completa con sombra; sin imagen queda un lomo con el título
  const cover = (X, Y, w, img = image) => {
    const h = Math.round(w * 1.5);
    x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 32; x.shadowOffsetY = 14; x.fillStyle = '#1c1a14'; x.fillRect(X, Y, w, h); x.restore();
    if (img) drawCover(x, img, X, Y, w, h, .5);
    else {
      x.fillStyle = S.ac; x.fillRect(X, Y + h - 24, w, 24); x.fillStyle = '#ece2c9';
      const f = fitText(x, M.title, w - 48, h - 120, { max: 48, min: 24, lh: 1.25, font: s => `${TW} ${s}px ${TF}` });
      x.textAlign = 'left'; f.lines.forEach((l, i) => x.fillText(l, X + 24, Y + 40 + f.size + i * f.step, w - 48));
    }
  };
  // etiquetas de estado y +18
  const pillsOn = !!(M.status || M.adult);
  const pills = (X, Y, center) => {
    x.font = `600 28px ${SANS}`;
    const L = [M.status && { t: M.status }, M.adult && { t: '+18', solid: true }].filter(Boolean).map(p => ({ ...p, w: x.measureText(p.t).width + 36 }));
    let px = center ? X - (L.reduce((a, p) => a + p.w, 0) + 14 * (L.length - 1)) / 2 : X;
    x.textAlign = 'left';
    for (const p of L) {
      if (p.solid) { x.fillStyle = '#b3261e'; x.fillRect(px, Y, p.w, 50); x.fillStyle = '#ffffff'; }
      else { x.strokeStyle = S.ac; x.lineWidth = 3; x.strokeRect(px + 1.5, Y + 1.5, p.w - 3, 47); x.fillStyle = S.fg; }
      x.fillText(p.t, px + 18, Y + 35); px += p.w + 14;
    }
  };
  // Los bloques primero se miden (h) y luego se dibujan, para poder centrarlos o apoyarlos abajo.
  // info: etiquetas, título, géneros, autor y volúmenes dentro de w × h
  const info = (w, h, center = false, max = 60) => {
    const ph = pillsOn ? 70 : 0;
    const rows = [[M.genres, 400, 28, S.mute, 2], [M.author, 400, 28, S.mute, 1], [M.volumes, 700, 34, S.ac, 1]].filter(r => r[0]).map(([t, wt, size, color, n]) =>
      ({ ...fitText(x, t, w, n * size * 1.35 + 1, { max: size, min: size - 4, lh: 1.35, font: s => `${wt} ${s}px ${SANS}` }), wt, color }));
    const below = rows.reduce((a, r) => a + r.lines.length * r.step + 10, 14);
    const T = fitText(x, M.title, w, Math.max(44, h - ph - below), { max, min: 30, lh: 1.22, font: s => `${TW} ${s}px ${TF}` });
    return { h: ph + T.lines.length * T.step + below, draw(X, y) {
      const cx = center ? X + w / 2 : X; if (pillsOn) pills(cx, y, center); y += ph;
      x.textAlign = center ? 'center' : 'left';
      x.font = `${TW} ${T.size}px ${TF}`; x.fillStyle = S.fg; T.lines.forEach(l => { x.fillText(l, cx, y + T.size, w); y += T.step; }); y += 14;
      for (const r of rows) { x.font = `${r.wt} ${r.size}px ${SANS}`; x.fillStyle = r.color; r.lines.forEach(l => { x.fillText(l, cx, y + r.size, w); y += r.step; }); y += 10; }
    } };
  };
  const line = (X, y, w) => { x.save(); x.globalAlpha = .35; x.fillStyle = S.mute; x.fillRect(X, y, w, 2); x.restore(); };
  // pie: grupo traductor y sitio (siempre). Devuelve dónde empieza.
  const foot = (X, w) => {
    x.textAlign = 'left'; let y = H - P * .75;
    x.font = `700 30px ${SANS}`; x.fillStyle = S.fg; x.fillText('帯  ' + (o.site || 'elobidellector.com'), X, y, w); y -= 44;
    if (M.credit) { const f = fitText(x, 'Traducción: ' + M.credit, w, 40, { max: 28, min: 22, lh: 1.3, font: s => `400 ${s}px ${SANS}` }); x.font = `400 ${f.size}px ${SANS}`; x.fillStyle = S.mute; x.fillText(f.lines[0] || '', X, y, w); y -= 44; }
    line(X, y - 4, w); return y - 4;
  };
  const footH = P * .75 + 48 + (M.credit ? 44 : 0);
  let cut = false;
  const synopsis = (w, h, rule = true) => {
    if (!syn) return { h: 0, draw() {} };
    const top = rule ? 30 : 0, f = fitText(x, M.synopsis, w, h - top, { max: SYN_MAX, min: SYN_MIN, lh: 1.5, font: s => `400 ${s}px ${SANS}` });
    cut = f.cut;
    return { h: top + f.lines.length * f.step, draw(X, y) {
      if (rule) line(X, y, w); y += top;
      x.textAlign = 'left'; x.font = `400 ${f.size}px ${SANS}`; x.fillStyle = S.fg; f.lines.forEach((l, i) => x.fillText(l, X, y + f.size + i * f.step, w));
    } };
  };
  // info y sinopsis en columna, centradas en vertical entre top y bottom (o apoyadas abajo)
  const column = (X, w, top, bottom, { infoMax, center = false, max, end = false } = {}) => {
    const I = info(w, syn ? infoMax : bottom - top, center, max), gap = syn ? 22 : 0, D = synopsis(w, bottom - top - I.h - gap);
    const free = Math.max(0, bottom - top - I.h - gap - D.h), y = top + (end ? free : free / 2);
    I.draw(X, y); D.draw(X, y + I.h + gap); return y;
  };
  const top = P + 14, tw = W - 2 * P, bottom = H - footH - 26;

  if (design === 'clasico') {
    topBar();
    if (wide) { const w = 440, X = P + w + 64, cw = W - X - P; cover(P, (H - w * 1.5) / 2 + 7, w); foot(X, cw); column(X, cw, top, bottom, { infoMax: 400 }); }
    else {
      const w = syn ? (sq ? 300 : story ? 440 : 380) : (sq ? 420 : 470), h = w * 1.5, X = P + w + 48, iw = W - X - P;
      const I = info(iw, h), row = Math.max(h, I.h), D = synopsis(tw, bottom - top - row - 44), y = top + Math.max(0, bottom - top - row - (syn ? 44 + D.h : 0)) / 2;
      cover(P, y, w); I.draw(X, syn ? y : y + (row - I.h) / 2); D.draw(P, y + row + 44); foot(P, tw);
    }
  } else if (design === 'centrado') {
    topBar();
    if (wide) {
      const w = 420, X = (W - w) / 2, side = X - P - 56;
      cover(syn ? X : P + 60, (H - w * 1.5) / 2 + 7, w);
      if (syn) { const I = info(side, H - top - P, false, 52); I.draw(P, (H - I.h) / 2 - 30); const D = synopsis(side, H - top - P, false); D.draw(X + w + 56, (H - D.h) / 2); foot(P, side); }
      else { const L = P + 60 + w + 60, cw = W - L - P; foot(L, cw); column(L, cw, top, bottom, { center: true, max: 76 }); }
    } else {
      const w = syn ? (sq ? 230 : story ? 480 : 300) : (sq ? 330 : story ? 640 : 460), h = w * 1.5, I = info(tw, syn ? (sq ? 230 : 340) : bottom - top - h - 40, true, syn && sq ? 44 : 64);
      const D = synopsis(tw, bottom - top - h - 40 - I.h - 18), y = top + Math.max(0, bottom - top - h - 40 - I.h - (syn ? 18 + D.h : 0)) / 2;
      cover((W - w) / 2, y, w); I.draw(P, y + h + 40); D.draw(P, y + h + 58 + I.h); foot(P, tw);
    }
  } else if (design === 'obi') {
    // la faja del libro: banda sobre la portada
    if (wide) {
      const by = 170, w = 440; fill(0, 0, W, by + 20, .2); x.fillStyle = veil(.35); x.fillRect(0, 0, W, by + 20);
      fillBg(x, S, 0, by, W, H - by); x.fillStyle = S.ac; x.fillRect(0, by, W, 14);
      const X = P + w + 64, cw = W - X - P; cover(P, (H - w * 1.5) / 2, w); foot(X, cw); column(X, cw, by + 40, bottom, { infoMax: 290, max: 50 });
    } else {
      const lim = H * (syn ? (sq ? .72 : .64) : .5) - footH - 86, I = info(tw, syn ? lim * .56 : lim, false, sq ? 52 : 62), D = synopsis(tw, lim - I.h - 22);
      const band = I.h + (syn ? 22 + D.h : 0) + footH + 86, by = H - band;
      fill(0, 0, W, by + 20, .2); fillBg(x, S, 0, by, W, band); x.fillStyle = S.ac; x.fillRect(0, by, W, 14); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, by + 14, W, 4);
      I.draw(P, by + 56); D.draw(P, by + 78 + I.h); foot(P, tw);
    }
  } else if (design === 'completa') {
    const cw = wide ? 860 : tw, y0 = H * (wide ? .1 : syn ? (sq ? .2 : .32) : .45);
    fill(0, 0, W, H, wide ? .25 : .3);
    // el velo se mide según dónde empieza el texto, para que siempre se lea
    const I = info(cw, syn ? (bottom - y0) * .5 : bottom - y0, false, wide ? 64 : 68), D = synopsis(cw, bottom - y0 - I.h - 22), y = bottom - I.h - (syn ? 22 + D.h : 0);
    const g = wide ? x.createLinearGradient(0, 0, W, 0) : x.createLinearGradient(0, Math.max(0, y - 300), 0, y - 10);
    if (wide) { g.addColorStop(0, veil(.94)); g.addColorStop(.58, veil(.88)); g.addColorStop(1, veil(.1)); } else { g.addColorStop(0, veil(0)); g.addColorStop(1, veil(.88)); }
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    I.draw(P, y); D.draw(P, y + I.h + 22); foot(P, cw); x.fillStyle = S.ac; x.fillRect(0, H - 14, W, 14);
  } else if (design === 'dividido') {
    const iw = wide ? 600 : Math.round(W * .43), X = iw + (wide ? 72 : 52), cw = W - X - (wide ? P : 52);
    fill(0, 0, iw, H, .5); x.fillStyle = S.ac; x.fillRect(iw, 0, 12, H); foot(X, cw);
    column(X, cw, P, bottom, { infoMax: (bottom - P) * (story ? .4 : .5), max: wide ? 64 : 54 });
  } else {
    // colección: las portadas de los volúmenes disponibles
    topBar();
    const n = volumes.length, L = volumes, lab = 42, gap = 24;
    if (wide) {
      const cw = syn ? 700 : 560, X = P + cw + 60, gw = W - X - P, G = coverGrid(n, gw, H - 2 * P - 14, gap, lab);
      foot(P, cw);
      column(P, cw, top, bottom, { infoMax: 330 }); grid(G, X, top, gw, H - 2 * P - 14);
    } else {
      const I = info(tw, syn ? (sq ? 210 : 300) : (sq ? 260 : 380), true, sq ? 48 : 60), room = bottom - top - I.h - 36, gh = syn ? room * (sq ? .5 : .55) : room;
      const G = coverGrid(n, tw, gh, gap, lab), used = G.rows * (G.tile * 1.5 + lab) + gap * (G.rows - 1), D = synopsis(tw, room - used - 24);
      const y = top + Math.max(0, room - used - (syn ? 24 + D.h : 0)) / 2;
      foot(P, tw); I.draw(P, y); grid(G, P, y + I.h + 36, tw, used); D.draw(P, y + I.h + 60 + used);
    }
    function grid({ cols, rows, tile }, X, Y, w, h) {
      const th = tile * 1.5 + lab; Y += (h - rows * th - gap * (rows - 1)) / 2;
      L.forEach((v, i) => {
        const r = Math.floor(i / cols), k = r === rows - 1 ? n - cols * (rows - 1) : cols, rx = X + (w - k * tile - gap * (k - 1)) / 2, vx = rx + (i % cols) * (tile + gap), vy = Y + r * (th + gap);
        cover(vx, vy, tile, v.image); x.textAlign = 'center'; x.fillStyle = S.mute; x.font = `600 ${tile < 130 ? 22 : 26}px ${SANS}`; x.fillText('Vol. ' + v.num, vx + tile / 2, vy + tile * 1.5 + 33, tile);
      });
    }
  }
  const png = await new Promise((r, j) => { try { c.toBlob(r, 'image/png'); } catch (e) { j(e); } });
  if (png) png.cut = cut;
  return png;
}

// ---------- datos ----------
export async function loadWorkCard(sb, seriesId, team, media) {
  const need = r => { if (r.error) throw new Error('No se pudieron leer los datos de la obra: ' + r.error.message); return r.data; };
  const [s, vols, chs, dls, cols] = await Promise.all([
    sb.from('series').select('id,slug,title,author,synopsis,genres,adult,cover_path,translation_status,published,theme').eq('id', seriesId).single().then(need),
    sb.from('volumes').select('id,num,status,cover_path,external_url,deleted_at').eq('series_id', seriesId).is('deleted_at', null).order('num').then(need),
    readPages((a, b) => sb.from('chapters').select('id,vol,volume_id,status').eq('series_id', seriesId).eq('status', 'published').is('deleted_at', null).order('id').range(a, b)).then(need),
    sb.from('download_links').select('volume_id,vol').eq('series_id', seriesId).then(need),
    sb.from('collaborations').select('status,invited:teams!collaborations_invited_team_fkey(name)').eq('series_id', seriesId).eq('status', 'active').then(need)
  ]);
  const open = availableVolumes(vols, chs, dls);
  return {
    slug: s.slug, title: s.title, author: s.author, synopsis: s.synopsis || '', genres: s.genres || [], adult: !!s.adult, published: !!s.published,
    status: s.translation_status, volumes: open.length, teamColor: team?.color || null, workColor: fromHex(s.theme?.color) ? s.theme.color : null,
    team: [team?.name, ...(cols || []).map(c => c.invited?.name)].filter(Boolean).join(' y '),
    // solo portadas de volúmenes disponibles: no adelanta las de borradores ni programados
    covers: [s.cover_path && { src: media(s.cover_path), label: 'Obra' }, ...open.filter(v => v.cover_path && v.cover_path !== s.cover_path).map(v => ({ src: media(v.cover_path), label: 'Vol. ' + v.num }))].filter(Boolean),
    // «Colección»: los más recientes si hay muchos, en orden de lectura
    volumeCovers: open.filter(v => v.cover_path).slice(-MAX_VOLS).map(v => ({ src: media(v.cover_path), num: v.num }))
  };
}

// ---------- panel ----------
const KEY = 'obi-work-card', KEEP = ['design', 'font', 'style', 'fmt', 'showStatus', 'showGenres', 'showAuthor', 'showVolumes', 'showSynopsis', 'person'];
const DEF = { design: 'clasico', font: 'mincho', style: 'noche', fmt: 'post', showStatus: true, showGenres: true, showAuthor: false, showVolumes: true, showSynopsis: true, person: '' };
// miniaturas de cada diseño: portada en acento y texto en líneas
const ICON = Object.fromEntries(Object.entries({
  clasico: '<path class="p" d="M5 6h15v22H5z"/><path d="M24 9h11M24 14h11M24 19h7M5 34h30M5 39h30M5 44h20"/>',
  centrado: '<path class="p" d="M13 5h14v21H13z"/><path d="M10 32h20M14 37h12M8 43h24"/>',
  obi: '<path class="p" d="M0 0h40v26H0z"/><path d="M5 33h22M5 38h30M5 43h24"/>',
  completa: '<path class="p" d="M0 0h40v50H0z"/><path class="k" d="M5 33h22M5 38h30M5 43h24"/>',
  dividido: '<path class="p" d="M0 0h18v50H0z"/><path d="M22 10h14M22 15h10M22 24h14M22 29h14M22 34h14M22 39h9"/>',
  coleccion: '<path d="M8 7h24M13 12h14"/><path class="p" d="M4 18h9v14H4zM15.5 18h9v14h-9zM27 18h9v14h-9z"/><path d="M5 39h30M5 44h20"/>'
}).map(([k, v]) => [k, `<svg viewBox="0 0 40 50" width="40" height="50" aria-hidden="true">${v}</svg>`]));
const CSS = `.wc-dlg{box-sizing:border-box;width:min(860px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:18px 20px 20px;overflow:auto;overscroll-behavior:contain;--bg:#1b1710;--fg:#efe9dc;--ln:#5b4d34;--mt:#b9ad95;--ac:#f2c230;background:var(--bg);color:var(--fg);border:1px solid var(--ln);border-top:4px solid var(--ac);font-family:'IBM Plex Sans',sans-serif}
.wc-dlg::backdrop{background:rgba(0,0,0,.78)}.wc-in{display:grid;gap:14px}.wc-top{display:flex;justify-content:space-between;align-items:start;gap:12px}.wc-top h2{margin:2px 0 0;font:700 22px/1.3 'Shippori Mincho B1',serif}
.wc-dlg .qc-row>.mono{font-size:13px}.wc-dlg .btn{min-height:44px;font-family:inherit}.wc-dlg .qc-chk{justify-content:flex-start;font-weight:400}.wc-dlg .qc-chk input{width:20px;height:20px;min-height:0;margin:0;flex:none;accent-color:var(--ac)}.wc-dlg .wc-n{margin:0;font-size:13px;line-height:1.5;color:var(--mt)}.wc-dlg .wc-warn{padding:10px 12px;border:1px solid #d9a441;color:#f5dca6;font-size:14px;line-height:1.5;margin:0}
.wc-ds{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}.wc-ds button{display:grid;justify-items:center;align-content:start;gap:6px;padding:8px 4px;background:none;border:1px solid var(--ln);color:var(--fg);font:600 12px/1.3 'IBM Plex Sans',sans-serif;cursor:pointer}.wc-ds button.on{border-color:var(--ac);box-shadow:inset 0 -3px 0 var(--ac)}
.wc-ds svg{background:#0d0c0a;outline:1px solid var(--ln)}.wc-ds path{fill:none;stroke:#ece2c9;stroke-width:2}.wc-ds .p{fill:#8f7240;stroke:none}.wc-ds .k{stroke:#fff}.wc-dlg [hidden]{display:none!important}
.wc-dlg .qc-acts{z-index:3}.wc-dlg .qc-prev{z-index:3}
.wc-dlg .qc-pick button{height:auto;min-height:44px;width:72px;color:var(--fg);font:600 12px/1.3 'IBM Plex Sans',sans-serif;padding-bottom:4px}.wc-dlg .qc-pick img{height:102px}
.wc-dlg :is(button,input,textarea):focus-visible{outline:2px solid var(--ac);outline-offset:2px}
@media(max-width:640px){.wc-dlg .qc-prev{top:-18px}.wc-dlg .qc-prev img{max-width:150px}.wc-dlg .qc-acts .btn{flex:1 1 130px}}`;

export async function openWorkCard({ sb, seriesId, team, media, toast, site, origin }) {
  const from = location.pathname, o = { ...await loadWorkCard(sb, seriesId, team, media), site };
  if (location.pathname !== from) return;   // cambió de página mientras cargaba
  let pref = {}; try { pref = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const st = { ...DEF, ...Object.fromEntries(Object.entries(pref).filter(([k]) => KEEP.includes(k))), text: paras(o.synopsis), pick: 0 };
  if (!PAL[st.style] || st.style === 'temporada' || (st.style === 'equipo' && !o.teamColor)) if (st.style !== 'obra' || !o.workColor) st.style = 'noche';
  if (!SIZES[st.fmt]) st.fmt = 'post';
  if (!CARD_FONTS[st.font]) st.font = 'mincho';
  const designs = Object.entries(CARD_DESIGNS).filter(([k]) => k !== 'coleccion' || o.volumeCovers.length > 1);
  if (!designs.some(([k]) => k === st.design)) st.design = 'clasico';
  if (!document.getElementById('wc-css')) { const s = document.createElement('style'); s.id = 'wc-css'; s.textContent = CSS; document.head.append(s); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(KEEP.map(k => [k, st[k]])))); } catch {} };
  const chk = (k, l) => `<label class="qc-chk"><input type="checkbox" data-c="${k}" ${st[k] ? 'checked' : ''}> ${l}</label>`;
  const swatch = ([v, [l]]) => { const S = cardPalette(o, { style: v }), bg = Array.isArray(S.bg) ? `linear-gradient(135deg,${S.bg[0]},${S.bg[1]})` : S.bg; return `<button type="button" data-k="style" data-v="${v}"><i style="background:${bg};color:${S.fg};border-color:${esc(S.ac)}">Aa</i>${l}</button>`; };
  const back = document.activeElement, d = document.createElement('dialog');
  d.className = 'wc-dlg'; d.setAttribute('aria-labelledby', 'wc-t');
  d.innerHTML = `<div class="wc-in"><div class="wc-top"><div><span class="mono">Imagen de la ficha</span><h2 id="wc-t">${esc(o.title)}</h2></div><button type="button" class="gl-x" data-a="close" aria-label="Cerrar">×</button></div>
    ${o.published ? '' : '<p class="wc-warn">Esta obra todavía es privada. Si compartes la imagen, se conocerá antes de publicarla.</p>'}
    <div class="qc-body"><div class="qc-prev"><img alt="Vista previa de la imagen de la ficha"><span class="qc-busy" hidden>Preparando…</span></div>
    <div class="qc-ctl">
      <div class="qc-row"><span class="mono">Sinopsis</span><div class="qc-seg" role="group" aria-label="Sinopsis"><button type="button" class="btn ghost" data-syn="1">Con sinopsis</button><button type="button" class="btn ghost" data-syn="0">Sin sinopsis</button></div></div>
      <div class="qc-row"><span class="mono">Diseño</span><div class="wc-ds" role="group" aria-label="Diseño">${designs.map(([v, l]) => `<button type="button" data-k="design" data-v="${v}">${ICON[v]}${l}</button>`).join('')}</div></div>
      <div class="qc-row"><span class="mono">Formato</span><div class="qc-seg" role="group" aria-label="Formato">${Object.entries(SIZES).map(([v, s]) => `<button type="button" class="btn ghost" data-k="fmt" data-v="${v}">${s[2]}</button>`).join('')}</div></div>
      ${o.covers.length > 1 ? `<div class="qc-row" id="wc-cov"><span class="mono">Portada</span><div class="qc-pick" role="group" aria-label="Portada">${o.covers.map((c, i) => `<button type="button" data-k="pick" data-v="${i}"><img src="${esc(c.src)}" alt="" loading="lazy" decoding="async">${esc(c.label)}</button>`).join('')}</div></div>` : o.covers.length ? '' : '<p class="wc-n">La obra no tiene portada: se usa su título.</p>'}
      <div class="qc-row"><span class="mono">Colores</span><div class="qc-sw" role="group" aria-label="Colores">${Object.entries(PAL).filter(([v]) => v !== 'temporada' && (v !== 'equipo' || o.teamColor)).concat(o.workColor ? [['obra', ['Obra']]] : []).map(swatch).join('')}</div></div>
      <div class="qc-row"><span class="mono">Letra del título</span><div class="qc-seg" role="group" aria-label="Letra del título">${Object.entries(CARD_FONTS).map(([v, f]) => `<button type="button" class="btn ghost" data-k="font" data-v="${v}" style="font-family:${esc(f[2])}">${f[0]}</button>`).join('')}</div></div>
      <div class="qc-row"><span class="mono">Mostrar</span>${chk('showStatus', 'Estado de la traducción')}${chk('showVolumes', o.volumes ? volumesLabel(o.volumes) : 'Volúmenes (aún no hay disponibles)')}${chk('showGenres', 'Géneros')}${o.author ? chk('showAuthor', 'Autor') : ''}</div>
      <div class="qc-pane"><label class="qc-row" id="wc-synbox"><span class="mono">Texto de la sinopsis</span><textarea data-t="text" rows="6" maxlength="1500" aria-describedby="wc-syn">${esc(st.text)}</textarea></label><p class="wc-n" id="wc-syn" aria-live="polite"></p>
      <label class="qc-row"><span class="mono">Traductor (opcional, junto al grupo)</span><input type="text" data-t="person" maxlength="60" value="${esc(st.person)}"></label></div>
    </div></div>
    <p class="wc-n" id="wc-err" aria-live="polite"></p>
    <div class="qc-acts"><button type="button" class="btn" data-a="share">Compartir imagen</button><button type="button" class="btn ghost" data-a="save">Descargar</button><button type="button" class="btn ghost" data-a="copy">Copiar imagen</button><button type="button" class="lnk" data-a="reset">Restablecer</button></div></div>`;
  document.body.append(d);
  const $ = q => d.querySelector(q), img = $('.qc-prev img'), busy = $('.qc-busy');
  let blob = null, url = null, seq = 0, timer = 0, agreed = o.published; const bad = new Set();
  const marks = () => {
    d.querySelectorAll('[data-k]').forEach(b => { const on = String(st[b.dataset.k]) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    d.querySelectorAll('[data-syn]').forEach(b => { const on = st.showSynopsis === (b.dataset.syn === '1'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('#wc-synbox').hidden = $('#wc-syn').hidden = !st.showSynopsis;
    if ($('#wc-cov')) $('#wc-cov').hidden = st.design === 'coleccion';
    $('.qc-prev').dataset.fmt = st.fmt;
  };
  const draw = async () => {
    const my = ++seq, src = o.covers[st.pick]?.src; busy.hidden = false; blob = null;
    const load = async u => { if (!u || bad.has(u)) return null; try { return await loadBitmap(u); } catch { bad.add(u); return null; } };
    const group = st.design === 'coleccion', wanted = group ? o.volumeCovers : [{ src }];
    const got = await Promise.all(wanted.map(v => load(v.src))); let next = null;
    if (my !== seq) return;
    try { next = await workCard(o, { ...st }, group ? { volumes: wanted.map((v, i) => ({ num: v.num, image: got[i] })) } : { main: got[0] }); } catch (e) { console.warn('Imagen de la ficha', e); }
    if (my !== seq) return;
    blob = next; busy.hidden = true;
    $('#wc-err').textContent = !blob ? 'No se pudo preparar la imagen. Cambia el formato o vuelve a intentarlo.' : wanted.some(v => bad.has(v.src)) ? 'No se pudo cargar alguna portada: la imagen usa un fondo liso en su lugar.' : '';
    $('#wc-syn').textContent = blob?.cut ? 'No cabe completa y termina en «…». Acórtala aquí: la ficha de la obra no cambia.' : 'Puedes acortarla aquí: la ficha de la obra no cambia.';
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
    if (b.dataset.syn) { st.showSynopsis = b.dataset.syn === '1'; save(); marks(); return void draw(); }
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
