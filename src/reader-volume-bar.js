// Barra del volumen (opción 6), arriba del panel «Índice» del lector.
// Una raya por capítulo del volumen (dorada si ya se leyó), el punto de avance y miniaturas de las ilustraciones
// en el capítulo donde aparecen. Las miniaturas abren el visor de ilustraciones que ya existe (lleva al bloque exacto).
// Se carga bajo demanda al abrir el Índice; no consulta nada que el lector no tenga ya (volume_images se cachea en S.gal).

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Modelo puro (probado sin navegador).
// chapters: capítulos del volumen en orden · activeId · inChapter: 0..1 del capítulo actual
// images: [{ chapter_num, block, url }] · isDone(c) · width: ancho en px para no encimar miniaturas
export function volumeBarModel({ chapters = [], activeId, inChapter = 0, images = [], isDone = () => false, width = 320, minGap = 36, maxThumbs = 16 }) {
  const n = chapters.length;
  const idx = Math.max(0, chapters.findIndex(c => c.id === activeId));
  const pct = n ? clamp((idx + clamp(inChapter, 0, 1)) / n, 0, 1) : 0;
  const ticks = chapters.map((c, k) => ({ x: n ? k / n : 0, done: !!isDone(c) || k < idx, here: k === idx, num: c.num, title: c.title }));
  const byNum = new Map();
  images.forEach((im, k) => { const key = Number(im.chapter_num); if (!byNum.has(key)) byNum.set(key, []); byNum.get(key).push({ ...im, k }); });
  const all = [];
  chapters.forEach((c, i) => { const list = byNum.get(Number(c.num)) || []; list.forEach((im, j) => all.push({ x: (i + (j + 1) / (list.length + 1)) / Math.max(1, n), k: im.k, num: c.num, title: c.title, url: im.url })); });
  let last = -Infinity; const thumbs = [];
  for (const t of all) { const px = t.x * width; if (px - last < minGap || thumbs.length >= maxThumbs) continue; last = px; thumbs.push(t); }
  return { n, idx, pct, ticks, thumbs, total: all.length };
}

const CSS = `
.rd-vbar{display:grid;gap:10px;margin:0 0 14px;padding:12px 12px 10px;border:1px solid var(--ln);background:color-mix(in srgb,var(--bg) 88%,var(--fg) 12%)}
.rd-vbar-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 10px}
.rd-vbar-head b{font-size:14px;color:var(--fg)}
.rd-vbar-head span{font:12px 'IBM Plex Mono',monospace;color:var(--mt)}
.rd-vbar-track{position:relative;height:76px;touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none}
.rd-vbar-track:focus-visible{outline:2px solid var(--gold,#f2c230);outline-offset:4px}
.rd-vbar-rail,.rd-vbar-fill{position:absolute;left:0;top:58px;height:4px}
.rd-vbar-rail{right:0;background:var(--ln)}
.rd-vbar-fill{background:var(--gold,#f2c230)}
.rd-vbar-tick{position:absolute;top:52px;width:2px;height:16px;margin-left:-1px;background:var(--mt);pointer-events:none}
.rd-vbar-tick.is-done{background:var(--gold,#f2c230)}
.rd-vbar-thumb{position:absolute;top:0;width:30px;height:42px;margin-left:-15px;padding:0;border:1px solid var(--ln);background:var(--ln) center/cover no-repeat;cursor:zoom-in}
.rd-vbar-thumb:hover,.rd-vbar-thumb:focus-visible{border-color:var(--gold,#f2c230);z-index:2;transform:scale(1.12)}
.rd-vbar-handle{position:absolute;top:50px;width:20px;height:20px;margin-left:-10px;border-radius:50%;background:var(--gold,#f2c230);box-shadow:0 0 0 5px color-mix(in srgb,var(--gold,#f2c230) 25%,transparent);pointer-events:none}
.rd-vbar-tip{position:absolute;bottom:30px;transform:translateX(-50%);max-width:min(240px,80%);padding:5px 8px;background:var(--bg);color:var(--fg);border:1px solid var(--ln);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}
.rd-vbar-tip[hidden]{display:none}
.rd-vbar-meta{margin:0;font-size:12px;color:var(--mt)}
@media(prefers-reduced-motion:reduce){.rd-vbar-thumb{transition:none}}
`;
function css() {
  if (document.getElementById('rd-vbar-css')) return;
  const st = document.createElement('style'); st.id = 'rd-vbar-css'; st.textContent = CSS; document.head.append(st);
}

// host: contenedor vacío dentro del Índice. ctx: { chapters, active, inChapter, isDone, title, esc, media, images(), go(c), openImage(index) }
export function mountVolumeBar(host, ctx) {
  if (!host || !ctx?.chapters?.length) return;
  css();
  const { chapters, active, esc } = ctx;
  let images = ctx.cachedImages || [];
  const paint = () => {
    const width = Math.max(200, host.clientWidth - 24);
    const M = volumeBarModel({ chapters, activeId: active.id, inChapter: ctx.inChapter, images, isDone: ctx.isDone, width });
    const at = x => (x * 100).toFixed(2) + '%';
    host.innerHTML = `<div class="rd-vbar-head"><b>Volumen ${esc(active.vol)}${ctx.title ? ' · ' + esc(ctx.title) : ''}</b><span>Cap. ${M.idx + 1} de ${M.n} · ${Math.round(M.pct * 100)} % del volumen</span></div>
      <div class="rd-vbar-track" role="slider" tabindex="0" aria-label="Capítulo dentro del volumen" aria-valuemin="1" aria-valuemax="${M.n}" aria-valuenow="${M.idx + 1}" aria-valuetext="${esc(active.title)}">
        ${M.thumbs.map(t => `<button type="button" class="rd-vbar-thumb" data-img="${t.k}" style="left:${at(t.x)};background-image:url('${esc(ctx.media(t.url))}')" aria-label="Ver la ilustración de ${esc(t.title)}"></button>`).join('')}
        <span class="rd-vbar-rail"></span><span class="rd-vbar-fill" style="width:${at(M.pct)}"></span>
        ${M.ticks.map(t => `<span class="rd-vbar-tick${t.done ? ' is-done' : ''}" style="left:${at(t.x)}"></span>`).join('')}
        <span class="rd-vbar-handle" style="left:${at(M.pct)}"></span><span class="rd-vbar-tip" hidden></span>
      </div>
      <p class="rd-vbar-meta">${M.total ? `${M.total} ${M.total === 1 ? 'ilustración' : 'ilustraciones'} · toca una miniatura para verla` : 'Arrastra el punto para saltar a otro capítulo'}</p>`;
    bind(M);
  };
  const bind = M => {
    const tr = host.querySelector('.rd-vbar-track'), tip = tr.querySelector('.rd-vbar-tip'), handle = tr.querySelector('.rd-vbar-handle');
    const pick = x => { const r = tr.getBoundingClientRect(); const f = clamp((x - r.left) / Math.max(1, r.width), 0, .9999); return { f, c: chapters[Math.floor(f * chapters.length)] }; };
    const show = x => { const { f, c } = pick(x); tip.hidden = false; tip.style.left = clamp(f * 100, 15, 85) + '%'; tip.textContent = c.title; handle.style.left = (f * 100) + '%'; return c; };
    let drag = false;
    tr.addEventListener('pointerdown', e => { if (e.target.closest('.rd-vbar-thumb')) return; drag = true; tr.setPointerCapture?.(e.pointerId); show(e.clientX); });
    tr.addEventListener('pointermove', e => { if (drag) show(e.clientX); });
    const end = e => { if (!drag) return; drag = false; const c = show(e.clientX); tip.hidden = true; if (c && c.id !== active.id) ctx.go(c); else paint(); };
    tr.addEventListener('pointerup', end); tr.addEventListener('pointercancel', () => { drag = false; tip.hidden = true; paint(); });
    tr.addEventListener('keydown', e => {
      const k = M.idx + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0);
      if (k !== M.idx && chapters[k]) { e.preventDefault(); ctx.go(chapters[k]); }
    });
    tr.querySelectorAll('[data-img]').forEach(b => b.addEventListener('click', () => ctx.openImage(+b.dataset.img, images)));
  };
  paint();
  if (!ctx.cachedImages && ctx.images) Promise.resolve(ctx.images()).then(rows => { if (rows?.length && host.isConnected) { images = rows; paint(); } }).catch(() => {});
}
