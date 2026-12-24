import nodemailer from 'nodemailer';
import { config, mailReady } from './config.js';
import { pick } from './names.js';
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
const when = (b, lang) => `${longDate(b.date, lang)}, ${hhmm(b.start)}–${hhmm(b.start + b.duration)}`;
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
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nikanails//booking//EN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${b.id}@nikanails`, `DTSTAMP:${utc(new Date(b.created_at))}`,
    `DTSTART:${utc(toInstant(b.date, b.start, config.tz))}`,
    `DTEND:${utc(toInstant(b.date, b.start + b.duration, config.tz))}`,
    `SUMMARY:${esc(summary)}`,
    config.studio.address && `LOCATION:${esc(config.studio.address)}`,
    'END:VEVENT', 'END:VCALENDAR', GAP,
  ].filter(Boolean).map((l) => `${fold(l)}\r\n`).join('');
}

const attach = (b, summary) => [{ filename: 'booking.ics', content: ics(b, summary), contentType: 'text/calendar; charset=utf-8; method=PUBLISH' }];

const TEXTS = {
  ru: {
    owner: 'Новая запись', wishes: 'Пожелания', address: 'Адрес',
    booked: 'Вы записаны', bookedText: 'Здравствуйте! Ваша запись подтверждена.',
    change: (phone) => `Если планы изменились, ответьте на это письмо${phone ? ` или позвоните: ${phone}` : ''}.`,
    cancelled: 'Запись отменена', cancelledText: 'Здравствуйте! К сожалению, вашу запись пришлось отменить.',
    rebook: 'Выберите другое время на сайте или ответьте на это письмо.',
  },
  cs: {
    owner: 'Nová rezervace', wishes: 'Přání', address: 'Adresa',
    booked: 'Máte rezervaci', bookedText: 'Dobrý den, vaše rezervace je potvrzená.',
    change: (phone) => `Pokud se vaše plány změní, odpovězte na tento e-mail${phone ? ` nebo zavolejte: ${phone}` : ''}.`,
    cancelled: 'Rezervace zrušena', cancelledText: 'Dobrý den, vaši rezervaci jsme bohužel museli zrušit.',
    rebook: 'Vyberte si na webu jiný termín nebo odpovězte na tento e-mail.',
  },
  en: {
    owner: 'New booking', wishes: 'Requests', address: 'Address',
    booked: 'You are booked', bookedText: 'Hello! Your booking is confirmed.',
    change: (phone) => `If your plans change, reply to this email${phone ? ` or call ${phone}` : ''}.`,
    cancelled: 'Booking cancelled', cancelledText: 'Hello! Unfortunately, we had to cancel your booking.',
    rebook: 'Choose another time on the site or reply to this email.',
  },
};

export function mailOwner(b) {
  const lang = config.ownerLang, t = TEXTS[lang], service = pick(b.names, lang);
  return transport.sendMail({
    from, to: config.mail.owner,
    ...(b.email && { replyTo: b.email }),
    subject: `${t.owner}: ${b.name}, ${longDate(b.date, lang)}, ${hhmm(b.start)}`,
    text: lines(when(b, lang), service, b.price, GAP, b.name, b.phone, b.email, b.note && `\n${t.wishes}: ${b.note}`),
    attachments: attach(b, `${service}: ${b.name}`),
  });
}

export function mailClient(b) {
  const { lang } = b, t = TEXTS[lang], service = pick(b.names, lang);
  return transport.sendMail({
    from, to: b.email, replyTo: config.mail.owner,
    subject: `${t.booked}: ${longDate(b.date, lang)}, ${hhmm(b.start)}`,
    text: lines(
      t.bookedText, GAP, when(b, lang), service, b.price,
      config.studio.address && `${t.address}: ${config.studio.address}`, GAP,
      t.change(config.studio.phone), GAP, config.studio.name,
    ),
    attachments: attach(b, `${service}, ${config.studio.name}`),
  });
}

export function mailCancelled(b) {
  const { lang } = b, t = TEXTS[lang];
  return transport.sendMail({
    from, to: b.email, replyTo: config.mail.owner,
    subject: `${t.cancelled}: ${longDate(b.date, lang)}, ${hhmm(b.start)}`,
    text: lines(t.cancelledText, GAP, when(b, lang), pick(b.names, lang), GAP, t.rebook, GAP, config.studio.name),
  });
}
