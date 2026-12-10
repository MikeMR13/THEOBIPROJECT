// Mi biblioteca · vista de lomos (opción 9). Las obras se muestran como libros en un estante:
// título en vertical, grosor según capítulos, color de la obra (series.theme.color o, si aún no se calculó,
// tomado de la portada en este navegador) y una franja dorada con el avance.
// Al tocar un lomo se abre un menú con «Continuar», «Ver la obra» y «Ver como tarjeta» para no perder acciones.
import { colorFromImage, fromHex, rgbToHsl, hslToRgb, toHex } from './cover-color.js?v=1';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hash = s => [...String(s || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);

// Medidas del lomo: grosor por capítulos (40–74 px) y altura estable por título (196–239 px).
export function spineSize(title, chapters) {
  return { w: Math.round(clamp(38 + Math.sqrt(Math.max(1, +chapters || 1)) * 3.2, 40, 74)), h: 196 + Math.abs(hash(title)) % 44 };
}
// Tono del lomo: el color de la obra oscurecido para que el título claro se lea (contraste alto).
export function spineTone(hex) {
  const rgb = fromHex(hex); if (!rgb) return null;
  const [h, s] = rgbToHsl(...rgb);
  return toHex(hslToRgb(h, clamp(s, .2, .6), .27));
}
const FALLBACK = ['#3c5a3a', '#5a3b6b', '#6b4a22', '#6b2e25', '#2f5f86', '#6d2c47', '#2f5a55', '#4a4a6b'];
export const fallbackTone = title => FALLBACK[Math.abs(hash(title)) % FALLBACK.length];

const CSS = `
.lb-shelf{display:flex;flex-wrap:wrap;align-items:flex-end;row-gap:30px;padding:8px 0 12px}
.lb-shelf-slot{display:flex;align-items:flex-end;padding:0 2px;border-bottom:14px solid #2c2215;box-shadow:0 10px 12px -8px rgba(0,0,0,.7)}
.lb-shelf-end{flex:1 0 24px;align-self:stretch;border-bottom:14px solid #2c2215;box-shadow:0 10px 12px -8px rgba(0,0,0,.7)}
.lb-spine{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;box-sizing:border-box;padding:12px 0 0;border:0;color:#f3ecd9;background:var(--sp,#3a3428);box-shadow:inset -4px 0 0 rgba(0,0,0,.28),inset 2px 0 0 rgba(255,255,255,.08);cursor:pointer;transition:transform .2s ease;font:inherit}
.lb-spine:hover,.lb-spine:focus-visible,.lb-spine[aria-expanded="true"]{transform:translateY(-10px)}
.lb-spine:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
.lb-spine b{flex:1;min-height:0;writing-mode:vertical-rl;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 14px 'Shippori Mincho B1',serif;letter-spacing:.05em}
.lb-spine i{width:100%;padding:5px 0;background:var(--gold);color:#0d0c0a;font:600 9px 'IBM Plex Mono',monospace;font-style:normal;text-align:center}
.lb-spine i.is-done{background:#cfc6b0}
.lb-spine u{height:10px}
.lb-spine-menu{position:absolute;z-index:40;width:min(300px,calc(100vw - 24px));box-sizing:border-box;padding:14px;background:#16140f;border:1px solid #3d3628;box-shadow:0 18px 40px rgba(0,0,0,.6);display:grid;gap:8px;color:var(--paper)}
.lb-spine-menu h3{margin:0;font:700 16px/1.3 'Shippori Mincho B1',serif}
.lb-spine-menu .mono{font-size:12px;color:#a89f8a}
.lb-spine-menu a,.lb-spine-menu button{display:flex;align-items:center;justify-content:center;min-height:44px;padding:0 12px;border:1px solid #675e51;background:transparent;color:var(--paper);font:600 14px 'IBM Plex Sans',sans-serif;text-decoration:none;cursor:pointer}
.lb-spine-menu a.is-main{background:var(--gold);border-color:var(--gold);color:#0d0c0a}
@media(prefers-reduced-motion:reduce){.lb-spine{transition:none}}
`;
function css() {
  if (document.getElementById('lb-spines-css')) return;
  const st = document.createElement('style'); st.id = 'lb-spines-css'; st.textContent = CSS; document.head.append(st);
}

// items: [{ id, title, slug, href, cta, label, pct, nr, tot, color, colorFixed, cover }]
export function shelfHTML(items, esc) {
  return `<div class="lb-shelf" role="list" aria-label="Estante de obras">${items.map((it, i) => {
    const { w, h } = spineSize(it.title, it.tot), done = it.pct >= 100;
    const tone = (it.colorFixed && spineTone(it.color)) || fallbackTone(it.title);
    return `<div class="lb-shelf-slot" role="listitem"><button type="button" class="lb-spine" data-spine="${i}" aria-haspopup="dialog" aria-expanded="false" style="width:${w}px;height:${h}px;--sp:${tone}" aria-label="${esc(it.title)} · ${esc(it.label)} · ${esc(it.nr)} de ${esc(it.tot)} capítulos" title="${esc(it.title)}"><b>${esc(it.title)}</b><i${done ? ' class="is-done"' : ''}>${done ? 'LEÍDA' : esc(it.pct) + ' %'}</i><u></u></button></div>`;
  }).join('')}<div class="lb-shelf-end" aria-hidden="true"></div></div>`;
}

export function mountShelf(host, items, { esc, onCards }) {
  if (!host) return;
  css();
  host.innerHTML = shelfHTML(items, esc);
  host.removeAttribute('aria-busy');
  // Obras cuyo color aún no se calculó: se toma de la portada ya cargada en el navegador.
  host.querySelectorAll('[data-spine]').forEach(b => {
    const it = items[+b.dataset.spine];
    if (it.colorFixed || !it.cover) return;
    colorFromImage(it.cover).then(c => { const t = c && spineTone(c); if (t && b.isConnected) b.style.setProperty('--sp', t); });
  });
  let menu = null, owner = null;
  const close = (focus = true) => { if (!menu) return; menu.remove(); menu = null; owner?.setAttribute('aria-expanded', 'false'); if (focus) owner?.focus(); owner = null; removeEventListener('keydown', key, true); document.removeEventListener('click', outside, true); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const outside = e => { if (menu && !menu.contains(e.target) && !e.target.closest('[data-spine]')) close(false); };
  host.addEventListener('click', e => {
    const b = e.target.closest('[data-spine]'); if (!b) return;
    const was = owner === b; close(false); if (was) return;
    const it = items[+b.dataset.spine];
    owner = b; b.setAttribute('aria-expanded', 'true');
    menu = document.createElement('div'); menu.className = 'lb-spine-menu'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', it.title);
    menu.innerHTML = `<h3>${esc(it.title)}</h3><span class="mono">${esc(it.label)} · ${esc(it.nr)} de ${esc(it.tot)} capítulos · ${esc(it.pct)} %</span>
      <a class="is-main" href="${esc(it.href)}">${esc(it.cta)}</a><a href="/serie/${encodeURIComponent(it.slug)}">Ver la obra</a>
      <button type="button" data-as-card>Ver como tarjeta (más acciones)</button>`;
    menu.querySelector('[data-as-card]').onclick = () => { close(false); onCards?.(it.slug); };
    menu.addEventListener('click', ev => { if (ev.target.closest('a')) close(false); });
    host.style.position = 'relative'; host.append(menu);
    const hb = host.getBoundingClientRect(), bb = b.getBoundingClientRect();
    menu.style.top = (bb.bottom - hb.top + 8) + 'px';
    menu.style.left = clamp(bb.left - hb.left, 0, Math.max(0, hb.width - menu.offsetWidth)) + 'px';
    menu.querySelector('a').focus();
    addEventListener('keydown', key, true); document.addEventListener('click', outside, true);
  });
}
