// Arranque temprano (script clásico con defer, corre antes que los módulos).
(function(){
  // 1. Las fuentes ya son propias (/fonts.css, scripts/fonts/vendor.py): nada que activar aquí.
  // 2. Precargar UI solo en rutas públicas que realmente la usan.
  // El módulo continúa versionado y en el shell offline de la PWA.
  var path = location.pathname;
  if (path === '/' || path === '/catalogo' || path === '/buscar' || path === '/ranking' ||
      /^\/(?:serie|equipo)\/[\w-]+$/.test(path)) {
    var ui = document.createElement('link');
    ui.rel = 'modulepreload';
    ui.href = '/ui.js?v=62';
    document.head.appendChild(ui);
  }
  // Entrada directa a un capítulo (enlace compartido, marcador): el lector se pide ya, en paralelo con app.js.
  if (/^\/leer\//.test(path)) { var rd = document.createElement('link'); rd.rel = 'modulepreload'; rd.href = '/reader.js?v=26'; document.head.appendChild(rd); }
  // 4. Portadas diferidas: los elementos con data-bg reciben su background-image al acercarse a la pantalla
  //    (el catálogo ya no descarga decenas de portadas que nadie ve).
  (function(){
    var apply = function(el){ var u = el.getAttribute('data-bg'); el.removeAttribute('data-bg'); if (u) el.style.backgroundImage = 'url(' + JSON.stringify(u) + ')'; };
    var io = window.IntersectionObserver ? new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { io.unobserve(e.target); apply(e.target); } }); }, { rootMargin: '400px 300px' }) : null;
    var scan = function(root){ if (!root.querySelectorAll) return; if (root.hasAttribute && root.hasAttribute('data-bg')) io ? io.observe(root) : apply(root); root.querySelectorAll('[data-bg]').forEach(function(el){ io ? io.observe(el) : apply(el); }); };
    window.OBI_LAZYBG = scan;
    new MutationObserver(function(ms){ ms.forEach(function(m){ m.addedNodes.forEach(scan); }); }).observe(document.documentElement, { childList: true, subtree: true });
  })();
  // 3. En el inicio, pide home_feed ya, en paralelo con la descarga del JS, y precarga la portada destacada (LCP).
  var C = window.OBI_CONFIG; if (!C || location.pathname !== '/' || !window.fetch) return;
  // Sin cabeceras propias (apikey va en la URL) para que el navegador no haga la consulta previa OPTIONS: un viaje menos.
  var p = window.OBI_HOME = fetch(C.url + '/rest/v1/rpc/home_feed?apikey=' + encodeURIComponent(C.key))
    .then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; });
  p.then(function(d){
    if (!d || !d.series) return; var by = {}; d.series.forEach(function(s){ by[s.id] = s; });
    var f = (d.featured || []).map(function(id){ return by[id]; }).filter(function(s){ return s && !s.adult; })[0];
    if (!f) { var lc = (d.latest || []).find(function(c){ var s = by[c.series_id]; return s && !s.adult; }); f = lc && by[lc.series_id]; }
    if (!f || !f.cover_path) return; var cp = (matchMedia('(max-width: 700px)').matches && f.cover_thumb_path) || f.cover_path;
    var k = document.createElement('link'); k.rel = 'preload'; k.as = 'image'; k.setAttribute('fetchpriority', 'high');
    k.href = /^https?:/.test(cp) ? cp : C.url + '/storage/v1/object/public/obi-media/' + encodeURI(cp);
    document.head.appendChild(k);
  });
})();
