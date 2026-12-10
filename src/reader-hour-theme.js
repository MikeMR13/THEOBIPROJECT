// Tema «Automático por hora» (opción 7): usa los temas que ya existen según la hora del dispositivo.
// Claro de 7:00 a 18:59 · Sepia de 19:00 a 21:59 · Noche cálida de 22:00 a 6:59.
export const HOUR_THEME = 'hora';
export const HOUR_THEME_LABEL = 'Automático por hora';
export const HOUR_THEME_SLOTS = Object.freeze([
  Object.freeze({ from: 7, to: 19, theme: 'claro', label: 'Día' }),
  Object.freeze({ from: 19, to: 22, theme: 'sepia', label: 'Tarde' }),
  Object.freeze({ from: 22, to: 7, theme: 'noche', label: 'Noche' })
]);

export function themeForHour(hour) {
  const h = ((Math.floor(Number(hour)) % 24) + 24) % 24;
  return HOUR_THEME_SLOTS.find(s => s.from < s.to ? h >= s.from && h < s.to : h >= s.from || h < s.to)?.theme || 'claro';
}

// Tema real que se pinta: el elegido, o el que toca a esta hora si es «Automático por hora».
export const resolveReaderTheme = (pref, now = new Date()) => pref === HOUR_THEME ? themeForHour(now.getHours()) : pref;

// Milisegundos hasta el próximo cambio de franja (para programar el siguiente repintado).
export function msToNextSlot(now = new Date()) {
  const h = now.getHours(), next = HOUR_THEME_SLOTS.map(s => s.from).map(f => (f - h + 24) % 24 || 24).sort((a, b) => a - b)[0];
  const at = new Date(now); at.setHours(h + next, 0, 0, 0);
  return Math.max(1000, at - now);
}
