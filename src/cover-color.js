// Color de la obra tomado de su portada. Se calcula en el navegador (canvas), sin servicios externos,
// y se guarda en series.theme.color, que ya usan la ficha, la biblioteca, el carnet y las colecciones.
// theme.color_source: 'auto' (se recalcula al cambiar la portada) o 'manual' (el equipo lo eligió).

export const DEFAULT_WORK_COLOR = '#f2c230';
const INK = [13, 12, 10];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
export function hslToRgb(h, s, l) {
  const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}
export const toHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
export function fromHex(hex) {
  const m = /^#?([\da-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [n >> 16, n >> 8 & 255, n & 255];
}
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

// Color dominante de una lista RGBA (Uint8ClampedArray o arreglo). Ignora transparencias, casi blancos,
// casi negros y grises; agrupa por tono y devuelve el promedio del tono con más peso.
// Si la portada es casi gris, devuelve el promedio general.
export function dominantFromPixels(data) {
  const B = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  const all = { n: 0, r: 0, g: 0, b: 0 };
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);
    all.n++; all.r += r; all.g += g; all.b += b;
    if (l < .1 || l > .92 || s < .18) continue;
    const w = s * (1 - Math.abs(l - .5) * 1.3), k = Math.floor(h * 24) % 24;
    B[k].w += w; B[k].r += r * w; B[k].g += g * w; B[k].b += b * w;
  }
  const best = B.reduce((a, b) => b.w > a.w ? b : a);
  if (best.w > 3) return toHex([best.r / best.w, best.g / best.w, best.b / best.w]);
  return all.n ? toHex([all.r / all.n, all.g / all.n, all.b / all.n]) : null;
}

// El color guardado se normaliza para que sirva de acento sobre el fondo oscuro del sitio:
// saturación moderada y claridad suficiente para texto oscuro encima (contraste ≥ 4.8 con la tinta).
export function accentFrom(hex) {
  const rgb = fromHex(hex); if (!rgb) return DEFAULT_WORK_COLOR;
  const [h, s0] = rgbToHsl(...rgb), s = clamp(s0, .4, .8);
  let L = .58, acc = hslToRgb(h, s, L);
  while (contrast(acc, INK) < 4.8 && L < .92) { L += .02; acc = hslToRgb(h, s, L); }
  return toHex(acc);
}

// Paleta para pintar la ficha a partir del color de la obra.
export function workPalette(hex) {
  const rgb = fromHex(hex) || fromHex(DEFAULT_WORK_COLOR);
  const [h, s0] = rgbToHsl(...rgb), s = clamp(s0, .25, .75);
  return {
    accent: accentFrom(hex),
    deep: toHex(hslToRgb(h, s * .7, .17)),
    deeper: toHex(hslToRgb(h, s * .5, .1)),
    line: toHex(hslToRgb(h, s * .5, .3)),
    soft: toHex(hslToRgb(h, .35, .8))
  };
}

// En el navegador: reduce la imagen a 36×36 y calcula su color. null si no se puede leer.
export function colorFromImage(src) {
  return new Promise(resolve => {
    if (!src || typeof Image === 'undefined') return resolve(null);
    const im = new Image();
    im.crossOrigin = 'anonymous'; im.decoding = 'async';
    im.onload = () => {
      try {
        const N = 36, cv = document.createElement('canvas'); cv.width = cv.height = N;
        const g = cv.getContext('2d', { willReadFrequently: true });
        g.drawImage(im, 0, 0, N, N);
        const hex = dominantFromPixels(g.getImageData(0, 0, N, N).data);
        resolve(hex ? accentFrom(hex) : null);
      } catch { resolve(null); } // imagen sin permiso de lectura (CORS): se conserva el color actual
    };
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

// Guarda el color sin pisar el resto de series.theme (avisos, SEO…): lee, mezcla y escribe,
// siempre restringido por obra y equipo.
export async function saveWorkColor({ sb, seriesId, teamId, color, source = 'auto' }) {
  if (!fromHex(color)) throw new Error('Color no válido');
  if (!['auto', 'manual'].includes(source)) throw new Error('Origen de color no válido');
  const { data: cur, error: e1 } = await sb.from('series').select('theme').eq('id', seriesId).eq('team_id', teamId).maybeSingle();
  if (e1) throw e1;
  if (!cur) throw new Error('No se encontró la obra o no tienes permiso');
  const theme = { ...(cur.theme || {}), color: color.toLowerCase(), color_source: source };
  const { data, error } = await sb.from('series').update({ theme }).eq('id', seriesId).eq('team_id', teamId).select('id,theme').maybeSingle();
  if (error) throw error;
  if (!data?.id) throw new Error('El color no se guardó (comprueba los permisos del equipo)');
  return data.theme;
}

// ¿Se debe recalcular al cambiar la portada? Sí, salvo que el equipo lo haya elegido a mano.
export const followsCover = theme => (theme?.color_source || 'auto') !== 'manual';
