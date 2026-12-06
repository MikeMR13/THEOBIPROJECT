// Navegación única para móviles. El menú horizontal de escritorio es independiente.
// Este módulo no consulta el backend y funciona en páginas públicas y sin conexión.
export const MAIN_TABS = [
  ['/', '家', 'Inicio'],
  ['/catalogo', '目', 'Catálogo'],
  ['/biblioteca', '書', 'Biblioteca'],
  ['/buscar', '探', 'Buscar'],
  // Fase 3: con sesión abre la hoja de cuenta (el mismo menú del avatar); sin sesión lleva a Entrar.
  ['/perfil', '人', 'Cuenta']
];
export const EXTRA_TABS = [
  ['/descargas', 'Mis descargas'],
  ['/calendario', 'Calendario'],
  ['/ranking', 'Ranking'],
  ['/apoyar', '援 Apoyar']
];

// Menú de escritorio: cada opción queda marcada también en sus páginas hijas
// (una obra o sus anotaciones dentro de Catálogo, Mis descargas y listas dentro de Mi biblioteca).
const DESKTOP_SECTIONS = {
  '/catalogo': /^\/catalogo(?:\/|$)|^\/(?:serie|anotaciones|equipo)\//,
  '/biblioteca': /^\/(?:biblioteca|descargas)(?:\/|$)|^\/lista\//,
  '/calendario': /^\/(?:calendario|lanzamientos)(?:\/|$)/,
  '/ranking': /^\/ranking(?:\/|$)/,
  '/apoyar': /^\/apoyar(?:\/|$)/
};
export function isDesktopCurrent(href, path){
  if (href === '/') return path === '/';
  const rule = DESKTOP_SECTIONS[href];
  return rule ? rule.test(path) : href === path;
}

export function createMobileNavigation(){
  const tab = document.createElement('nav');
  tab.className = 'ob-tab';
  tab.setAttribute('aria-label', 'Navegación principal móvil');
  tab.innerHTML =
    MAIN_TABS.map(([path, symbol, title]) =>
      `<a href="${path}"><span aria-hidden="true">${symbol}</span>${title}</a>`).join('') +
    '<button type="button" class="ob-tab-more" aria-label="Más secciones" aria-expanded="false" aria-controls="ob-tab-panel"><span aria-hidden="true">他</span>Más</button>' +
    '<div class="ob-tab-panel" id="ob-tab-panel" role="group" aria-label="Secciones adicionales" hidden>' +
    EXTRA_TABS.map(([path,title]) =>
      `<a href="${path}"${path === '/apoyar' ? ' class="ob-sup"' : ''}>${title}</a>`).join('') +
    '</div>' +
    '<div class="ob-tab-panel ob-tab-account" id="ob-tab-account" role="group" aria-label="Tu cuenta" hidden></div>';
  return tab;
}

export function bindMobileNavigation(tab){
  const button = tab.querySelector('.ob-tab-more');
  const panel = tab.querySelector('#ob-tab-panel');
  const close = (restoreFocus = false) => {
    if (panel.hidden) return;
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus();
  };
  // Hoja de cuenta: copia el menú del avatar para que haya un solo menú que aprender.
  const accLink = tab.querySelector('a[href="/perfil"]');
  const account = tab.querySelector('#ob-tab-account');
  const closeAccount = (restoreFocus = false) => {
    if (!account || account.hidden) return;
    account.hidden = true;
    accLink?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) accLink?.focus();
  };
  const fillAccount = menu => {
    account.replaceChildren();
    for (const node of menu.children) {
      if (node.hidden) continue;
      if (node.matches('.who2')) {
        const who = document.createElement('div');
        who.className = 'ob-tab-acc-who';
        who.innerHTML = node.innerHTML;
        account.append(who);
      } else if (node.matches('a, button')) {
        const copy = node.cloneNode(true), id = node.id;
        copy.removeAttribute('id');
        // Botones con lógica propia (Salir): se delega en el original del menú del avatar.
        if (id) copy.addEventListener('click', () => { closeAccount(); document.getElementById(id)?.click(); });
        account.append(copy);
      }
    }
  };
  accLink?.addEventListener('click', e => {
    const menu = document.querySelector('#session .ob-user .ob-menu');
    if (!menu || !account) return; // sin sesión: /perfil lleva a Entrar y luego regresa aquí
    e.preventDefault(); e.stopPropagation();
    if (!account.hidden) return closeAccount();
    close();
    fillAccount(menu);
    account.hidden = false;
    accLink.setAttribute('aria-controls', 'ob-tab-account');
    accLink.setAttribute('aria-expanded', 'true');
    account.querySelector('a, button')?.focus();
  });
  account?.addEventListener('click', e => { if (e.target.closest('a')) closeAccount(); });
  const setOpen = on => {
    if (on) closeAccount();
    panel.hidden = !on;
    button.setAttribute('aria-expanded', String(on));
    if (on) panel.querySelector('a:not([hidden])')?.focus();
  };
  button.addEventListener('click', () => setOpen(panel.hidden));
  panel.addEventListener('click', e => { if (e.target.closest('a')) close(); });
  document.addEventListener('click', e => { if (!tab.contains(e.target)) { close(); closeAccount(); } });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); close(true); }
    if (e.key === 'Escape' && account && !account.hidden) { e.preventDefault(); closeAccount(true); }
  });
  addEventListener('popstate', () => { close(); closeAccount(); });
  const mark = p => {
    for(const a of tab.querySelectorAll('a')){
      const href = a.getAttribute('href');
      const current = href === '/' ? p === '/' :
        p === href || p.startsWith(href + '/') || (href === '/catalogo' && p.startsWith('/serie')) ||
        (href === '/perfil' && p.startsWith('/lector/'));
      a.classList.toggle('on', current);
      if (current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    const secondary = EXTRA_TABS.some(([href]) => p === href || p.startsWith(href+'/'));
    button.classList.toggle('on', secondary);
    if (/^\/(leer|estudio)\b/.test(p)) { close(); closeAccount(); }
  };
  return { mark, close, closeAccount, button, panel, account };
}
