// QA del temporizador para dormir de «Escuchar» en Chromium con voz simulada: sin red ni audio.
// Cubre: ciclo de opciones, pausa por minutos (reloj real), pausa al terminar el capítulo
// (normal y lectura continua), retomar en el fragmento correcto y soltar la pantalla encendida.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
const tts = readFileSync('src/tts.js', 'utf8');
const reader = readFileSync('src/reader.js', 'utf8');
assert(/sleep: \(\) => \{ clearTimeout\(wlT\); wl\?\.release\(\); \}/.test(reader), 'El lector debe soltar el Wake Lock cuando el temporizador pausa');
assert(tts.includes("const SLEEP_STEPS = [0, 15, 30, 60, 'chapter'];"), 'Opciones del temporizador');
assert(!/localStorage\.setItem\([^)]*sleep/i.test(tts), 'El temporizador no debe guardarse entre sesiones');
assert(!tts.includes('⏾'), 'Sin el símbolo Unicode de dormir (falta en muchas fuentes)');

function fixture() {
  const q = document.getElementById('qa');
  const synth = { calls: [], cancelled: 0,
    getVoices() { return [{ voiceURI: 'es-mx', name: 'Español México', lang: 'es-MX', localService: true }]; },
    addEventListener() {}, speak(u) { this.calls.push(u); this.last = u; }, cancel() { this.cancelled++; } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: function (t) { this.text = t; }, configurable: true });
  let skew = 0; const realNow = Date.now.bind(Date); Date.now = () => realNow() + skew;
  const check = (v, m) => { if (!v) throw Error(m); };
  const delay = ms => new Promise(r => setTimeout(r, ms));
  const art = id => '<article class="rd-ch" data-ch="' + id + '"><header class="rd-head"><h2>Título ' + id + '</h2></header><div class="rd-body"><p data-b="0">Uno ' + id + '.</p><p data-b="1">Dos ' + id + '.</p></div></article>';
  const page = (...ids) => '<section class="rd"><nav class="rd-bar"><a class="rd-back">Novela</a><div class="rd-tools"><span class="rd-wide"></span><details><summary>⋯</summary><div class="rd-more-m"></div></details></div></nav><div id="rd-flow">' + ids.map(art).join('') + '</div></section>';
  const app = document.getElementById('app');
  let continuous = false, navCount = 0, slept = 0;
  window.__obiReaderTTS = {
    info(id) {
      if (id !== 'ch1' && id !== 'ch2') return null;
      return { id, slug: 'demo', user: 'u', num: id === 'ch1' ? 1 : 2, continuous: continuous ? 'all' : 'off', autonext: true, seconds: 1,
        canContinue: id === 'ch1' && continuous, next: id === 'ch1' ? { id: 'ch2', num: 2, vol: 1 } : null };
    },
    nextChapter(id, num) {
      if (id !== 'ch1' || num !== 2) return false;
      navCount++; history.pushState({}, '', '/leer/demo/2');
      app.innerHTML = '<p>Cargando…</p>'; setTimeout(() => { app.innerHTML = page('ch2'); }, 20); return true;
    },
    sleep() { slept++; }
  };
  const btn = () => document.querySelector('[data-t="sleep"]');
  const status = () => document.querySelector('.tts-status').textContent;
  const toggle = () => document.querySelector('[data-t="toggle"]').textContent;
  async function run() {
    try {
      history.replaceState({}, '', '/leer/demo/1'); app.innerHTML = page('ch1');
      await delay(80);
      app.querySelector('[data-tts]').click(); await delay(40);
      check(synth.last?.text === 'Título ch1', 'Empieza a leer');
      check(btn() && btn().getAttribute('aria-pressed') === 'false', 'Botón del temporizador apagado al abrir');
      check(btn().querySelector('svg'), 'El botón usa un ícono SVG');
      // 1) Ciclo de opciones.
      const seen = [];
      for (let i = 0; i < 5; i++) { btn().click(); seen.push(btn().getAttribute('aria-label')); }
      check(/15 minutos/.test(seen[0]) && /30 minutos/.test(seen[1]) && /60 minutos/.test(seen[2]) && /terminar el capítulo/.test(seen[3]) && /apagado/.test(seen[4]), 'Ciclo 15 → 30 → 60 → capítulo → apagado: ' + seen.join(' | '));
      check(btn().getAttribute('aria-pressed') === 'false', 'Apagado al completar el ciclo');
      // 2) Pausa por minutos con reloj real (la pestaña pudo dormir: se compara contra la hora).
      btn().click();
      check(btn().textContent.includes('15 min'), 'Muestra los minutos que quedan');
      synth.last.onend(); check(synth.last.text === 'Uno ch1.', 'Sigue leyendo antes de cumplirse');
      skew = 15 * 60000 + 1000;
      const calls = synth.calls.length;
      synth.last.onend();
      check(synth.calls.length === calls, 'No empieza otro fragmento al cumplirse el tiempo');
      check(toggle() === 'Reanudar' && /Que descanses/.test(status()), 'Queda en pausa con aviso: ' + status());
      check(slept === 1, 'Pide al lector soltar la pantalla encendida');
      check(btn().getAttribute('aria-pressed') === 'false', 'El temporizador se apaga tras usarse');
      document.querySelector('[data-t="toggle"]').click();
      check(synth.last.text === 'Dos ch1.', 'Retoma en el fragmento siguiente, sin repetir: ' + synth.last.text);
      // 3) Al terminar el capítulo (lectura por capítulo).
      for (let i = 0; i < 4; i++) btn().click();
      check(/terminar el capítulo/.test(btn().getAttribute('aria-label')), 'Modo fin de capítulo');
      synth.last.onend(); await delay(1300);
      check(navCount === 0 && toggle() === 'Reanudar' && /capítulo terminado/.test(status()), 'Pausa al terminar el capítulo sin pasar al siguiente');
      check(slept === 2, 'También suelta la pantalla al terminar el capítulo');
      document.querySelector('[data-t="toggle"]').click(); await delay(1300);
      check(navCount === 1, 'Al reanudar sigue con el capítulo siguiente');
      await delay(150);
      check(synth.last.text === 'Título ch2', 'Lee el capítulo 2: ' + synth.last.text);
      document.querySelector('[data-t="close"]').click();
      // 4) Lectura continua: pausa justo al cruzar al capítulo siguiente en la misma página.
      continuous = true; skew = 0; localStorage.clear(); history.replaceState({}, '', '/leer/demo/1'); app.innerHTML = page('ch1', 'ch2');
      await delay(80);
      app.querySelector('[data-tts]').click(); await delay(40);
      for (let i = 0; i < 4; i++) btn().click();
      synth.last.onend(); synth.last.onend();
      check(synth.last.text === 'Dos ch1.', 'Termina el último fragmento del capítulo 1');
      synth.last.onend();
      check(toggle() === 'Reanudar' && /capítulo terminado/.test(status()), 'Pausa al cruzar al capítulo 2 en lectura continua');
      check(document.querySelector('.tts-on')?.textContent === 'Título ch2', 'Queda marcado el inicio del capítulo 2');
      document.querySelector('[data-t="toggle"]').click();
      check(synth.last.text === 'Título ch2', 'Retoma en el inicio del capítulo 2');
      // 5) Cerrar apaga el temporizador.
      btn().click(); document.querySelector('[data-t="close"]').click();
      app.querySelector('[data-tts]').click(); await delay(40);
      check(btn().getAttribute('aria-pressed') === 'false', 'Cerrar y volver a abrir deja el temporizador apagado');
      q.dataset.status = 'pass'; q.textContent = 'PASS: ciclo, minutos, fin de capítulo, lectura continua, retomar y pantalla';
    } catch (e) { q.dataset.status = 'fail'; q.textContent = String(e.stack || e); }
  }
  setTimeout(run, 20);
}
const html = '<!doctype html><html lang="es"><body><main id="app"></main><output id="qa" data-status="running">RUNNING</output><script>(' + fixture.toString() + ')()</script><script>' + tts.replace(/<\/script/gi, '<\\/script') + '</script></body></html>';
const server = createServer((req, res) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); });
const bin = process.env.QA_CHROME || ['chromium', 'google-chrome', 'google-chrome-stable', 'chromium-browser'].map(n => { try { return execFileSync('which', [n], { encoding: 'utf8' }).trim(); } catch { return ''; } }).find(Boolean);
assert(bin, 'No está instalado Chromium');
try {
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  const p = spawn(bin, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--disable-background-networking', '--virtual-time-budget=19000', '--dump-dom', 'http://127.0.0.1:' + server.address().port], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', err = '';
  p.stdout.on('data', d => out += String(d).slice(0, 250000)); p.stderr.on('data', d => err += String(d).slice(0, 12000));
  const exit = await new Promise((ok, fail) => { const t = setTimeout(() => { p.kill('SIGKILL'); fail(Error('Chromium timeout')); }, 55000); p.once('error', e => { clearTimeout(t); fail(e); }); p.once('close', c => { clearTimeout(t); ok(c); }); });
  assert.equal(exit, 0, err.slice(-700));
  const m = out.match(/<output id="qa" data-status="(pass|fail)">([\s\S]*?)<\/output>/);
  assert(m, 'No hay resultado del navegador');
  assert.equal(m[1], 'pass', m[2]); console.log('QA temporizador TTS: ' + m[2]);
} finally { await new Promise(ok => server.close(ok)); }
