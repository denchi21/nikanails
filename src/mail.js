import nodemailer from 'nodemailer';
import { config, mailReady } from './config.js';
import { hhmm, longDate, toInstant } from './time.js';

const transport = mailReady && nodemailer.createTransport({
  host: config.mail.host,
  port: config.mail.port,
  secure: config.mail.port === 465,
  auth: { user: config.mail.user, pass: config.mail.pass },
  connectionTimeout: 15000,
  socketTimeout: 20000,
});

const from = { name: config.studio.name, address: config.mail.user };
const when = (b) => `${longDate(b.date)}, ${hhmm(b.start)}–${hhmm(b.start + b.duration)}`;
const GAP = ' '; // пустая строка; пустые поля записи пропускаются
const lines = (...xs) => xs.filter(Boolean).map((x) => (x === GAP ? '' : x)).join('\n');

const utc = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const esc = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

// Строка iCalendar не длиннее 75 байт, дальше перенос с пробелом.
function fold(line) {
  let out = '', size = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (size + n > 74) { out += '\r\n '; size = 1; }
    out += ch; size += n;
  }
  return out;
}

export function ics(b, summary) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nikanails//booking//RU', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${b.id}@nikanails`, `DTSTAMP:${utc(new Date(b.created_at))}`,
    `DTSTART:${utc(toInstant(b.date, b.start, config.tz))}`,
    `DTEND:${utc(toInstant(b.date, b.start + b.duration, config.tz))}`,
    `SUMMARY:${esc(summary)}`,
    config.studio.address && `LOCATION:${esc(config.studio.address)}`,
    'END:VEVENT', 'END:VCALENDAR', GAP,
  ].filter(Boolean).map((l) => `${fold(l)}\r\n`).join('');
}

const attach = (b, summary) => [{ filename: 'zapis.ics', content: ics(b, summary), contentType: 'text/calendar; charset=utf-8; method=PUBLISH' }];

export const mailOwner = (b) => transport.sendMail({
  from, to: config.mail.owner,
  ...(b.email && { replyTo: b.email }),
  subject: `Новая запись: ${b.name}, ${longDate(b.date)}, ${hhmm(b.start)}`,
  text: lines(when(b), b.service, b.price, GAP, b.name, b.phone, b.email, b.note && `\nПожелания: ${b.note}`),
  attachments: attach(b, `${b.service}: ${b.name}`),
});

export const mailClient = (b) => transport.sendMail({
  from, to: b.email, replyTo: config.mail.owner,
  subject: `Вы записаны: ${longDate(b.date)}, ${hhmm(b.start)}`,
  text: lines(
    'Здравствуйте! Ваша запись подтверждена.', GAP,
    when(b), b.service, b.price,
    config.studio.address && `Адрес: ${config.studio.address}`, GAP,
    `Если планы изменились, ответьте на это письмо${config.studio.phone ? ` или позвоните: ${config.studio.phone}` : ''}.`,
    GAP, config.studio.name,
  ),
  attachments: attach(b, `${b.service}, ${config.studio.name}`),
});

export const mailCancelled = (b) => transport.sendMail({
  from, to: b.email, replyTo: config.mail.owner,
  subject: `Запись отменена: ${longDate(b.date)}, ${hhmm(b.start)}`,
  text: lines(
    'Здравствуйте! К сожалению, вашу запись пришлось отменить.', GAP, when(b), b.service, GAP,
    'Выберите другое время на сайте или ответьте на это письмо.', GAP, config.studio.name,
  ),
});
