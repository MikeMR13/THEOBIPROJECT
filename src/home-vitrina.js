// Vitrina V2: mejora de presentación; el sistema editorial sigue en ui.js.
const CSS="\n.ob-page #hero.ob-hero:has(.vt){display:block!important;height:auto!important;min-height:0!important;max-height:none!important;padding:0!important;margin:22px 0 0!important;overflow:visible;isolation:isolate}\n#hero .vt{position:relative;overflow:hidden;box-sizing:border-box;border:1px solid #4c3b23;border-top:3px solid var(--sea,var(--gold,#f2c230));border-radius:10px;background:#100d09;color:#f3ecd9}\n#hero .vt-row{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);height:clamp(340px,43svh,400px);min-width:0;min-height:0}\n#hero .vt-stage{position:relative;min-width:0;height:100%;min-height:0;overflow:hidden;isolation:isolate;outline:none;background:repeating-linear-gradient(90deg,#ffffff05 0 1px,transparent 1px 95px),linear-gradient(#211a12,#100d09)}\n#hero .vt-stage:focus-visible{outline:3px solid var(--sea,var(--gold));outline-offset:-3px}\n#hero .vt-glow{position:absolute;inset:-80px 0 20px;background:radial-gradient(ellipse at 50% 0%,color-mix(in srgb,var(--sea,var(--gold)) 26%,transparent),transparent 64%);pointer-events:none}\n#hero .vt-books{position:absolute;inset:0 0 22px;perspective:1200px;overflow:hidden}\n#hero .vt-book{position:absolute;left:50%;bottom:18px;width:clamp(116px,9vw,134px);aspect-ratio:2/3;box-sizing:border-box;padding:0;border:0;border-radius:3px;background:var(--book-color,#292016);transform-origin:50% 100%;cursor:pointer;transition:transform .55s cubic-bezier(.18,.9,.25,1),opacity .35s,filter .35s}\n#hero .vt-book:before{content:'';position:absolute;top:3px;bottom:3px;right:-6px;width:7px;background:repeating-linear-gradient(90deg,#f0e5ca 0 1px,#c5b495 1px 2px);box-shadow:1px 0 5px #0006}\n#hero .vt-book img{display:block;width:100%;height:100%;object-fit:contain;object-position:center;background:var(--book-color,#2a251b);box-shadow:0 10px 28px #000b}\n#hero .vt-missing{display:flex;align-items:center;justify-content:center;width:100%;height:100%;padding:10px;box-sizing:border-box;color:#fff0d1;font:600 12px/1.4 'Shippori Mincho B1',serif;text-align:center;overflow-wrap:anywhere}\n#hero .vt-obi{position:absolute;left:0;right:0;bottom:9px;box-sizing:border-box;min-height:20px;padding:5px 5px 5px 11px;border-top:2px solid var(--obi-line);border-bottom:2px solid var(--obi-line);background:var(--obi-bg);color:var(--obi-ink);font:700 10px/1.2 'IBM Plex Sans',sans-serif;text-align:left;overflow-wrap:anywhere}\n#hero .vt-book:focus-visible{outline:3px solid var(--sea,var(--gold));outline-offset:5px}\n#hero .vt-stand{position:absolute;z-index:15;bottom:16px;left:50%;width:124px;height:9px;transform:translateX(-50%);background:linear-gradient(#c1a27777,#7d552733);clip-path:polygon(8% 0,92% 0,100% 100%,0 100%);pointer-events:none}\n#hero .vt-shelf{position:absolute;z-index:16;left:0;right:0;bottom:0;height:18px;background:linear-gradient(#654626,#392711 60%,#22160b);box-shadow:0 1px #e1b86f66 inset;pointer-events:none}\n#hero .vt-plaque{position:absolute;z-index:17;left:50%;bottom:2px;transform:translateX(-50%);max-width:90%;padding:2px 12px;background:linear-gradient(#e0c182,#ae813d);color:#32210e;font:600 9px/1.3 'IBM Plex Mono',monospace;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}\n#hero .vt-side{display:flex;position:relative;z-index:2;box-sizing:border-box;height:100%;min-width:0;min-height:0;overflow:hidden;padding:10px 14px;background:linear-gradient(140deg,#19140e,#251b10)}\n#hero .vt-side .ob-txt{box-sizing:border-box;display:flex;flex-direction:column;width:100%;height:100%!important;min-width:0;min-height:0;max-width:none;padding:12px 16px!important;overflow:hidden!important;background:repeating-linear-gradient(180deg,transparent 0 25px,#4e66921a 25px 26px),#efe6cf;color:#241b12;box-shadow:0 12px 25px #0009;transform:rotate(-.35deg)}\n#hero .vt-side .ob-hero-copy{flex:1 1 auto;min-height:0!important;overflow:hidden!important;padding-right:0!important}\n#hero .vt-side .ob-hero-copy:has(.ob-hero-team-logo:not(.is-text)){padding-inline-end:0!important;min-height:0!important}\n#hero .vt-side .ob-hero-head{display:block;position:relative;box-sizing:border-box;padding-right:clamp(108px,10vw,140px);min-height:90px;flex:0 0 auto;min-width:0}\n#hero .vt-side .ob-hero-team-logo:not(.is-text){position:absolute!important;top:0!important;right:0!important;display:flex;align-items:center;justify-content:center;width:clamp(108px,9.5vw,136px)!important;min-width:0;max-width:100%;overflow:visible;flex:none}\n#hero .vt-side .ob-hero-team-logo.is-text{position:absolute!important;top:0!important;right:0!important;width:clamp(84px,8vw,112px)!important;background:#e5d7b9!important;border-color:#a39272!important;color:#302214!important}\n#hero .vt-side .ob-hero-team-logo img{display:block;width:100%!important;max-width:100%;height:auto!important;aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 2px 4px #0004)}\n#hero .vt-side .ob-kick,#hero .vt-side .ob-prelaunch-timer{color:#784729!important}\n#hero .vt-side .ob-hero-flags{gap:6px}\n#hero .vt-side .ob-hero-flags .ob-badge{font-size:clamp(10px,.85vw,12px);padding:5px 8px;max-width:100%}\n#hero .vt-side .ob-hero-flags .ob-utag-hero{font-size:11px;max-width:100%}\n#hero .vt-side .ob-hero-rank{position:relative;z-index:3;display:flex!important;visibility:visible!important;opacity:1!important;margin:2px 0!important}\n#hero .vt-side .ob-hero-rank .rk-bdg{display:inline-flex!important;align-items:center;border:1px solid #9f7639!important;background:#2e2416!important;color:#faeccc!important;min-height:32px;padding-right:12px;text-decoration:none;visibility:visible!important;opacity:1!important;pointer-events:auto!important}\n#hero .vt-side .ob-hero-rank .rk-bdg b{background:#e2b45c!important;color:#20170b!important}\n#hero .vt-side .ob-hero-rank .rk-bdg:hover,#hero .vt-side .ob-hero-rank .rk-bdg:focus-visible{background:#46341e!important;outline-offset:2px}\n#hero .vt-side .ob-hero-head+h2{margin:5px 0 0!important;flex:0 0 auto}\n#hero .vt-side .ob-txt h2,#hero .vt-side .ob-txt h2[data-len=l],#hero .vt-side .ob-txt h2[data-len=xl]{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:3!important;flex:0 0 auto;min-width:0;max-width:none;overflow:hidden!important;overflow-wrap:anywhere;font:600 var(--vt-title-size,clamp(20px,1.85vw,27px))/1.22 'Shippori Mincho B1',serif;color:#1c160e}\n#hero .vt-side .ob-h1a{color:#1c160e;text-decoration:none}\n#hero .vt-side .ob-h1a:hover{text-decoration:underline}\n#hero .vt-side .ob-tag{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;flex:0 0 auto;color:#6d3e29;font-size:var(--vt-tag-size,13px);line-height:1.3;margin:4px 0 0!important}\n#hero .vt-side .ob-syn{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;flex:0 1 auto;min-height:0;overflow:hidden;max-width:none;margin:4px 0 0!important;color:#33281d;font:400 var(--vt-syn-size,clamp(12px,1vw,14px))/1.36 Literata,serif}\n#hero .vt-side .ob-hero-footer{position:relative;z-index:3;flex:none;margin-top:auto;padding-top:7px;visibility:visible!important;opacity:1!important;pointer-events:auto!important}\n#hero .vt-side .ob-acts{position:relative;z-index:3;display:flex!important;gap:9px;flex-wrap:wrap;visibility:visible!important;opacity:1!important}\n#hero .vt-side .ob-acts a{position:relative;display:inline-flex!important;align-items:center;justify-content:center;min-height:44px;box-sizing:border-box;padding:9px 12px;font-size:13px;font-weight:800;text-decoration:none;visibility:visible!important;opacity:1!important;pointer-events:auto!important;box-shadow:0 2px 0 #150e08,0 3px 8px #0005!important;background-image:none!important;isolation:isolate}\n#hero .vt-side .ob-acts .a1{background:#ffa23a!important;background-color:#ffa23a!important;background-image:none!important;color:#1e140a!important;border:2px solid #bc6510!important}\n#hero .vt-side .ob-acts .a2{background:#2c2115!important;background-color:#2c2115!important;background-image:none!important;color:#fff4e5!important;border:2px solid #7e6036!important}\n#hero .vt-side .ob-acts .a2:hover{background-color:#42301c!important;border-color:#f4b564!important}\n#hero .vt-side .ob-hero-partners{margin-top:4px;max-height:none;overflow:visible}\n#hero .vt-side .obi-credit,#hero .vt-side .obi-credit-text{color:#3f301d}\n#hero .vt-controls{display:flex;align-items:center;min-height:48px;box-sizing:border-box;border-top:1px solid #45331f;background:#100d09;padding:4px 10px}\n#hero .vt-controls .ob-pager2{position:relative!important;left:auto!important;right:auto!important;bottom:auto!important;display:flex!important;width:100%!important;max-width:100%!important;min-width:0!important;margin:0!important;padding:0!important;box-sizing:border-box;gap:10px}\n#hero .vt-controls .ob-pager2 button{min-height:44px;min-width:44px}\n#hero .vt-controls .ob-pager2>button{display:inline-flex;justify-content:center;align-items:center;flex:0 0 44px;background:#16140f;color:#f3ecd9;border:1px solid #50432e;cursor:pointer;font-size:18px}\n#hero .vt-controls .ob-pager2>span{display:flex;align-items:center;gap:8px;min-width:0}\n#hero .vt-controls .ob-pager2>span button[data-j]{background:#3d3628;color:#f3ecd9;border:1px solid #5b4c36;cursor:pointer;font:600 11px 'IBM Plex Mono',monospace}\n#hero .vt-controls .ob-pager2>span button[data-j][aria-current=true]{border-color:var(--sea,var(--gold,#f2c230))}\n#hero .vt-controls .ob-pager2 button:focus-visible{outline:2px solid var(--sea,var(--gold));outline-offset:2px}\n#hero .obi-sea-cor,#hero .obi-sea-orn{z-index:5;pointer-events:none}\n@media(max-width:1050px){#hero .vt-row{height:clamp(330px,46svh,390px);grid-template-columns:minmax(0,1fr) minmax(0,1fr)}#hero .vt-stage{min-height:0}#hero .vt-side{padding:10px}#hero .vt-side .ob-txt{padding:10px 12px!important}#hero .vt-side .ob-syn{-webkit-line-clamp:1}#hero .vt-side .ob-hero-head{min-height:82px;padding-right:112px}#hero .vt-side .ob-hero-team-logo:not(.is-text){width:110px!important}}\n@media(max-width:700px){\n#hero .vt-row{height:min(420px,58svh);grid-template-columns:minmax(0,1fr);grid-template-rows:160px minmax(0,1fr)}\n#hero .vt-stage{height:100%;min-height:0}\n#hero .vt-books{display:flex;align-items:end;gap:12px;bottom:8px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;padding:0 calc(50% - 42px);scrollbar-width:none;overscroll-behavior-x:contain;touch-action:pan-x pan-y}\n#hero .vt-books::-webkit-scrollbar{display:none}\n#hero .vt-book{position:relative;left:auto!important;bottom:auto;width:84px;min-width:84px;flex:0 0 84px;transform:none!important;opacity:1!important;visibility:visible!important;filter:none!important;scroll-snap-align:center;scroll-snap-stop:always;touch-action:manipulation}\n#hero .vt-book[aria-current=false]{filter:brightness(.55)!important}\n#hero .vt-book[aria-current=true]{transform:scale(1.16)!important;filter:none!important;z-index:5!important}\n#hero .vt-stand{display:none}\n#hero .vt-side{padding:7px 9px 9px}\n#hero .vt-side .ob-txt{transform:none;padding:10px 12px!important}\n#hero .vt-side .ob-txt h2,#hero .vt-side .ob-txt h2[data-len=l],#hero .vt-side .ob-txt h2[data-len=xl]{font-size:var(--vt-title-size,clamp(20px,5vw,27px))}\n#hero .vt-side .ob-syn{-webkit-line-clamp:1}\n#hero .vt-side .ob-hero-head{min-height:56px;padding-right:88px}#hero .vt-side .ob-hero-team-logo:not(.is-text){width:88px!important}\n#hero .vt-controls .ob-pager2{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));align-items:center;justify-items:center;gap:6px 8px!important}\n#hero .vt-controls .ob-pager2>button[data-dir='-1']{grid-column:1;grid-row:1}\n#hero .vt-controls .ob-pager2>button[data-hp]{grid-column:2;grid-row:1}\n#hero .vt-controls .ob-pager2>button[data-dir='1']{grid-column:3;grid-row:1}\n#hero .vt-controls .ob-pager2>span{grid-column:1/-1;grid-row:2;display:flex!important;align-items:center;order:initial;flex:none!important;justify-content:safe center;width:100%;height:44px;max-width:100%;overflow-x:auto;overflow-y:hidden;scrollbar-width:none!important}\n#hero .vt-controls .ob-pager2>span::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}\n#hero .vt-controls .ob-pager2>span button[data-j]{flex:0 0 44px!important;min-width:44px!important;height:44px!important;overflow:visible!important}\n#hero .vt-controls .ob-pager2>span button[data-j]:before{content:'';position:absolute;left:5px;right:5px;top:17px;height:10px;background:#514838;border-radius:3px}\n#hero .vt-controls .ob-pager2>span button[data-j][aria-current=true]:before{background:#7b6338}\n#hero .vt-controls .ob-pager2>span button[data-j] .ob-hp{inset:auto 5px!important;top:17px!important;height:10px!important}\n#hero .vt-controls .ob-pager2>button[data-hp]{font-size:0!important}\n#hero .vt-controls .ob-pager2>button[data-hp]:after{content:'Ⅱ';font-size:18px}\n#hero .vt-controls .ob-pager2>button[data-hp][aria-label=Reanudar]:after{content:'▶'}\n}\n@media(max-width:700px){#hero .vt-side .ob-txt h2,#hero .vt-side .ob-txt h2[data-len=l],#hero .vt-side .ob-txt h2[data-len=xl]{max-height:var(--vt-title-max,2.5em)!important;-webkit-line-clamp:var(--vt-title-lines,2)!important;overflow:hidden!important}}\n@media(max-width:380px){#hero .vt-row{height:min(450px,65svh);grid-template-rows:140px minmax(0,1fr)}#hero .vt-books{padding:0 calc(50% - 38px)}#hero .vt-book{width:76px;min-width:76px;flex-basis:76px}#hero .vt-side .ob-txt{padding:8px 10px!important}#hero .vt-side .ob-hero-team-logo:not(.is-text){width:88px!important}#hero .vt-side .ob-txt h2,#hero .vt-side .ob-txt h2[data-len=l],#hero .vt-side .ob-txt h2[data-len=xl]{max-height:1.3em!important;-webkit-line-clamp:1!important}}\n/* Colaboración: grupo principal arriba y colaboradores debajo, en la misma columna. */#hero .vt-side .ob-hero-copy:has(.ob-hero-teams){position:relative;--vt-teams:112px}#hero .vt-side .ob-hero-copy:has(.ob-hero-teams) .ob-hero-head{position:static;padding-right:calc(var(--vt-teams) + 10px)}#hero .vt-side .ob-hero-copy:has(.ob-hero-teams)>h2,#hero .vt-side .ob-hero-copy:has(.ob-hero-teams)>.ob-tag,#hero .vt-side .ob-hero-copy:has(.ob-hero-teams)>h2+.ob-syn{margin-right:calc(var(--vt-teams) + 10px)!important}#hero .vt-side .ob-hero-teams{position:absolute;top:0;right:0;z-index:2;display:flex;flex-direction:column;align-items:center;gap:4px;width:var(--vt-teams);min-width:0}#hero .vt-side .ob-hero-teams .ob-hero-team-logo,#hero .vt-side .ob-hero-teams .ob-hero-team-logo.is-text{position:static!important;width:100%!important}#hero .vt-side .ob-hero-teams .ob-hero-partners{display:block;width:100%;margin:0}#hero .vt-side .ob-hero-teams .obi-credits{justify-content:center;gap:4px 6px;margin:0}#hero .vt-side .ob-hero-teams .obi-credit img{width:auto;height:32px;max-width:112px;max-height:none;object-fit:contain}#hero .vt-side .ob-hero-teams .obi-credit-text{font-size:11px;text-align:center}@media(max-width:700px){#hero .vt-side .ob-hero-copy:has(.ob-hero-teams){--vt-teams:88px}#hero .vt-side .ob-hero-copy:has(.ob-hero-teams) .ob-hero-head{min-height:72px}#hero .vt-side .ob-hero-teams{gap:2px}#hero .vt-side .ob-hero-teams .obi-credit img{height:24px;max-width:88px}}@media(max-width:700px){#hero .vt-side .ob-hero-copy:has(.ob-hero-teams)>h2{font-size:min(18px,var(--vt-title-size,18px))!important;-webkit-line-clamp:var(--vt-title-lines,3)!important;max-height:var(--vt-title-max,3.75em)!important}}\n@media(prefers-reduced-motion:reduce){#hero .vt-book{transition:none!important}}\n";
function keyOf(item) {return item?.__prelaunch ? `pre:${item.__prelaunch.volume_id}` : `pub:${item?.id}`;}
/** Cinta automática para el primer volumen realmente publicado; expira a los siete días. */
export function newLaunchRibbon(news, now=Date.now()) {
  const at=Date.parse(news?.at || news?.volume?.published_at || '');
  return news?.kind === 'volume' && news.isNewSeries === true && Number.isFinite(at)
    && at <= now && now-at < 7*864e5 ? {text:'¡Nuevo lanzamiento!',color:'#f2c230'} : null;
}
/** La cinta elegida al programar el volumen prevalece sobre la automática.
 * Incluso "Sin anuncio" y los anuncios vencidos impiden reintroducir una cinta
 * del mismo lanzamiento; no afecta a nuevos volúmenes ni a preestrenos. */
export function vitrinaNotice(item, news, noticeOf, now = Date.now()) {
  if (item?.__prelaunch) return null;
  const selected = noticeOf?.(item);
  if (selected) return selected;
  const announced = (item?.theme?.editorial_releases || []).some(x =>
    x?.kind === 'volume' && String(x.id) === String(news?.volume?.id) &&
    Number.isFinite(Date.parse(x.starts_at || '')) && Date.parse(x.starts_at) <= now);
  return announced ? null : newLaunchRibbon(news, now);
}
function bookData(item, newsBySeries, reasons, media, noticeOf) {
  const pre = item.__prelaunch, news = newsBySeries[item.id];
  const vol = pre ? { cover_path: pre.cover_path } : news?.kind === 'volume' ? news.volume : null;
  const path = vol?.cover_path || item.cover_path || item.cover_thumb_path;
  // Para vecinos, utilizar miniaturas solo cuando corresponden a esta portada.
  // Los volúmenes y preestrenos conservan su propia ilustración sin sustituciones.
  const preview = path === item.cover_path ? (item.cover_thumb_path || path) : path;
  const notice = vitrinaNotice(item, news, noticeOf);
  const base = /^#[\da-f]{6}$/i.test(notice?.color || '') ? notice.color : '#f2c230';
  const accent = notice?.season ? `var(--sea,${base})` : base;
  const num = parseInt(base.slice(1),16), bright = (0.299*(num>>16)+0.587*((num>>8)&255)+0.114*(num&255))/255 > .55;
  return {key:keyOf(item),title:item.title||'Obra destacada',slug:typeof item.slug==='string'?item.slug:'',cover:path?media(path):'',preview:preview?media(preview):'',color:/^#[\da-f]{6}$/i.test(item.theme?.color||'')?item.theme.color:'#30251b',label:pre?'Próximo estreno':reasons[item.id]?.label||'Destacado',notice:notice?.text?.trim().slice(0,40)||'',accent,noticeBG:notice?.style==='outline'?'#15110c':accent,noticeInk:notice?.style==='outline'?accent:notice?.season?'#0d0c0a':bright?'#0d0c0a':'#fbf6e9'};
}
// Solo la portada activa y sus vecinas inmediatas inician descarga en el
// primer fotograma. Las demás se activan al aproximarse al viewport.
export function initialVitrinaCover(index, active, count) {
  const distance = Math.abs(index - active);
  return index === active || Math.min(distance, count - distance) <= 1;
}

// Cada cambio de diapositiva reconstruye el HTML. Sin esto, la portada central se
// creaba de cero y dejaba ver el color del libro hasta que se volvía a decodificar.
// Guardar solo las imágenes ya cargadas del montaje anterior, por URL.
let loadedCovers = new Map();
const isLoaded = img => !!img && img.complete && img.naturalWidth > 0;

/** Espera acotada: nunca retiene la rotación más de `limit` ms. */
export function coverReady(img, limit = 1200) {
  if (!img || isLoaded(img)) return Promise.resolve();
  return new Promise(resolve => {
    const done = () => { clearTimeout(timer); img.removeEventListener('load', done); img.removeEventListener('error', done); resolve(); };
    const timer = setTimeout(done, limit);
    img.addEventListener('load', done); img.addEventListener('error', done);
  });
}

export function enhanceHomeVitrina(root, entries, activeIndex, {esc, media, newsBySeries={}, reasons={}, activeNotice=()=>null}={}) {
  const copy=root?.querySelector(':scope > .ob-txt');
  if (!copy || !Array.isArray(entries) || !entries.length || typeof esc!=='function' || typeof media!=='function') return ()=>{};
  if (!document.getElementById('vt-v2-css')) {
    const st=document.createElement('style');st.id='vt-v2-css';st.textContent=CSS;document.head.appendChild(st);
  }
  const data=entries.map(s=>bookData(s,newsBySeries,reasons,media,activeNotice));
  const active=Math.max(0,Math.min(data.length-1,activeIndex));
  const pager=root.querySelector(':scope > .ob-pager2');
  const booksHTML=data.map((x,i)=>{const isActive=i===active,canOpen=isActive&&!!x.slug;const tag=canOpen?'a':'button';const attr=canOpen?`href="/serie/${encodeURIComponent(x.slug)}" aria-label="Abrir novela: ${esc(x.title)}"`:`type="button" data-j="${i}" data-hero-target="${esc(x.key)}" aria-label="Seleccionar ${esc(x.title)}"`;const coverUrl=esc(isActive?x.cover:x.preview||x.cover);const srcAttr=initialVitrinaCover(i,active,data.length)?`src="${coverUrl}"`:`data-src="${coverUrl}"`;return `<${tag} class="vt-book" ${attr} aria-current="${isActive}" style="--book-color:${x.color}">${x.cover?`<img ${srcAttr} alt="" width="264" height="396" loading="${i===active?'eager':'lazy'}" fetchpriority="${i===active?'high':'low'}" decoding="async">`:`<span class="vt-missing">${esc(x.title)}</span>`}${x.notice?`<span class="vt-obi" style="--obi-line:${x.accent};--obi-bg:${x.noticeBG};--obi-ink:${x.noticeInk}">${esc(x.notice)}</span>`:''}</${tag}>`;}).join('');
  const vt=document.createElement('div');vt.className='vt';
  vt.innerHTML=`<div class="vt-row"><div class="vt-stage" role="region" aria-roledescription="carrusel" tabindex="0" aria-label="Obras destacadas. Usa las flechas del teclado o desliza para explorar"><div class="vt-glow" aria-hidden="true"></div><div class="vt-books">${booksHTML}</div><span class="vt-stand" aria-hidden="true"></span><span class="vt-shelf" aria-hidden="true"></span><span class="vt-plaque" aria-hidden="true">${esc(data[active].label)}</span></div><div class="vt-side"></div></div><div class="vt-controls" aria-label="Controles del carrusel"></div>`;
  vt.querySelector('.vt-side').appendChild(copy);
  if(pager)vt.querySelector('.vt-controls').appendChild(pager);else vt.querySelector('.vt-controls').remove();
  root.replaceChildren(vt);
  root.dataset.vtKeys=data.map(x=>x.key).join('|');
  const mq=matchMedia('(max-width:700px)'),stage=vt.querySelector('.vt-stage'),track=vt.querySelector('.vt-books'),buttons=[...vt.querySelectorAll('.vt-book')];
  const previousCovers=loadedCovers, covers=loadedCovers=new Map(), retries=new Set();
  let disposed=false, nextCover=null, nextTimer=0;
  const remember=(url,img)=>{if(isLoaded(img))covers.set(url,img);};
  const wantedUrl=i=>i===active?data[i].cover:(data[i].preview||data[i].cover);
  const showTitle=(img,i)=>{
    const label=document.createElement('span');label.className='vt-missing';label.textContent=data[i].title;img.replaceWith(label);
  };
  buttons.forEach((book,i)=>{
    let img=book.querySelector('img');
    if(!img)return;
    const url=wantedUrl(i),reused=previousCovers.get(url);
    if(reused){
      previousCovers.delete(url);
      reused.loading='eager';reused.decoding='sync';reused.style.backgroundImage='';
      img.replaceWith(reused);img=reused;remember(url,img);
    }else if(i===active&&data[i].preview!==url&&previousCovers.has(data[i].preview)){
      // La miniatura que ya se veía queda debajo mientras llega la original;
      // al abrir Inicio no se pide una imagen adicional.
      img.style.backgroundImage=`url(${JSON.stringify(data[i].preview)})`;
      img.style.backgroundSize='contain';img.style.backgroundPosition='center';img.style.backgroundRepeat='no-repeat';
    }
    img.onload=()=>{
      if(disposed)return;
      remember(img.dataset.vtUrl||url,img);
      // Retirar la miniatura solo cuando la original ya puede pintarse.
      img.decode?.().then(()=>{img.style.backgroundImage='';},()=>{});
      if(i===active)scheduleNext();
    };
    img.onerror=()=>{
      if(disposed||!img.isConnected)return;
      const preview=data[i].preview;
      if(!retries.has(i)){
        retries.add(i);
        setTimeout(()=>{if(!disposed&&img.isConnected)img.src=url;},1500);
      }else if(preview&&preview!==url&&img.dataset.vtUrl!==preview){
        img.dataset.vtUrl=preview;img.style.backgroundImage='';img.src=preview;
      }else showTitle(img,i);
    };
  });
  // Preparar únicamente la original de la siguiente obra, después de la activa.
  function prepareNext(){
    if(nextCover||disposed||data.length<2)return;
    const j=(active+1)%data.length,url=data[j].cover;
    if(!url)return;
    if(url===wantedUrl(j)){nextCover=buttons[j].querySelector('img');return;}
    const kept=previousCovers.get(url);
    if(kept){covers.set(url,kept);nextCover=kept;return;}
    if(navigator.connection?.saveData||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const img=new Image();
    img.alt='';img.width=264;img.height=396;img.decoding='async';img.fetchPriority='low';
    img.onload=()=>{if(!disposed)remember(url,img);};
    img.src=url;nextCover=img;
  }
  // Dejar libre la red al abrir Inicio; la rotación dura cinco segundos.
  function scheduleNext(){if(!nextTimer)nextTimer=setTimeout(prepareNext,2500);}
  if(isLoaded(buttons[active].querySelector('img')))scheduleNext();
  // Prefetch controlado: durante el desplazamiento móvil se solicita la portada
  // cuando se aproxima al carrusel (no las ocho al abrir Inicio). En navegadores
  // sin IntersectionObserver conservamos todas las portadas como respaldo.
  const deferredCovers=[...track.querySelectorAll('img[data-src]')];
  const hydrateCover=img=>{
    const path=img?.getAttribute('data-src');
    if (!path) return;
    img.setAttribute('src',path);
    img.removeAttribute('data-src');
  };
  // El carrusel usa portadas ABSOLUTAS superpuestas en escritorio.
  // IntersectionObserver solo no basta: todas pueden intersectar aunque estén
  // visualmente ocultas. Comprobar el rango desplazable móvil antes de pedirlas.
  const nearMobileViewport=img=>{
    const book=img?.closest('.vt-book');
    if (!book) return false;
    if (!mq.matches) {
      // En escritorio hay hasta 7 portadas VISIBLES, tres a cada lado.
      // Las 4 vecinas adicionales usan miniatura de prioridad baja para evitar
      // libros vacíos; no descargar las escondidas detrás del escenario.
      const i=buttons.indexOf(book),d=Math.abs(i-active);
      return i>=0 && Math.min(d,buttons.length-d)<=3;
    }
    const left=book.offsetLeft-track.scrollLeft, margin=64;
    return left+book.offsetWidth >= -margin && left <= track.clientWidth+margin;
  };
  let coverObserver=null;
  const hydrateNearby=()=>{
    for (const img of deferredCovers) if (img.hasAttribute('data-src') && nearMobileViewport(img)) {
      hydrateCover(img);
      coverObserver?.unobserve(img);
    }
  };
  if (deferredCovers.length) {
    if (typeof IntersectionObserver === 'function') {
      coverObserver=new IntersectionObserver(entries=>{
        for (const entry of entries) if (entry.isIntersecting && nearMobileViewport(entry.target)) {
          hydrateCover(entry.target);
          coverObserver?.unobserve(entry.target);
        }
      },{root:track,rootMargin:'360px 360px'});
      deferredCovers.forEach(img=>coverObserver.observe(img));
    } else deferredCovers.forEach(hydrateCover);
  }
  let settle=0,frame=0,ignore=false;
  const sheet=vt.querySelector('.vt-side .ob-txt'),editorial=vt.querySelector('.vt-side .ob-hero-copy');
  const title=editorial?.querySelector('h2'),synopsis=editorial?.querySelector('.ob-syn');
  // Altura fija por tamaño de pantalla. La tipografía se ajusta dentro de la hoja;
  // nunca se desplaza el pie con sus enlaces.
  const fitCopy=()=>{
    if(disposed||!sheet||!editorial||!title)return;
    const max=mq.matches?23:stage.clientWidth<530?22:25;
    sheet.style.setProperty('--vt-syn-size',mq.matches?'12px':'13px');
    sheet.style.setProperty('--vt-tag-size',mq.matches?'12px':'13px');
    synopsis?.style.removeProperty('-webkit-line-clamp');
    sheet.style.removeProperty('--vt-title-lines');
    sheet.style.removeProperty('--vt-title-max');
    for(let px=max;px>=15;px--){
      sheet.style.setProperty('--vt-title-size',px+'px');
      if(editorial.scrollHeight<=editorial.clientHeight+2)break;
    }
    if(editorial.scrollHeight>editorial.clientHeight+2&&synopsis){
      // Texto íntegro disponible al abrir la ficha; si es necesario la sinopsis
      // se resume a una línea antes que ocultar el título o los botones.
      synopsis.style.setProperty('-webkit-line-clamp','1');
    }
    // En pantallas muy estrechas, un título excepcionalmente largo debe
    // perder una línea antes que invadir los controles de lectura.
    const footer=vt.querySelector('.vt-side .ob-hero-footer');
    if(mq.matches && footer &&
       title.getBoundingClientRect().bottom>footer.getBoundingClientRect().top-3){
      sheet.style.setProperty('--vt-title-lines','1');
      sheet.style.setProperty('--vt-title-max','1.25em');
    }
    sheet.dataset.vtFit='ready';
  };
  const layout=()=>{
    fitCopy();
    if(mq.matches){
      buttons.forEach(b=>{b.removeAttribute('aria-hidden');b.tabIndex=0;b.style.transform='';b.style.opacity='';b.style.visibility='';b.style.filter='';b.style.zIndex='';});
      ignore=true;
      const b=buttons[active];track.scrollLeft=b.offsetLeft-(track.clientWidth-b.offsetWidth)/2;
      requestAnimationFrame(()=>{ignore=false;hydrateNearby();});
    }else{
      const step=Math.min(115,Math.max(78,stage.clientWidth*.18));
      buttons.forEach((b,i)=>{
        let d=(i-active+buttons.length)%buttons.length;if(d>buttons.length/2)d-=buttons.length;
        const a=Math.abs(d),visible=a<=3,shift=d?Math.sign(d)*(a+.38)*step:0,scale=d===0?1.38:Math.max(.43,.72-(a-1)*.10);
        b.style.transform=`translateX(calc(-50% + ${shift}px)) translateY(${d?0:-4}px) rotateY(${d===0?0:d>0?-25:25}deg) scale(${scale})`;
        b.style.zIndex=String(10-a);b.style.opacity=visible?'1':'0';b.style.visibility=visible?'visible':'hidden';b.style.filter=d?`brightness(${Math.max(.38,.78-(a-1)*.14)})`:'none';
        if(visible){b.removeAttribute('aria-hidden');b.tabIndex=0;}else{b.setAttribute('aria-hidden','true');b.tabIndex=-1;}
      });
    }
  };
  const chooseSnap=()=>{
    if(!mq.matches||ignore)return;
    const c=track.scrollLeft+track.clientWidth/2;let idx=active,dist=Infinity;
    buttons.forEach((b,i)=>{const delta=Math.abs(b.offsetLeft+b.offsetWidth/2-c);if(delta<dist){dist=delta;idx=i;}});
    if(idx!==active)buttons[idx].click();
  };
  const onScroll=()=>{if(!mq.matches||ignore)return;hydrateNearby();clearTimeout(settle);settle=setTimeout(chooseSnap,125);};
  const onKey=e=>{if(e.target!==stage||!['ArrowRight','ArrowLeft'].includes(e.key))return;e.preventDefault();const dir=e.key==='ArrowRight'?1:-1;vt.querySelector(`.ob-pager2 [data-dir="${dir}"]`)?.click();};
  track.addEventListener('scroll',onScroll,{passive:true});stage.addEventListener('keydown',onKey);
  const onResize=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(layout);};
  mq.addEventListener('change',onResize);
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(onResize):null;ro?.observe(stage);layout();hydrateNearby();
  // Reajustar cuando la tipografía web termine de cargarse.
  if(document.fonts?.ready)document.fonts.ready.then(()=>{if(!disposed)fitCopy();});
  const stop=()=>{disposed=true;clearTimeout(nextTimer);coverObserver?.disconnect();clearTimeout(settle);cancelAnimationFrame(frame);track.removeEventListener('scroll',onScroll);stage.removeEventListener('keydown',onKey);mq.removeEventListener('change',onResize);ro?.disconnect();};
  stop.nextReady=()=>{prepareNext();return coverReady(nextCover);};
  return stop;
}
