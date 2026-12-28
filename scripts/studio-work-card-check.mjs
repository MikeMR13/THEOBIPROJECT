// Estudio · imagen de la ficha: datos, privacidad y dibujo real en Chromium. Sin Supabase ni red externa.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { availableVolumes, volumesLabel, cardModel, fitText } from '../src/studio-work-card.js';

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

const read = p => readFileSync(p, 'utf8'), studio = read('src/studio.js'), view = read('src/studio-works-view.js'), mod = read('src/studio-work-card.js');
assert(studio.includes("import('./studio-work-card.js") && studio.includes('id="wk-cardimg"') && view.includes('data-card-img'), 'Accesos en Mis obras y en la ficha');
assert(!/\.(insert|update|delete|upsert|rpc|upload)\(/.test(mod) && !mod.includes('/api/'), 'La imagen no escribe datos ni usa funciones del servidor');

// ---------- navegador ----------
const page = `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/reader-plus.css"></head><body><button id="open">abrir</button>
<output id="qa-result" data-qa-status="running">QA pendiente</output><script type="module">
const out=document.getElementById('qa-result'),check=(ok,msg)=>{if(!ok)throw Error(msg)},delay=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,msg)=>{for(let i=0;i<200;i++){if(await fn())return;await delay(25);}throw Error('Tiempo agotado: '+msg);};
try{
 const {openWorkCard,workCard}=await import('/studio-work-card.js');
 const cv=document.createElement('canvas');cv.width=400;cv.height=600;const g=cv.getContext('2d');g.fillStyle='#2b6f9a';g.fillRect(0,0,400,600);
 const cover=cv.toDataURL('image/png');
 const work={id:'s',slug:'obra-qa',title:'Una obra de prueba con un título bastante largo para comprobar el ajuste',author:'Autora',synopsis:'Frase de sinopsis. '.repeat(80),genres:['Fantasía','Drama'],adult:true,cover_path:cover,translation_status:'active',published:false};
 const DB={series:work,volumes:[{id:'v1',num:1,status:'published',cover_path:cover+'#1'},{id:'v2',num:2,status:'draft',cover_path:'secreta.png'}],chapters:[{id:'c',volume_id:'v1',vol:1,status:'published'}],download_links:[],collaborations:[{status:'active',invited:{name:'Grupo B'}}]};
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
 check(d.textContent.includes('1 volumen disponible'),'Cuenta solo lo disponible');
 check(d.querySelector('#wc-syn').textContent.includes('No cabe completa'),'Avisa del recorte');
 check(d.querySelector('#wc-err').textContent==='','La portada se dibuja');
 check(d.scrollWidth<=d.clientWidth+1,'Sin desplazamiento horizontal: '+d.scrollWidth+'/'+d.clientWidth);
 for(const [f,w,h] of [['square',1080,1080],['story',1080,1920],['wide',1600,900]]){d.querySelector('[data-k=fmt][data-v='+f+']').click();await size(w,h);}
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
 work.cover_path='/no-existe.png';DB.volumes[0].cover_path=null;
 await openWorkCard({sb,seriesId:'s',team:{name:'Grupo A'},media:p=>p,toast(){},site:'x',origin:'x'});
 await until(()=>document.querySelector('#wc-err').textContent.includes('No se pudo cargar la portada'),'respaldo sin portada');
 await until(()=>document.querySelector('.wc-dlg .qc-prev img').naturalWidth===1080,'imagen de respaldo');
 check(!document.querySelector('[data-v=equipo]'),'Sin color de grupo no se ofrece su paleta');
 document.querySelector('.wc-dlg').close();
 out.dataset.qaStatus='ok';out.textContent='QA OK';
}catch(e){out.dataset.qaStatus='fail';out.textContent='QA FAIL '+(e.stack||e);}
</script></body></html>`;
const server = createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  if (p === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(page); }
  const file = ['src', 'public'].map(d => d + p).find(f2 => !p.includes('..') && /\.(js|css|woff2)$/.test(p) && existsSync(f2));
  if (!file) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'font/woff2'); r.end(readFileSync(file));
});
const bin = process.env.QA_CHROME || ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map(b => { try { return execFileSync('which', [b], { encoding: 'utf8' }).trim(); } catch { return ''; } }).find(Boolean);
assert(bin, 'Falta Chromium/Chrome');
await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok); });
try {
  for (const width of [1280, 500]) {
    const html = await new Promise((ok, no) => {
      const p = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking', '--no-proxy-server', '--no-first-run', '--window-size=' + width + ',900', '--virtual-time-budget=30000', '--dump-dom', 'http://127.0.0.1:' + server.address().port + '/']);
      let o = '', err = ''; const t = setTimeout(() => { p.kill('SIGKILL'); no(Error('Chromium no terminó: ' + err.slice(-400))); }, 90000);
      p.stdout.on('data', x => o += x); p.stderr.on('data', x => err += x); p.on('error', no); p.on('close', () => { clearTimeout(t); ok(o); });
    });
    assert(/data-qa-status="ok"/.test(html), width + ' px: ' + (/<output[^>]*>([\s\S]*?)<\/output>/.exec(html)?.[1] || html.slice(-500)));
  }
} finally { server.close(); }
console.log('Imagen de la ficha: datos, privacidad, 4 formatos y móvil OK');
