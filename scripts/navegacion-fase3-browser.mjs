// Auditoría de organización · Fase 3 en Chromium local (sin Supabase ni red externa).
// 1) «Cuenta» abre la hoja con el menú del avatar; «Salir» usa el botón real; Escape y «Más» la cierran.
// 2) Sin sesión, «Cuenta» no se intercepta (lleva a Entrar).
// 3) Mostrador: 4 bloques; en escritorio todas las pestañas quedan a la vista sin desplazamiento.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';

const page = `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/styles.css"></head><body><header class="top"><div id="session"></div></header><main id="app" tabindex="-1"></main>
<output id="qa-result" data-qa-status="running">QA pendiente</output>
<script type="module">
const out=document.getElementById('qa-result'),app=document.getElementById('app'),notes=[];
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,msg)=>{for(let i=0;i<160;i++){if(fn())return;await delay(25);}throw Error('Tiempo agotado: '+msg);};
try{
 const {createMobileNavigation,bindMobileNavigation}=await import('/mobile-navigation.js');
 // Enrutador simulado (como app.js): ningún enlace sale de la página; se anota si llegó sin interceptar.
 let routed=null;document.addEventListener('click',e=>{const a=e.target.closest('a[href^="/"]');if(a){routed=a.getAttribute('href');e.preventDefault();}});
 const tab=createMobileNavigation();document.body.appendChild(tab);const m=bindMobileNavigation(tab);
 const cuenta=tab.querySelector('a[href="/perfil"]'),acc=tab.querySelector('#ob-tab-account');
 check(cuenta.textContent.includes('Cuenta'),'La barra dice Cuenta');
 // --- sin sesión: no se intercepta ---
 cuenta.click();
 check(routed==='/perfil'&&acc.hidden,'Sin sesión Cuenta debe navegar a /perfil (Entrar)');routed=null;
 // --- con sesión: menú del avatar ---
 let salir=0;
 document.getElementById('session').innerHTML='<details class="ob-user"><summary>L</summary><div class="ob-menu"><div class="who2"><strong>lectora_qa</strong><small>Lector</small></div>'+
  '<a href="/perfil">Mi carnet</a><a href="/biblioteca">Mi biblioteca</a><a href="/preferencias">Preferencias</a><button type="button" data-install hidden>Instalar la app</button>'+
  '<a href="/solicitud">Crear mi grupo traductor</a><button id="out">Salir</button></div></details>';
 document.getElementById('out').addEventListener('click',()=>salir++);
 cuenta.click();
 check(routed===null&&!acc.hidden,'Con sesión Cuenta abre la hoja sin navegar');
 check(cuenta.getAttribute('aria-expanded')==='true','aria-expanded en Cuenta');
 const items=[...acc.querySelectorAll('a,button')].map(x=>x.textContent.trim());
 check(JSON.stringify(items)===JSON.stringify(['Mi carnet','Mi biblioteca','Preferencias','Crear mi grupo traductor','Salir']),'Contenido de la hoja: '+items.join('/'));
 check(acc.querySelector('.ob-tab-acc-who strong')?.textContent==='lectora_qa','Nombre de la cuenta');
 check(!acc.querySelector('[id]'),'La hoja no duplica ids');
 check(document.activeElement===acc.querySelector('a'),'El foco entra a la hoja');
 // La posición fija de la barra la pone site-chrome.js (no cargado aquí); basta con que la hoja ocupe espacio.
 const r=acc.getBoundingClientRect();if(innerWidth<=760)check(r.height>100&&r.width>200,'La hoja se muestra ('+Math.round(r.width)+'×'+Math.round(r.height)+')');
 [...acc.querySelectorAll('button')].find(b=>b.textContent==='Salir').click();
 check(salir===1&&acc.hidden,'Salir usa el botón real y cierra la hoja');
 cuenta.click();check(!acc.hidden,'Reabrir');
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 check(acc.hidden&&document.activeElement===cuenta,'Escape cierra y devuelve el foco');
 cuenta.click();tab.querySelector('.ob-tab-more').click();
 check(acc.hidden&&!m.panel.hidden,'Abrir «Más» cierra la hoja de cuenta');
 m.close();notes.push('hoja de cuenta');
 // --- Mostrador en 4 bloques ---
 tab.remove();
 const {createAdmin}=await import('/admin.js');
 const sb={auth:{getUser:async()=>({data:{user:{id:'b'}}}),signOut:async()=>{}},
  rpc:async name=>name==='whoami'?{data:{platform_role:'bibliotecario',username:'admin_qa'},error:null}:
   name==='admin_overview'?{data:{lectores:1,publicadores:1,equipos:1,obras:1,capitulos:1,reportes:0,solicitudes:0,nuevos7d:0},error:null}:{data:[],error:null},
  from:()=>{const q={select(){return q},eq(){return q},order(){return q},gte(){return q},lt(){return q},not(){return q},in(){return q},
   single:async()=>({data:null,error:null}),maybeSingle:async()=>({data:null,error:null}),limit:async()=>({data:[],error:null}),range:async()=>({data:[],error:null})};return q;}};
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 history.replaceState({},'','/bibliotecario?s=retos');
 await createAdmin({sb,app,$:s=>document.querySelector(s),esc,toast:()=>{},go:()=>{},url:'http://127.0.0.1'}).render();
 const bar=app.querySelector('.bb-tabs');
 check(bar.querySelectorAll('[role="tab"]').length===16&&bar.querySelectorAll('.bb-tg').length===4,'16 pestañas en 4 bloques');
 check(bar.querySelector('[aria-selected="true"]').dataset.t==='retos','?s=retos sigue funcionando');
 check(bar.querySelector('[data-t="retos"]').closest('.bb-tg').querySelector('.bb-tg-l').textContent==='Portada y contenido','Retos en Portada y contenido');
 const w=document.documentElement.clientWidth;
 if(w>=900){
  check(bar.scrollWidth<=bar.clientWidth+1,'Escritorio: sin pestañas ocultas por desplazamiento');
  for(const b of bar.querySelectorAll('[role="tab"]')){const x=b.getBoundingClientRect();check(x.right<=w&&x.width>0,'Pestaña fuera de vista: '+b.textContent);}
 }else check(document.documentElement.scrollWidth<=w+2,'Celular: la página no desborda');
 const btns=[...bar.querySelectorAll('[role="tab"]')];btns[0].focus();
 bar.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));
 check(document.activeElement===btns.at(-1),'El teclado recorre todos los bloques');
 notes.push('Mostrador '+w+'px');
 out.dataset.qaStatus='pass';out.textContent='OK: '+notes.join(' · ');
}catch(e){out.dataset.qaStatus='fail';out.textContent=String(e?.stack||e);}
</script></body></html>`;

const seasonStub = "export {SEASONS,SGROUPS} from '/anim.js';export const INT={sutil:'Sutil',media:'Media',alta:'Alta'},DEN={pocas:'Pocas',normal:'Normal',muchas:'Muchas'},SUGGEST={};export const hemiOf=()=> 'norte', platformKey=()=> 'halloween',load=async()=>({});";
const server = createServer((req, res) => {
  const path = (req.url || '').split('?')[0];
  res.setHeader('Cache-Control', 'no-store');
  if (path === '/' || path === '/bibliotecario') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(page); return; }
  if (path === '/season.js') { res.setHeader('Content-Type', 'application/javascript'); res.end(seasonStub); return; }
  const file = /^\/[\w-]+\.(?:js|css)$/.test(path) ? 'src' + path : '';
  try { const body = readFileSync(file); res.setHeader('Content-Type', path.endsWith('.css') ? 'text/css' : 'application/javascript'); res.end(body); }
  catch { res.writeHead(404); res.end('No disponible'); }
});
const bin = process.env.QA_CHROME || ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map(x => {
  try { return execFileSync('which', [x], { encoding: 'utf8' }).trim(); } catch { return ''; }
}).find(Boolean);
assert(bin, 'Chromium no disponible');
const port = await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', () => ok(server.address().port)); });
try {
  for (const width of [390, 1440]) {
    const args = ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking',
      '--window-size=' + width + ',900', '--virtual-time-budget=15000', '--dump-dom', 'http://127.0.0.1:' + port + '/'];
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] }); let output = '', stderr = '';
    p.stdout.on('data', d => output += String(d)); p.stderr.on('data', d => stderr += String(d).slice(0, 15000));
    const code = await new Promise((ok, fail) => {
      const timer = setTimeout(() => { p.kill('SIGKILL'); fail(Error('Chromium excedió 55s')); }, 55000);
      p.on('error', e => { clearTimeout(timer); fail(e); });
      p.on('close', c => { clearTimeout(timer); ok(c); });
    });
    assert.equal(code, 0, stderr.slice(-900));
    const status = output.match(/<output id="qa-result" data-qa-status="(pass|fail)">([\s\S]*?)<\/output>/);
    assert(status, 'No se obtuvo resultado de Chromium');
    assert.equal(status[1], 'pass', status[2].slice(0, 1400));
    console.log('Navegación Fase 3 Chromium ' + width + 'px: ' + status[2]);
  }
} finally { await new Promise(ok => server.close(ok)); }
