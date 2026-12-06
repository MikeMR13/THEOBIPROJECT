// Auditoría de organización · Fase 1 en Chromium local (sin Supabase ni red externa).
// 1) Atrás devuelve al mismo punto aunque la lista cargue después; tocar/desplazar cancela.
// 2) «Entrar» recuerda la página de origen; abandonar el acceso lo olvida.
// 3) El Mostrador guarda la pestaña en la URL, la restaura con Atrás y titula cada pestaña.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';

const page = `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0}#app{min-height:10px}</style></head><body><main id="app" tabindex="-1"></main>
<output id="qa-result" data-qa-status="running">QA pendiente</output>
<script type="module">
const out=document.getElementById('qa-result'),app=document.getElementById('app');
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(fn,msg)=>{for(let i=0;i<160;i++){if(fn())return;await delay(25);}throw Error('Tiempo agotado: '+msg);};
const popped=()=>new Promise(r=>addEventListener('popstate',r,{once:true}));
const notes=[];
try{
 const {createNavMemory}=await import('/nav-memory.js');
 const nm=createNavMemory();
 check(history.scrollRestoration==='manual','El navegador no debe restaurar por su cuenta');
 // --- 1. Scroll al volver, con contenido que llega tarde ---
 history.replaceState({},'','/catalogo');
 app.style.height='6000px'; scrollTo(0,2400); await delay(30);
 nm.beforeNavigate('/serie/obra-qa'); history.pushState({},'','/serie/obra-qa');
 app.style.height='400px'; scrollTo(0,0);
 check(nm.savedScroll()===0,'Una entrada nueva no trae posición');
 const back=popped(); history.back(); await back;
 check(location.pathname==='/catalogo','Atrás debe volver al catálogo');
 const y=nm.savedScroll(); check(y===2400,'El catálogo debía recordar 2400 y recordó '+y);
 scrollTo(0,0);
 const restoring=nm.restoreScroll(y);
 setTimeout(()=>{app.style.height='6000px';},400); // la lista termina de cargar después
 check(await restoring===true,'No se restauró tras cargar la lista');
 check(Math.abs(scrollY-2400)<=2,'Posición restaurada incorrecta: '+scrollY);
 notes.push('scroll 2400 restaurado');
 // Adelante también recuerda (se guardó al desplazarse)
 const fwd=popped(); history.forward(); await fwd;
 check(location.pathname==='/serie/obra-qa','Adelante debe volver a la obra');
 // Tocar la pantalla cancela la restauración
 app.style.height='400px'; scrollTo(0,0);
 const cancelled=nm.restoreScroll(3000);
 setTimeout(()=>dispatchEvent(new WheelEvent('wheel',{deltaY:40})),120);
 check(await cancelled===false,'Desplazarse debe cancelar la restauración');
 notes.push('cancelación al desplazarse');
 // --- 2. Regreso tras «Entrar» ---
 sessionStorage.clear(); app.style.height='400px';
 history.replaceState({},'','/serie/obra-qa');
 nm.beforeNavigate('/entrar'); history.pushState({},'','/entrar');
 check(nm.peekReturn()==='/serie/obra-qa','Debe recordar la obra al ir a Entrar');
 nm.beforeNavigate('/restablecer'); history.pushState({},'','/restablecer');
 check(nm.peekReturn()==='/serie/obra-qa','Restablecer contraseña no debe olvidar el regreso');
 check(nm.takeReturn()==='/serie/obra-qa'&&nm.peekReturn()==='','El regreso se usa una sola vez');
 history.replaceState({},'','/biblioteca?t=pendientes');
 nm.beforeNavigate('/entrar'); history.pushState({},'','/entrar');
 check(nm.peekReturn()==='/biblioteca?t=pendientes','Debe conservar la pestaña de origen');
 nm.beforeNavigate('/catalogo'); history.pushState({},'','/catalogo');
 check(nm.peekReturn()==='','Abandonar Entrar debe olvidar el regreso');
 history.replaceState({},'','/');
 nm.beforeNavigate('/entrar');
 check(nm.peekReturn()==='','Desde la portada no hace falta regreso');
 notes.push('regreso tras Entrar');
 // --- 3. Mostrador con la pestaña en la URL ---
 const {createAdmin}=await import('/admin.js');
 const users=Array.from({length:60},(_,i)=>({id:'u'+i,username:'Usuario '+i,email:'c'+i+'@qa.invalid',platform_role:'lector',teams:[],created_at:'2026-10-20T00:00:00Z',last_sign_in:null}));
 const sb={
  auth:{getUser:async()=>({data:{user:{id:'bibliotecario-fixture'}}}),signOut:async()=>{}},
  rpc:async(name,args={})=>{
   if(name==='whoami')return {data:{platform_role:'bibliotecario',username:'admin_qa'},error:null};
   if(name==='admin_overview')return {data:{lectores:60,publicadores:1,equipos:1,obras:1,capitulos:3,reportes:0,solicitudes:0,nuevos7d:1},error:null};
   if(name==='admin_users_page')return {data:users.slice(args.p_offset,args.p_offset+args.p_limit),error:null};
   if(name==='admin_audit_page')return {data:[],error:null};
   throw Error('RPC ficticia desconocida '+name);
  },
  from:name=>{const q={select(){return this;},eq(){return this;},order(){return this;},gte(){return this;},lt(){return this;},not(){return this;},in(){return this;},
   single:async()=>({data:null,error:null}),maybeSingle:async()=>({data:null,error:null}),
   limit:async()=>({data:name==='series'?[{id:'s1',title:'Obra QA',slug:'obra-qa',published:true,archived_at:null,team_id:'t1',teams:{name:'Equipo QA'}}]:[],error:null}),
   range:async()=>({data:[],error:null})};return q;}
 };
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const admin=createAdmin({sb,app,$:s=>document.querySelector(s),esc,toast:()=>{},go:()=>{},url:'http://127.0.0.1'});
 app.style.height='';
 const sel=()=>app.querySelector('.bb-tabs [aria-selected="true"]')?.dataset.t;
 history.replaceState({},'','/bibliotecario?s=usuarios');
 await admin.render();
 check(sel()==='usuarios','Al abrir /bibliotecario?s=usuarios debe mostrarse Usuarios, no '+sel());
 check(document.title.startsWith('Mostrador · Usuarios'),'Título del Mostrador: '+document.title);
 app.querySelector('[data-t="supervision"]').click();
 await until(()=>sel()==='supervision','pestaña Supervisión');
 check(location.search==='?s=supervision','La URL debe guardar la pestaña: '+location.search);
 check(document.title.startsWith('Mostrador · Supervisión'),'Título tras cambiar: '+document.title);
 app.querySelector('[data-t="resumen"]').click();
 await until(()=>sel()==='resumen','pestaña Resumen');
 check(location.pathname+location.search==='/bibliotecario','Resumen usa la URL limpia');
 const b2=popped(); history.back(); await b2; await admin.render();
 check(sel()==='supervision','Atrás debe volver a Supervisión, no '+sel());
 history.replaceState({},'','/bibliotecario?s=inexistente'); await admin.render();
 check(sel()==='resumen','Una pestaña desconocida cae en Resumen');
 notes.push('Mostrador ?s= y Atrás');
 out.dataset.qaStatus='pass';out.textContent='OK: '+notes.join(' · ');
}catch(e){out.dataset.qaStatus='fail';out.textContent=String(e?.stack||e);}
</script></body></html>`;

const seasonStub = "export {SEASONS,SGROUPS} from '/anim.js';export const INT={sutil:'Sutil',media:'Media',alta:'Alta'},DEN={pocas:'Pocas',normal:'Normal',muchas:'Muchas'},SUGGEST={};export const hemiOf=()=> 'norte', platformKey=()=> 'halloween',load=async()=>({});";
const files = { '/nav-memory.js': 'src/nav-memory.js', '/admin.js': 'src/admin.js', '/admin-seo.js': 'src/admin-seo.js',
  '/obi-dialog.js': 'src/obi-dialog.js', '/seo-settings.js': 'src/seo-settings.js',
  '/season-admin-view.js': 'src/season-admin-view.js', '/season-periods.js': 'src/season-periods.js', '/anim.js': 'src/anim.js' };
const server = createServer((req, res) => {
  const path = (req.url || '').split('?')[0];
  res.setHeader('Cache-Control', 'no-store');
  if (path === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(page); return; }
  if (path === '/season.js') { res.setHeader('Content-Type', 'application/javascript'); res.end(seasonStub); return; }
  // admin.js importa otros módulos del propio sitio: servir cualquier src/*.js existente.
  const file = files[path] || (/^\/[\w-]+\.js$/.test(path) ? 'src' + path : '');
  try { const body = readFileSync(file); res.setHeader('Content-Type', 'application/javascript'); res.end(body); }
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
      '--window-size=' + width + ',900', '--virtual-time-budget=20000', '--dump-dom', 'http://127.0.0.1:' + port + '/'];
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
    console.log('Navegación Fase 1 Chromium ' + width + 'px: ' + status[2]);
  }
} finally { await new Promise(ok => server.close(ok)); }
