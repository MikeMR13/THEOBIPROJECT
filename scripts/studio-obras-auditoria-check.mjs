import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selectStudioWorks,workStats,importWorkUrl,normalizeWorkText} from '../src/studio-works-utils.js';
import {optimizeStudioCover} from '../src/studio-cover-image.js';
const read=p=>readFileSync(p,'utf8');
const now=Date.parse('2026-10-29T12:00:00Z');
const works=[
{id:'a',slug:'noche',title:'La Noche',translation_status:'active',published:true,cover_path:'covers/a.jpg',views:100,volumes:[{id:'v1',deleted_at:null},{id:'v2',deleted_at:'2026-10-01'}]},
{id:'b',slug:'suenos',title:'Sueños',translation_status:'completed',published:false,cover_path:null,views:14,volumes:[]},
{id:'c',slug:'luz',title:'La luz',translation_status:'paused',published:true,cover_path:'covers/c.png',views:50,volumes:[]}
];
const chapters=[
{series_id:'a',status:'published',publish_at:'2026-10-20T10:00:00Z',updated_at:'2026-10-20T10:00:00Z'},
{series_id:'a',status:'draft',stage:'correccion',updated_at:'2026-10-28T10:00:00Z'},
{series_id:'b',status:'draft',stage:'traduciendo',updated_at:'2026-10-26T10:00:00Z'},
{series_id:'c',status:'published',publish_at:'2026-10-01T10:00:00Z',updated_at:'2026-10-01T10:00:00Z'}];
const schedules=[{series_id:'c',at:'2026-10-31T09:00:00Z'},{series_id:'a',at:'2026-11-03T09:00:00Z'}];
assert.equal(workStats(works[0],chapters,schedules,now).volumes,1,'No contar volúmenes enviados a papelera');
assert.equal(workStats(works[0],chapters,schedules,now).correction,1);
assert.equal(workStats({...works[2],id:'sin-capitulos'},[],[],now).attention,true,'Una obra sin capítulos debe aparecer entre las pendientes');
assert.equal(normalizeWorkText('SÚEÑOS'),'suenos');
const ids=o=>selectStudioWorks(works,chapters,schedules,o,now).map(r=>r.work.id).join(',');
assert.equal(ids({q:'suenos'}),'b','Buscar sin acentos');
assert.equal(ids({status:'completed'}),'b','Filtrar estado de traducción');
assert.equal(ids({visibility:'private'}),'b','Filtrar privacidad separado de traducción');
assert.equal(ids({attention:true}),'a,b','Señalar correcciones, borradores y obras privadas');
assert.equal(ids({sort:'views'}),'a,c,b','Ordenar lecturas');
assert.equal(ids({sort:'upcoming'}),'c,a,b','Los sin lanzamiento futuro van al final');
assert.equal(ids({sort:'activity'}),'a,b,c');
assert.equal(importWorkUrl('id con espacios'),'/estudio/importar?obra=id%20con%20espacios');
const file={type:'image/jpeg',size:1024};
assert.equal(await optimizeStudioCover(file),file,'Sin API de imagen, conservar archivo original');
const st=read('src/studio.js')+read('src/studio-new-work.js')+read('src/studio-team-base.js'),imp=read('src/studio-importer.js'),css=read('src/studio.css')+'\n'+read('src/studio-obras.css');
const pub=read('src/studio-series-publication.js'),cover=read('src/series-cover-editor.js'),view=read('src/studio-works-view.js');
const requires=(source,checks,name)=>checks.forEach(s=>assert(source.includes(s),name+': '+s));
requires(st,[
"import { selectStudioWorks, importWorkUrl }",
"selectStudioWorks(list, chs, sched, { ...state, prelaunchIds })",




"bounded(readPages((from, to) => sb.from('volumes')",
"select('id,series_id,deleted_at').in('series_id', ids)",
"cover_thumb_path",




"aria-hidden=\"true\"",
">Anunciar</a>",
"optimizeStudioCover(file)",
"uploadSeriesCover({"
],'Estudio');
requires(view,["qs('q').oninput","qs('att').onchange","'obi-studio-works-view'",
"w.cover_thumb_path || w.cover_path","s2-more","s2-work-alert"],'Vistas extraídas');
assert(st.includes('data-view="${state.view}"'),'La vista actual debe aparecer en el contenedor de Obras');
assert(st.includes('data-shift') && st.includes("data-dir='up'") && st.includes("data-dir='down'"),
  'No eliminar las acciones de teclado para reordenación');
requires(imp,[
"new URLSearchParams(location.search).get('obra')",
"const contextualWork = () => works.find(w => w.id === contextualId) || null;",
"const target = contextualWork() || guess",
"D.vnum = importedVolumeNumber({ filename: f.name, title: P.title, metadataIndex: P.meta.index, fallback: nextVol(target) })"
],'Importador contextual');
requires(pub,[
"const initial =",
"const changed =",
"save.disabled = invalid || !changed",
"vol.onchange = update",
"date.oninput = update"
],'Publicación segura');
requires(css,[
".s2-worktools",
".s2-works[data-view=table]",
"@media(max-width:700px)",
".s2 .wk-tr",
"grid-template-areas:",
".wk-row-more"
],'Estilos');
assert(cover.includes('optimizeStudioCover(file)'),'La portada principal se convierte en navegador');
assert(cover.includes('await saveSeriesCover({sb,teamId,seriesId,path})'),'Nueva obra comprueba que la portada quedó asociada a la ficha');
assert(st.includes('seriesId:created.id, file:cover'),'Nueva obra comparte el guardado verificado de portadas');
assert(st.includes('href="${esc(importWorkUrl(s.id))}"'),'La ficha debe interpolar el enlace al importador de volumen');
assert(!st.includes(`href="\${importWorkUrl(s.id)}"`),'El enlace no debe ser texto literal dentro de comillas simples');
assert(st.includes('await saveWorkWithRelations(sb, s.id, T.team.id, patch)'), 'Editar datos debe guardar y verificar las relaciones con el servidor');
assert(read('src/studio-related-works.js').includes('if (!saved?.id) throw new Error'), 'El guardado debe detectar actualizaciones sin permisos');
assert(read('src/studio-related-works.js').includes('if (!verified?.id || !sameRelatedWorks'), 'Las relaciones deben releerse de la base antes de confirmar');
assert(st.includes('/studio-obras.css?v=7'),'CSS Obras debe cargarse de forma versionada');
assert(read('src/app.js').includes("/studio.js?v=64"));
assert(read('src/index.html').includes('/app.js?v=56'));
// Contrato: los paneles nunca confunden respuestas omitidas con 0 obras/erratas.
const studioSource=read('src/studio.js'), baseSource=read('src/studio-team-base.js'), appSource=read('src/app.js');
assert.match(baseSource, /if \(error\) throw new Error\('No se pudieron recuperar las obras:/,
  'Un error al consultar series no equivale a una estantería vacía');
assert.match(studioSource, /if \(error\) throw new Error\('No se pudieron verificar los equipos:/,
  'Una membresía no comprobada no concede acceso a Studio');
assert.match(studioSource, /const \[\{ data, error \}, \{ data: rr \}, \{ data: tt \}\] = await Promise\.all/,
  'Los permisos y los detalles auxiliares deben comenzar juntos');
assert.match(studioSource, /if \(error\) throw new Error\('No se pudieron verificar los permisos/,
  'Un error de permisos nunca debe convertirse en permisos concedidos');
assert.match(studioSource, /if \(!live\(\)\) return;/,
  'Los resultados atrasados deben descartarse al cambiar de ruta, equipo o cuenta');
assert.match(studioSource, /const viewsRequest = Promise\.resolve\(sb\.rpc\('team_views'/,
  'Las estadísticas deben consultarse independientemente del primer dibujo');
assert.match(studioSource, /void viewsRequest\.then\(/,
  'Las vistas tardías deben hidratar solo su propio panel');
assert.match(baseSource, /bounded\(readPages\(\(from, to\) => sb\.from\('volumes'\)/,
  'Los volúmenes deben paginarse para evitar conteos anidados o truncamiento');
assert.match(baseSource, /select\('id,series_id,deleted_at'\)\.in\('series_id', ids\)/,
  'Solo consultar identificadores de volúmenes necesarios para los conteos');
assert.doesNotMatch(baseSource, /theme,volumes\(id,deleted_at\)/,
  'Nunca volver a incluir volúmenes anidados en la consulta de series de Estudio');
assert.match(studioSource, /refreshWorks = bindStudioWorksControls\(/);
assert.match(view, /return renderResults;/, 'Los filtros deben conservarse al actualizar métricas de preestreno');
assert.match(studioSource, /No se pudieron recuperar los volúmenes|No se pudieron recuperar la ficha/,
  'La ficha debe exponer errores recuperables');
assert.match(appSource, /const studioRoute = async run =>/);
assert.match(appSource, /studio-route-retry/, 'Todas las rutas de Estudio deben ofrecer reintento');
assert.doesNotMatch(studioSource, /\bawait\s+sb\.rpc\('team_views'/,
  'La vista principal no puede esperar los agregados de visualizaciones');

// WebP al subir también en galería, banner del equipo e ilustraciones importadas (sin servicios de pago).
const coverSrc=read('src/studio-cover-image.js');
requires(coverSrc,['minSaving','reencodeWebp',"file.size*(1-minSaving)"],'Optimización WebP');
requires(st,["optimizeStudioCover(f0, 2000, 2800, { quality: .88, minSaving: .2, reencodeWebp: false })",
  "if (kind === 'banner') file = await optimizeStudioCover(file, 2400, 2400"],'WebP galería y banner');
requires(imp,["import { optimizeStudioCover } from './studio-cover-image.js?v=1';",
  "optimizeStudioCover(new Blob([im.blob], { type: type0 }), 2000, 2800"],'WebP ilustraciones importadas');
assert(!/if \(kind === 'logo'\)[^\n]*optimizeStudioCover/.test(st),'El logo se sube sin recomprimir');

console.log('✓ Auditoría Estudio Obras: filtros, permisos, móvil, importación, publicación y rendimiento');
