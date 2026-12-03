// Temas de temporada de toda la plataforma (los configura el Bibliotecario). Las páginas de equipo con temporada propia mandan.
import { SEASONS, SGROUPS, activeSeason, coSeasons, motifURL, ornURL, particles } from './anim.js?v=8';
import { vars, normalize, legibleText } from './teampage.js?v=12';
export { SEASONS, SGROUPS };
export const SUGGEST = {
  halloween: '¡Feliz Halloween! Hoy es buen día para una historia que dé escalofríos.', muertos: 'Día de Muertos: recordamos con cariño a quienes ya no están.',
  navidad: '¡Feliz Navidad! Que no falten buenas historias junto al árbol.', anonuevo: '¡Feliz Año Nuevo! Gracias por leer con nosotros un año más.',
  valentin: 'San Valentín: ¿tienes ya tu romance para esta semana?', pascua: '¡Felices Pascuas! Busca entre las novedades como quien busca huevos.',
  shogatsu: 'あけましておめでとう · ¡Feliz Shōgatsu!', setsubun: 'Setsubun: ¡fuera los demonios, adentro la buena suerte (y los capítulos)!',
  hinamatsuri: 'Hinamatsuri: un día para las heroínas de todas las historias.', hanami: 'Temporada de hanami: lee bajo los cerezos, aunque sea en pantalla.',
  tanabata: 'Tanabata: escribe tu deseo en un tanzaku… y en los comentarios.', obon: 'Obon: faroles encendidos para guiar a quienes vuelven a casa.',
  tsukimi: 'Tsukimi: noche de luna llena, té y una buena novela.', shichigosan: 'Shichi-Go-San: celebramos a los pequeños lectores.',
  seollal: '새해 복 많이 받으세요 · ¡Feliz Seollal!', chuseok: 'Chuseok: luna de cosecha y familia reunida.', dano: 'Dano: agua de iris y buena fortuna para el verano.',
  buda: 'Día de Buda: faroles de loto para iluminar el camino.', pepero: 'Pepero Day: comparte un palito… y una recomendación.',
  'tsukimi+chuseok': 'Luna de cosecha: Tsukimi en Japón, Chuseok en Corea. Té, songpyeon y una buena novela.',
  primavera: 'Llegó la primavera: historias nuevas para empezar.', verano: 'Verano: días largos para maratones de lectura.', otono: 'Otoño: hojas que caen y páginas que vuelan.', invierno: 'Invierno: mantita, bebida caliente y un volumen entero.'
};
const SOUTH = /^(America\/(Argentina|Santiago|Montevideo|Asuncion|Sao_Paulo|La_Paz|Lima|Punta_Arenas)|Australia\/|Pacific\/(Auckland|Fiji|Chatham)|Africa\/(Johannesburg|Maputo|Harare|Windhoek|Lusaka|Gaborone)|Antarctica\/)/;
export const hemiOf = tz => SOUTH.test(tz || '') ? 'sur' : 'norte';
export const INT = { sutil: 'Sutil', media: 'Media', alta: 'Alta' }, DEN = { pocas: 'Pocas', normal: 'Normal', muchas: 'Muchas' };
let CFG = null, loading = null, stops = [], loadedAt = 0;
const SEASON_CACHE_MS = 120000; // Revalidar al navegar tras dos minutos y siempre al volver a la pestaña.
const LUNAR = ['seollal', 'chuseok', 'tsukimi', 'dano', 'buda', 'pascua'];
// Fechas que cambian cada año: las de la base (sincronizadas con Calendarific) reemplazan a las escritas en el código.
async function mergeDates(sb){ try { const { data } = await sb.from('season_calendar').select('key,day').in('key', LUNAR).not('day', 'is', null); for (const r of data || []) { const s = SEASONS[r.key]; if (s?.d) s.d.years[+r.day.slice(0, 4)] = r.day.slice(5); } } catch {} }
// Si la lectura falla (p. ej. sesión con token vencido al entrar), no se guarda el fallo: se reintenta en la siguiente carga.
export function load(sb, force = false){
  if (!force && loading && Date.now() - loadedAt < SEASON_CACHE_MS) return loading;
  const p = loading = Promise.all([
    sb.from('platform_settings').select('seasons').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error || !data) { if (loading === p) loading = null; return CFG || {}; }
      return (CFG = data.seasons || {});
    }, () => { if (loading === p) loading = null; return CFG || {}; }),
    mergeDates(sb)
  ]).then(([c]) => c);
  loadedAt = Date.now();
  return p;
}
export const config = () => CFG || {};
// Una sola vez: antes la × del saludo apagaba los temas sin querer; se vuelven a encender. Desde Preferencias se pueden apagar de nuevo.
try { if (!localStorage.getItem('obi-season-mig1')) { localStorage.removeItem('obi-season'); localStorage.setItem('obi-season-mig1', '1'); } } catch {}
export const isOff = () => { try { return localStorage.getItem('obi-season') === 'off'; } catch { return false; } };
export const setOff = v => { try { localStorage.setItem('obi-season-mig1', '1'); v ? localStorage.setItem('obi-season', 'off') : localStorage.removeItem('obi-season'); } catch {} dispatchEvent(new Event('obi-season')); };
const sim = () => { const q = new URLSearchParams(location.search).get('temporada'); return q && SEASONS[q] ? q : null; };
// ?fecha=AAAA-MM-DD simula el día (vista previa del Mostrador): solo cambia lo que ve este navegador.
export const simDate = () => { const q = new URLSearchParams(location.search).get('fecha'); if (!/^\d{4}-\d\d-\d\d$/.test(q || '')) return null; const d = new Date(q + 'T12:00'); return isNaN(d) ? null : d; };
const today = () => simDate() || new Date();
const platformCfg = () => ({ auto: config().auto || [], hemi: hemiOf(Intl.DateTimeFormat().resolvedOptions().timeZone) });
// Con ?fecha= (vista previa) se ignora el apagado personal, igual que con ?temporada=.
const offHere = () => isOff() && !simDate();
export function platformKey(date = today()){ const preview = sim(); return preview || (offHere() ? null : activeSeason(platformCfg(), date)); }
// Festividades que comparten el día con el tema aplicado (no con uno forzado por ?temporada=).
export function platformCo(key, date = today()){ return sim() || offHere() ? [] : coSeasons(platformCfg(), key, date); }
const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
// Último día del tema vigente y el que sigue (máx. 120 días; las estaciones duran ~93).
export function periodEnd(key, date = today()){
  const S = platformCfg(), d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  if (activeSeason(S, d) !== key) return null;
  for (let i = 1; i <= 120; i++) { const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, 12), k = activeSeason(S, n); if (k !== key) { const e = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1, 12); return { end: iso(e), endLabel: e.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }), next: k }; } }
  return null;
}
export function clear(){ stops.splice(0).forEach(f => { try { f(); } catch {} }); }
const mk = (cls, parent, html = '') => { const e = document.createElement(cls.startsWith('<') ? 'div' : 'span'); e.className = cls; if (html) e.innerHTML = html; parent?.appendChild(e); stops.push(() => e.remove()); return e; };
const css = () => { if (document.getElementById('obi-sea-css')) return; const s = document.createElement('style'); s.id = 'obi-sea-css'; s.textContent = CSS; document.head.appendChild(s); };
// kind: home | catalog | releases | series | team | reader. o.key fuerza una temporada (la del equipo en la ficha); o.greet su saludo.
export function apply(kind, o = {}){
  clear(); css();
  if (offHere() && !sim()) return;
  const k = o.key !== undefined ? o.key : platformKey(); if (!k || !SEASONS[k]) return;
  const s = SEASONS[k], C = config(), it = C.intensity || 'sutil', de = C.density || 'normal', esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const v = vars(normalize({ accent: s.ac, bg: 'oscuro', pattern: s.pat || 'none', patternOp: 8 }, s.ac));
  const act = (v.match(/--act:(#[0-9a-f]{6})/i) || [])[1] || s.ac, pat = (v.match(/--pat:(url\('[^']*'\)|none)/) || [])[1] || 'none';
  const mot = s.m ? motifURL(s.m, s.ac, s.c2) : '', mob = matchMedia('(max-width:700px)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const H = document.documentElement; H.dataset.season = k; H.style.setProperty('--sea', act); stops.push(() => { delete H.dataset.season; H.style.removeProperty('--sea'); });
  if (kind === 'studio') { H.style.setProperty('--gold', act); stops.push(() => H.style.removeProperty('--gold')); return; }
  if (kind === 'reader') { // en el lector solo los colores: acento de la temporada (botones, progreso, enlaces) y la línea de la barra
    H.style.setProperty('--gold', act); stops.push(() => H.style.removeProperty('--gold'));
    readerAccent(s.ac);
    return;
  }
  const brand = document.querySelector('header.top .ob-brand, header.top .brand');
  if (brand && mot) { const st = mk('obi-sea-stamp', brand); st.title = s.l; st.style.backgroundImage = `url('${mot}')`; }
  if (kind !== 'team') {
    H.style.setProperty('--gold', act); stops.push(() => H.style.removeProperty('--gold'));
    if (pat !== 'none') { const p = mk('obi-sea-pat', document.body); p.style.backgroundImage = pat; }
  }
  const platform = o.key === undefined, co = platform ? platformCo(k).filter(c => SEASONS[c]) : [], co0 = co[0], pair = co0 && SUGGEST[k + '+' + co0] !== undefined ? k + '+' + co0 : co0 && SUGGEST[co0 + '+' + k] !== undefined ? co0 + '+' + k : '';
  const own = o.greet !== undefined ? o.greet : (C.greet?.[k] ?? SUGGEST[k] ?? '');
  const txt = pair ? (C.greet?.[pair] ?? SUGGEST[pair]) : own, txt2 = co0 && !pair ? (C.greet?.[co0] ?? SUGGEST[co0] ?? '') : '';
  const label = [s, ...co.map(c => SEASONS[c])].map(x => x.l.toUpperCase()).join(' · ');
  const per = platform && !sim() ? periodEnd(k) : null, nx = per?.next && SEASONS[per.next];
  const app = document.getElementById('app');
  // Ocultar con × vale solo para esta edición del tema (clave + último día); el año siguiente vuelve a aparecer.
  const gk = 'obi-sea-greet-x', gId = k + ':' + (per?.end || String(today().getFullYear())), gHidden = (() => { try { return localStorage.getItem(gk) === gId; } catch { return false; } })();
  if (txt && app && !gHidden) {
    const mot2 = co0 && SEASONS[co0].m && SEASONS[co0].m !== s.m ? motifURL(SEASONS[co0].m, SEASONS[co0].ac, SEASONS[co0].c2) : '';
    const chip = per ? `<em class="obi-sea-next">Hasta el ${esc(per.endLabel)}${nx ? ' · después: ' + esc(nx.l) : ''}</em>` : '';
    const g = document.createElement('div'); g.className = 'obi-sea-greet'; g.innerHTML = `<i style="background-image:url('${mot}')"></i>${mot2 ? `<i class="co" style="background-image:url('${mot2}')"></i>` : ''}<span><small>${esc(label)}</small>${esc(txt)}${txt2 ? `<b class="obi-sea-co">${esc(txt2)}</b>` : ''}${chip}</span><button type="button" aria-label="Ocultar este mensaje" title="Ocultar este mensaje (el tema de temporada sigue activo)">×</button>`;
    app.prepend(g); stops.push(() => g.remove()); g.querySelector('button').onclick = () => { try { localStorage.setItem(gk, gId); } catch {} g.remove(); };
  }
  if (kind === 'home' && mot) {
    const hero = document.getElementById('hero');
    if (hero) { const put = () => { if (hero.querySelector('.obi-sea-cor')) return; hero.insertAdjacentHTML('beforeend', `<span class="obi-sea-cor l" style="background-image:url('${mot}')"></span><span class="obi-sea-cor r" style="background-image:url('${motifURL(s.m, s.c2, s.ac)}')"></span><span class="obi-sea-orn" style="background-image:url('${ornURL(s.p, s.ac)}')"></span>`); };
      put(); const mo = new MutationObserver(put); mo.observe(hero, { childList: true }); stops.push(() => { mo.disconnect(); hero.querySelectorAll('.obi-sea-cor,.obi-sea-orn').forEach(e => e.remove()); }); }
  }
  if (!still) { const layer = mk('obi-sea-layer' + (kind === 'team' ? ' over' : ''), document.body); stops.push(particles(layer, { type: s.p, color: s.ac, density: de, where: 'page', intensity: it, mobile: mob })); }
}
// El lector tiene fondos claro, sepia, noche y negro: el acento se ajusta al fondo real (AA 4.5:1)
// y se recalcula al cambiar el tema del lector o el modo del sistema.
const HEX = /^#[0-9a-f]{6}$/i;
function readerAccent(ac){
  const rd = document.querySelector('.rd'); if (!rd) return;
  const paint = () => {
    const bg = getComputedStyle(rd).getPropertyValue('--bg').trim().toLowerCase(); if (!HEX.test(bg)) return;
    const g = legibleText(ac, bg), on = ['#0d0c0a', '#ffffff'].map(c => [c, cr(c, g)]).sort((a, b) => b[1] - a[1])[0][0];
    rd.style.setProperty('--gold', g); rd.style.setProperty('--sea-on', on); rd.dataset.seaInk = '';
  };
  paint();
  const mo = new MutationObserver(paint); mo.observe(rd, { attributes: true, attributeFilter: ['data-theme'] });
  const mq = matchMedia('(prefers-color-scheme: light)'); mq.addEventListener?.('change', paint);
  stops.push(() => { mo.disconnect(); mq.removeEventListener?.('change', paint); rd.style.removeProperty('--gold'); rd.style.removeProperty('--sea-on'); delete rd.dataset.seaInk; });
}
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const CSS = `
/* Capas por encima del fondo pero detrás de la cabecera y modales; no capturan clics. */
/* Partículas y patrones siempre DETRÁS de paneles, menús, botones y diálogos. */
.obi-sea-layer{position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.55}.obi-sea-layer.over{z-index:0;opacity:.6}.obi-sea-layer>canvas{position:absolute;inset:0;width:100%;height:100%}
 /* La textura estacional se usa SOLO como fondo. Antes, un elemento
    fixed con z-index:0 se pintaba encima de <main> y mezclaba el patrón
    Ichimatsu con botones de color sólido, dejándolos a cuadros. */
 .obi-sea-pat{position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.07;background-repeat:repeat}
 html[data-season] #app,html[data-season] .foot{position:relative;z-index:1}
.obi-sea-stamp{display:inline-block;flex:none;width:26px;height:26px;margin-left:2px;background:center/contain no-repeat;transform:rotate(8deg);filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))}
.obi-sea-greet{display:flex;gap:12px;align-items:center;margin:0 0 22px;padding:10px 12px 10px 14px;background:color-mix(in srgb,var(--sea) 14%,#16140f);border:1px solid var(--sea);font-family:'Shippori Mincho B1',serif;font-size:17px;line-height:1.35}
.obi-sea-greet i{width:34px;height:34px;flex:none;background:center/contain no-repeat}.obi-sea-greet span{flex:1;display:grid;gap:2px}.obi-sea-greet small{font-family:'IBM Plex Mono',monospace;font-size:10px;letter-spacing:.14em;color:var(--sea)}
.obi-sea-greet i.co{margin-left:-20px;width:28px;height:28px;align-self:flex-end}.obi-sea-co{display:block;font-weight:400;font-size:.88em;opacity:.85}.obi-sea-next{display:block;margin-top:2px;font:normal 12px 'IBM Plex Mono',monospace;color:#cbbd9f}
.obi-sea-greet button{flex:none;width:32px;height:32px;background:none;border:1px solid #3d3628;color:#a89f8a;font-size:18px;cursor:pointer}.obi-sea-greet button:hover{border-color:var(--sea);color:var(--paper)}
.obi-sea-cor{position:absolute;top:0;width:clamp(48px,6vw,84px);aspect-ratio:1;background:center/contain no-repeat;pointer-events:none;z-index:0;opacity:.9;filter:drop-shadow(0 4px 8px rgba(0,0,0,.35))}.obi-sea-cor.l{left:0;transform:translate(-28%,-28%) rotate(-10deg)}.obi-sea-cor.r{right:0;transform:translate(28%,-28%) rotate(12deg) scaleX(-1)}
html[data-season] #hero{isolation:isolate}
.obi-sea-orn{position:absolute;left:0;right:0;bottom:0;height:clamp(34px,5vw,56px);background:center bottom/auto 100% repeat-x;pointer-events:none;z-index:0;opacity:.75}
.rd[data-sea-ink] :is(.rd-opt button.on,.rd-pop .btn:not(.ghost),.btn.ghost.rd-settings-trigger[aria-expanded="true"],.rd-hit.cur,.btn:not(.ghost)){color:var(--sea-on)}
html[data-season] .rd-bar{border-bottom-color:color-mix(in srgb,var(--sea) 55%,var(--ln))}
@media(max-width:700px){.obi-sea-cor.r{display:none}.obi-sea-greet{font-size:15px}}
`;
