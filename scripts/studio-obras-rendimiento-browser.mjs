// Obras en Chromium real con Supabase simulado: tarjetas primero, conteos después,
// filtros conservados, fallo de capítulos recuperable y regreso con datos ya cargados.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
const page = `<!doctype html><html lang="es"><meta charset="utf-8"><body><p id="r">RUNNING</p><main id="app"></main><script type="module">
import { createStudio } from '/studio.js';
const app=document.getElementById('app'),out=document.getElementById('r'),wait=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(v,m)=>{if(!v)throw new Error(m+' :: '+app.textContent.slice(0,300))};
const until=async(f,m)=>{for(let i=0;i<160;i++){if(f())return;await wait(25)}throw new Error('Tiempo: '+m+' :: '+app.textContent.slice(0,300))};
const errs=[];addEventListener('error',e=>errs.push(e.message));addEventListener('unhandledrejection',e=>errs.push(String(e.reason)));
const team={id:'t1',slug:'qa',name:'QA'},W=[{id:'a',slug:'a',title:'Alfa',published:true,cover_path:'a.jpg',translation_status:'active',views:5,genres:[]},{id:'b',slug:'b',title:'Beta',published:true,cover_path:'b.jpg',translation_status:'active',views:9,genres:[]}];
let mode='ok',gate=null,title='Alfa';
const now=new Date().toISOString(),content=()=>({chapters:[{id:'c1',num:1,series_id:'a',status:'draft',updated_at:now},{id:'c2',num:1,series_id:'b',status:'published',publish_at:now,updated_at:now}],volumes:[{id:'v1',series_id:'a',deleted_at:null}]});
const sb={rpc:async n=>{if(n==='my_team_permissions')return{data:{view:true,create:true,edit:true,import:true,publish:true}};
  if(n==='studio_team_content'){if(gate)await gate.p;return mode==='fail'?{data:null,error:{code:'57014',message:'timeout'}}:{data:content(),error:null}}return{data:[],error:null}},
 from(t){const q={s:''};for(const k of ['eq','is','in','gte','order','limit','not','or','neq','update','insert'])q[k]=()=>q;q.select=(s,o)=>{q.s=s;return q};
  const one=()=>t==='team_members'?(q.s.includes('team_roles')?{data:{team_roles:{name:'x'}}}:{data:[{role:'owner',teams:team}],error:null}):t==='series'&&q.s.startsWith('id,slug,title')?{data:W.map(w=>w.id==='a'?{...w,title}:w),error:null}:t==='collaborations'&&q.s.includes('inviter')?{data:[{id:'i1',series:{title:'Gamma'},inviter:{name:'Otro'}}],error:null}:{data:q.one?null:[],count:0,error:null};
  q.range=async()=>({data:[],error:null});q.maybeSingle=()=>{q.one=1;return Promise.resolve(one())};q.single=q.maybeSingle;q.then=(a,b)=>Promise.resolve(one()).then(a,b);return q}};
const hold=()=>{gate={};gate.p=new Promise(r=>gate.open=()=>{gate=null;r()})};
try{
 history.replaceState({},'','/estudio/obras');
 const S=createStudio({sb,app,$:s=>app.querySelector(s),esc:v=>String(v??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';'),toast(){},go(){},getUser:()=>({id:'u1'}),getMe:()=>({}),url:'https://x.invalid'});
 const cards=()=>app.querySelectorAll('.s2-work').length;
 hold();let run=S.works();
 await until(()=>cards()===2,'tarjetas sin esperar capítulos');
 ok(app.textContent.includes('Contando…')&&!app.textContent.includes('Necesita atención · Borradores'),'Conteos pendientes');
 ok(app.textContent.includes('te invita a colaborar'),'Invitación');
 const q=app.querySelector('#s2-work-q');q.focus();q.value='alf';q.dispatchEvent(new Event('input'));ok(cards()===1,'Filtro con conteos pendientes');
 const att=app.querySelector('#s2-work-att');att.checked=true;att.onchange({target:att});ok(app.textContent.includes('Cargando datos para aplicar'),'Filtro dependiente espera');att.checked=false;att.onchange({target:att});
 app.querySelector('.s2-more').open=true;
 gate.open();await run;
 ok(app.querySelector('#s2-work-q')===q&&q.value==='alf'&&document.activeElement===q,'La búsqueda se conserva');
 ok(app.textContent.includes('1 vol. · 1 cap.')&&!app.textContent.includes('Contando…'),'Conteos completos');
 ok(app.querySelector('.s2-more').open,'El menú abierto se conserva');
 q.value='';q.dispatchEvent(new Event('input'));ok(cards()===2,'Limpiar filtro');
 // Volver a entrar: datos inmediatos y actualización por detrás.
 await wait(4100);title='Alfa nueva';hold();run=S.works();await wait(60);
 ok(cards()===2&&app.textContent.includes('1 vol. · 1 cap.')&&!app.textContent.includes('Cargando obras'),'Regreso inmediato');
 gate.open();await run;ok(app.textContent.includes('Alfa nueva'),'Actualiza por detrás');
 // Fallo al actualizar: conserva los datos y avisa.
 await wait(4100);mode='fail';await S.works();ok(cards()===2&&app.textContent.includes('Se muestran los últimos datos'),'Fallo con datos previos');
 // Fallo en la primera carga: obras sin conteos y Reintentar.
 S.works.last=null;const S2=createStudio({sb,app,$:s=>app.querySelector(s),esc:v=>String(v??''),toast(){},go(){},getUser:()=>({id:'u1'}),getMe:()=>({}),url:'https://x.invalid'});
 await S2.works();ok(cards()===2&&app.textContent.includes('Sin conteo'),'Obras sin conteos');
 mode='ok';app.querySelector('[data-works-retry]').click();await until(()=>app.textContent.includes('1 vol. · 1 cap.'),'Reintentar');
 ok(!errs.length,'Errores: '+errs.join('|'));out.textContent='PASS_OBRAS';
}catch(e){out.textContent='FAIL_OBRAS '+e.message+' '+errs.join('|')}
</script></body></html>`;
const server = createServer((q, s) => { const p = new URL(q.url, 'http://x').pathname;
  if (p === '/') { s.setHeader('Content-Type', 'text/html; charset=utf-8'); return s.end(page); }
  const f = 'src' + p; if (!/^\/[\w.-]+\.(js|css)$/.test(p) || !existsSync(f)) { s.writeHead(404); return s.end(); }
  s.setHeader('Content-Type', p.endsWith('.css') ? 'text/css' : 'text/javascript'); s.end(readFileSync(f)); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const chrome = process.env.CHROME_BIN || ['google-chrome', 'chromium', 'chromium-browser'].find(b => { try { execFileSync('which', [b]); return true; } catch { return false; } });
if (!chrome) throw new Error('Falta Chromium');
const p = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--virtual-time-budget=60000', '--dump-dom', `http://127.0.0.1:${server.address().port}/`]);
let dom = ''; p.stdout.on('data', d => dom += d);
const kill = setTimeout(() => p.kill('SIGKILL'), 90000);
await new Promise(r => p.on('close', r)); clearTimeout(kill); server.close();
if (!dom.includes('<p id="r">PASS_OBRAS</p>')) { console.error(/<p id="r">([\s\S]*?)<\/p>/.exec(dom)?.[1] || dom.slice(0, 600)); process.exit(1); }
console.log('✓ Obras en Chromium: tarjetas primero, filtros conservados, regreso inmediato y fallos recuperables');
