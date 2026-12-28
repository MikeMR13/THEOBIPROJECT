// Estudio · imagen de la ficha: datos, privacidad y dibujo real en Chromium. Sin Supabase ni red externa.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { availableVolumes, volumesLabel, cardModel, fitText, coverGrid, CARD_DESIGNS } from '../src/studio-work-card.js';

// ---------- lógica ----------
const vols = [
  { id: 'a', num: 2, status: 'published' }, { id: 'b', num: 1, status: 'published' }, { id: 'c', num: 3, status: 'draft' },
  { id: 'd', num: 4, status: 'published', external_url: 'https://ejemplo.test' }, { id: 'e', num: 5, status: 'published' },
  { id: 'f', num: 6, status: 'published', deleted_at: '2026-01-01' }, { id: 'g', num: 7.5, status: 'published' }];
const chs = [{ volume_id: 'a', vol: 2, status: 'published' }, { volume_id: null, vol: 1, status: 'published' }, { volume_id: 'c', vol: 3, status: 'published' }, { volume_id: 'e', vol: 5, status: 'draft' }, { volume_id: 'f', vol: 6, status: 'published' }];
assert.deepEqual(availableVolumes(vols, chs, [{ volume_id: null, vol: '7.5' }]).map(v => v.num), [1, 2, 4, 7.5], 'Solo volúmenes que el lector puede abrir');
assert.equal(volumesLabel(1), '1 volumen disponible'); assert.equal(volumesLabel(5), '5 volúmenes disponibles');
const all = { showStatus: true, showGenres: true, showAuthor: true, showVolumes: true, showSynopsis: true, text: 'Hola', person: ' Luis ' };
const m = cardModel({ title: 'T', status: 'paused', genres: ['1', '2', '3', '4', '5'], author: 'X', volumes: 0, team: 'Grupo', adult: true }, all);
assert.equal(m.status, 'En pausa'); assert.equal(m.genres, '1 · 2 · 3 · 4'); assert.equal(m.volumes, '', 'Sin volúmenes no se anuncia «0»'); assert.equal(m.credit, 'Grupo · Luis');
assert.equal(cardModel({ title: 'T', adult: true }, {}).adult, true, '«+18» no se puede ocultar');
const mx = { font: '', measureText(t) { return { width: t.length * parseFloat(/(\d+)px/.exec(this.font)[1]) * .5 }; } };
const font = s => `${s}px x`, long = 'palabra '.repeat(400).trim();
const f = fitText(mx, long, 600, 300, { max: 38, min: 26, lh: 1.5, font });
assert(f.cut && f.size === 26 && f.lines.at(-1).endsWith('…') && f.lines.length * f.step <= 300, 'Texto largo: letra mínima y recorte');
assert.equal(fitText(mx, 'corto', 600, 300, { max: 38, min: 26, lh: 1.5, font }).cut, false);

assert.equal(cardModel({ title: 'T' }, { ...all, showSynopsis: false }).synopsis, '', 'La sinopsis es opcional');
for (let n = 2; n <= 8; n++) for (const [w, h] of [[936, 300], [936, 700], [700, 700]]) {
  const G = coverGrid(n, w, h, 24, 42);
  assert(G.tile > 60 && G.cols * G.rows >= n && G.tile * G.cols + 24 * (G.cols - 1) <= w && G.rows * (G.tile * 1.5 + 42) + 24 * (G.rows - 1) <= h + 1, 'La cuadrícula cabe: ' + n);
}

const read = p => readFileSync(p, 'utf8'), studio = read('src/studio.js'), view = read('src/studio-works-view.js'), mod = read('src/studio-work-card.js');
assert(studio.includes("import('./studio-work-card.js") && studio.includes('id="wk-cardimg"') && view.includes('data-card-img'), 'Accesos en Mis obras y en la ficha');
assert(!/\.(insert|update|delete|upsert|rpc|upload)\(/.test(mod) && !mod.includes('/api/'), 'La imagen no escribe datos ni usa funciones del servidor');

// ---------- navegador ----------
const page = `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/reader-plus.css"></head><body><button id="open">abrir</button>
<output id="qa-result" data-qa-status="running">QA pendiente</output><script type="module">
const out=document.getElementById('qa-result'),check=(ok,msg)=>{if(!ok)throw Error(msg)},delay=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,msg)=>{for(let i=0;i<600;i++){if(await fn())return;await delay(25);}throw Error('Tiempo agotado: '+msg);};
try{
 const {openWorkCard,workCard}=await import('/studio-work-card.js');
 const cv=document.createElement('canvas');cv.width=400;cv.height=600;const g=cv.getContext('2d');g.fillStyle='#2b6f9a';g.fillRect(0,0,400,600);
 const cover=cv.toDataURL('image/png');
 const work={id:'s',slug:'obra-qa',title:'Una obra de prueba con un título bastante largo para comprobar el ajuste',author:'Autora',synopsis:'Frase de sinopsis. '.repeat(80),genres:['Fantasía','Drama'],adult:true,cover_path:cover,translation_status:'active',published:false};
 const DB={series:work,volumes:[{id:'v1',num:1,status:'published',cover_path:cover+'#1'},{id:'v3',num:3,status:'published',cover_path:cover+'#3'},{id:'v2',num:2,status:'draft',cover_path:'secreta.png'}],chapters:[{id:'c',volume_id:'v1',vol:1,status:'published'},{id:'c3',volume_id:'v3',vol:3,status:'published'}],download_links:[],collaborations:[{status:'active',invited:{name:'Grupo B'}}]};
 const sb={from:t=>{const r={data:DB[t],error:null},q={then:(a,b)=>Promise.resolve(r).then(a,b)};for(const k of ['select','eq','is','order','single','range'])q[k]=()=>q;return q;}};
 const toasts=[],shared=[];Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});Object.defineProperty(navigator,'share',{value:async x=>{shared.push(x)},configurable:true});
 localStorage.setItem('obi-work-card','{"fmt":"no-existe","style":"temporada"}');
 document.getElementById('open').focus();
 await openWorkCard({sb,seriesId:'s',team:{name:'Grupo A',color:'#8cc3f2'},media:p=>p,toast:t=>toasts.push(t),site:'ejemplo.test',origin:'https://ejemplo.test'});
 const d=document.querySelector('.wc-dlg'),img=d.querySelector('.qc-prev img');
 const size=async(w,h)=>until(()=>img.complete&&img.naturalWidth===w&&img.naturalHeight===h&&d.querySelector('.qc-busy').hidden,'vista previa '+w+'×'+h);
 check(d.open,'El panel se abre');await size(1080,1350);
 check(d.querySelector('.wc-warn'),'Aviso de obra privada');
 check(!d.innerHTML.includes('secreta.png'),'No ofrece la portada de un volumen en borrador');
 check(d.textContent.includes('2 volúmenes disponibles'),'Cuenta solo lo disponible');
 check(d.querySelector('#wc-syn').textContent.includes('No cabe completa'),'Avisa del recorte');
 check(d.querySelector('#wc-err').textContent==='','La portada se dibuja');
 check(d.scrollWidth<=d.clientWidth+1,'Sin desplazamiento horizontal: '+d.scrollWidth+'/'+d.clientWidth);
 for(const [f,w,h] of [['square',1080,1080],['story',1080,1920],['wide',1600,900]]){d.querySelector('[data-k=fmt][data-v='+f+']').click();await size(w,h);}
 // cada diseño, con y sin sinopsis y en los 4 formatos, produce una imagen propia
 const seen=new Set(),url=()=>img.src,change=async b=>{const u=url();b.click();await until(()=>url()!==u&&d.querySelector('.qc-busy').hidden,'redibujar '+b.textContent);};
 const {drawn}={drawn:async()=>{const t=await (await fetch(url())).arrayBuffer();return [...new Uint8Array(await crypto.subtle.digest('SHA-256',t))].join()}};
 const D=[...d.querySelectorAll('[data-k=design]')];check(D.length===${Object.keys(CARD_DESIGNS).length},'Seis diseños');
 for(const f of ['post','square','story','wide']){await change(d.querySelector('[data-v='+f+']'));for(const s of ['1','0']){await change(d.querySelector('[data-syn="'+s+'"]'));for(const b of D){fetch('/paso?'+encodeURIComponent([f,s,b.dataset.v]));await change(b);seen.add(await drawn());check(d.querySelector('#wc-err').textContent==='','Sin errores en '+b.dataset.v);}}}
 check(seen.size===D.length*8,'Cada combinación es distinta: '+seen.size);
 check(d.querySelector('#wc-synbox').hidden&&d.querySelector('#wc-cov').hidden,'Sin sinopsis no se pide su texto; Colección no pide portada');
 await change(d.querySelector('[data-syn="1"]'));await change(d.querySelector('[data-v=story]'));
 check(!d.querySelector('#wc-synbox').hidden,'Al volver a incluirla aparece su texto');
 const ta=d.querySelector('textarea');ta.value='Corta.';ta.dispatchEvent(new Event('input',{bubbles:true}));
 await until(()=>d.querySelector('#wc-syn').textContent.startsWith('Puedes acortarla'),'La sinopsis corta ya cabe');
 // privada: pide confirmación; cancelar no comparte
 d.querySelector('[data-a=share]').click();await until(()=>document.querySelector('.obi-dialog'),'confirmación');
 document.querySelector('.obi-dialog-cancel').click();await delay(80);check(!shared.length,'Cancelar no comparte');
 d.querySelector('[data-a=share]').click();await until(()=>document.querySelector('.obi-dialog'),'confirmación 2');
 document.querySelector('.obi-dialog-accept').click();await until(()=>shared.length===1,'compartir');
 check(shared[0].files[0].name==='ficha-obra-qa.png'&&!shared[0].text.includes('/serie/'),'Archivo PNG sin enlace a la obra privada');
 check(!localStorage.getItem('obi-work-card').includes('Corta'),'La sinopsis editada no se guarda');
 d.querySelector('[data-a=reset]').click();await size(1080,1350);check(ta.value.length>100,'Restablecer recupera la sinopsis');
 d.querySelector('[data-a=close]').click();await until(()=>!document.querySelector('.wc-dlg'),'cierre');check(document.activeElement.id==='open','El foco vuelve al botón');
 // portada caída: sigue habiendo imagen
 work.cover_path='/no-existe.png';DB.volumes.forEach(v=>v.cover_path=null);
 await openWorkCard({sb,seriesId:'s',team:{name:'Grupo A'},media:p=>p,toast(){},site:'x',origin:'x'});
 await until(()=>document.querySelector('#wc-err').textContent.includes('No se pudo cargar alguna portada'),'respaldo sin portada');
 await until(()=>document.querySelector('.wc-dlg .qc-prev img').naturalWidth===1080,'imagen de respaldo');
 check(!document.querySelector('[data-v=coleccion]'),'Sin portadas de volúmenes no se ofrece Colección');
 check(!document.querySelector('[data-v=equipo]'),'Sin color de grupo no se ofrece su paleta');
 document.querySelector('.wc-dlg').close();
 out.dataset.qaStatus='ok';out.textContent='QA OK';
}catch(e){out.dataset.qaStatus='fail';out.textContent='QA FAIL '+(e.stack||e);}
fetch('/resultado',{method:'POST',body:out.textContent});
</script></body></html>`;
let step = 'sin abrir', report = () => {}, stop = async () => {};
const server = createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  if (p === '/resultado') { let b = ''; q.on('data', x => b += x); q.on('end', () => { r.end(); report(b); }); return; }
  if (p === '/paso') { step = decodeURIComponent(q.url.split('?')[1] || ''); return r.end(); }
  if (p === '/') { step = 'página servida'; r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(page); }
  const file = ['src', 'public'].map(d => d + p).find(f2 => !p.includes('..') && /\.(js|css|woff2)$/.test(p) && existsSync(f2));
  if (!file) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'font/woff2'); r.end(readFileSync(file));
});
const bin = process.env.QA_CHROME || ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map(b => { try { return execFileSync('which', [b], { encoding: 'utf8' }).trim(); } catch { return ''; } }).find(Boolean);
assert(bin, 'Falta Chromium/Chrome');
await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok); });
try {
  for (const width of [1280, 500]) {
    // tiempo real (no virtual): la decodificación de portadas ocurre fuera del hilo de la página
    const result = await new Promise((ok, no) => {
      report = ok;
      const profile = mkdtempSync(join(tmpdir(), 'obi-card-'));
      const p = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking', '--no-proxy-server', '--no-first-run', '--remote-debugging-port=0', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--user-data-dir=' + profile, '--window-size=' + width + ',900', 'http://127.0.0.1:' + server.address().port + '/'], { stdio: ['ignore', 'ignore', 'pipe'] });
      let err = ''; p.stderr.on('data', x => { err = (err + x).slice(-600); });
      const t = setTimeout(() => no(Error('Chromium no terminó. Último paso: ' + step + '\n' + err)), 150000);
      stop = () => new Promise(r => { clearTimeout(t); p.once('close', () => { try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} r(); }); p.kill('SIGKILL'); });
      p.on('error', no);
    }).finally(() => stop());
    assert.equal(result, 'QA OK', width + ' px: ' + result);
  }
} finally { server.close(); }
console.log('Imagen de la ficha: datos, privacidad, 6 diseños con y sin sinopsis, 4 formatos y móvil OK');
