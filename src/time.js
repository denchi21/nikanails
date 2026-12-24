// Дата и время хранятся так, как их показывают часы в салоне:
// date = "2026-12-28", minute = минуты от полуночи (10:30 = 630).

export const STEP = 30;

export const hhmm = (m) =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function isDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function toLocal(instant, tz) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(instant).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}

export function toInstant(date, minute, tz) {
  const wanted = Date.parse(`${date}T00:00:00Z`) + minute * 60000;
  let guess = wanted;
  // Два прохода хватает, чтобы учесть перевод часов.
  for (let i = 0; i < 2; i++) {
    const l = toLocal(new Date(guess), tz);
    guess += wanted - (Date.parse(`${l.date}T00:00:00Z`) + l.minute * 60000);
  }
  return new Date(guess);
}

const LOCALES = { ru: 'ru-RU', cs: 'cs-CZ', en: 'en-GB' };
export const longDate = (date, lang) =>
  new Intl.DateTimeFormat(LOCALES[lang], { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date(`${date}T00:00:00Z`));
