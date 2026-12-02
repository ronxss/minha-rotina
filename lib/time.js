export const TZ = 'America/Sao_Paulo';
const pad = n => String(n).padStart(2, '0');

/** Data e hora "de parede" em São Paulo (Uberlândia usa o mesmo fuso). */
export function nowLocal(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' })
    .formatToParts(d).map(x => [x.type, x.value]));
  const hour = p.hour === '24' ? '00' : p.hour;
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${hour}:${p.minute}`, y: +p.year, m: +p.month, d: +p.day, h: +hour, mi: +p.minute, wd };
}
export const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
export { pad };
