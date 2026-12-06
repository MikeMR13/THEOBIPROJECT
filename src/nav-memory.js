// Memoria de navegación (auditoría de organización, Fase 1):
// 1) cada entrada del historial guarda su posición de scroll; al volver con
//    Atrás/Adelante se regresa al mismo punto (los enlaces nuevos abren arriba);
// 2) quien va a «Entrar» desde una página vuelve a esa página al iniciar sesión.
// Solo usa history.state y sessionStorage del propio navegador: sin red ni backend.
const AUTH = /^\/(?:entrar|registro|restablecer|elige-nombre)$/;
// Solo estas rutas guardan el punto de regreso; elige-nombre y restablecer no.
const REMEMBER_ON = /^\/(?:entrar|registro)$/;
const KEY = 'obi-volver';
const TTL = 30 * 60 * 1000;
const STOP_EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'];

const pathOf = to => String(to || '').split(/[?#]/)[0];

// Ruta interna segura a la que se puede regresar (nunca otro dominio ni una pantalla de acceso).
export function safeReturnPath(raw){
  if (typeof raw !== 'string' || raw.length > 300) return '';
  if (!/^\/(?!\/)[\w\-/.?=&%,~+]*$/.test(raw)) return '';
  const path = pathOf(raw);
  if (path === '/' || AUTH.test(path) || path === '/invitacion') return '';
  return raw;
}

export function createNavMemory(win = window){
  const h = win.history, doc = win.document;
  const store = () => { try { return win.sessionStorage; } catch { return null; } };
  if (h && 'scrollRestoration' in h) { try { h.scrollRestoration = 'manual'; } catch {} }

  const state = () => (h.state && typeof h.state === 'object' ? h.state : {});
  function saveScroll(){
    try {
      const y = Math.max(0, Math.round(win.scrollY || 0)), st = state();
      if (st.obiY === y) return;
      h.replaceState({ ...st, obiY: y }, '');
    } catch {}
  }
  const savedScroll = () => { const y = Number(state().obiY); return Number.isFinite(y) && y > 0 ? y : 0; };

  // Guardar al terminar de desplazarse (pocas llamadas: Safari limita replaceState).
  let timer = 0;
  win.addEventListener('scroll', () => { win.clearTimeout(timer); timer = win.setTimeout(saveScroll, 250); }, { passive: true });
  win.addEventListener('popstate', () => win.clearTimeout(timer));
  win.addEventListener('pagehide', saveScroll);

  // Restaura la posición cuando el contenido ya alcanza esa altura (las listas cargan después).
  // Se detiene si el usuario toca, desplaza o escribe, o tras 3 s.
  function restoreScroll(y, alive = () => true){
    return new Promise(resolve => {
      if (!(y > 0)) return resolve(false);
      let done = false;
      const cancel = () => stop(false);
      const stop = ok => {
        if (done) return; done = true;
        for (const e of STOP_EVENTS) win.removeEventListener(e, cancel, true);
        resolve(ok);
      };
      for (const e of STOP_EVENTS) win.addEventListener(e, cancel, { capture: true, passive: true });
      const t0 = Date.now();
      let stable = 0;
      // Termina cuando la posición se mantiene: la cabecera compacta del móvil cambia
      // de alto al desplazarse y el navegador reajusta el scroll unos píxeles.
      const step = () => {
        if (done) return;
        if (!alive()) return stop(false);
        const max = Math.max(0, doc.documentElement.scrollHeight - win.innerHeight);
        if (max >= y - 2 && Math.abs((win.scrollY || 0) - y) <= 2) { if (++stable >= 2) return stop(true); }
        else { stable = 0; win.scrollTo(0, Math.min(y, max)); }
        if (Date.now() - t0 > 3000) return stop(false);
        win.setTimeout(step, 100);
      };
      step();
    });
  }

  function remember(path){
    const p = safeReturnPath(path); const s = store();
    if (!s) return;
    try { if (p) s.setItem(KEY, JSON.stringify({ p, t: Date.now() })); else s.removeItem(KEY); } catch {}
  }
  function clearReturn(){ try { store()?.removeItem(KEY); } catch {} }
  function peekReturn(){
    try {
      const v = JSON.parse(store()?.getItem(KEY) || 'null');
      if (!v || Date.now() - Number(v.t) > TTL) return '';
      return safeReturnPath(v.p);
    } catch { return ''; }
  }
  function takeReturn(){ const p = peekReturn(); clearReturn(); return p; }

  // Llamar justo antes de cada navegación interna (go()).
  function beforeNavigate(to){
    win.clearTimeout(timer);
    saveScroll();
    const toPath = pathOf(to), from = win.location.pathname;
    if (REMEMBER_ON.test(toPath)) { if (!AUTH.test(from)) remember(from + win.location.search); }
    else if (!AUTH.test(toPath)) clearReturn(); // se abandonó el acceso o ya se usó el regreso
  }

  return { saveScroll, savedScroll, restoreScroll, beforeNavigate, peekReturn, takeReturn, clearReturn };
}
