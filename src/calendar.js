import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { config } from './config.js';
import { hhmm } from './time.js';

let token = { value: '', expires: 0 };

async function accessToken() {
  if (token.expires > Date.now() + 60000) return token.value;
  const key = JSON.parse(readFileSync(config.google.keyFile, 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/calendar.events',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Google не принял ключ (${res.status})`);
  const data = await res.json();
  token = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 };
  return token.value;
}

async function call(method, path, body, okStatuses = []) {
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(config.google.calendarId)}/events${path}`;
  const res = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok && !okStatuses.includes(res.status)) {
    throw new Error(res.status === 404 || res.status === 403
      ? 'Нет доступа к календарю: проверьте ID и права сервисного аккаунта'
      : `Google Календарь ответил ошибкой ${res.status}`);
  }
}

// ID события выводится из ID записи, поэтому повторная отправка не создаёт дубль (409).
const eventId = (b) => b.id.replaceAll('-', '');

export const addEvent = (b) => call('POST', '', {
  id: eventId(b),
  summary: `${b.service}: ${b.name}`,
  description: [b.phone, b.email, b.price, b.note].filter(Boolean).join('\n'),
  location: config.studio.address || undefined,
  start: { dateTime: `${b.date}T${hhmm(b.start)}:00`, timeZone: config.tz },
  end: { dateTime: `${b.date}T${hhmm(b.start + b.duration)}:00`, timeZone: config.tz },
}, [409]);

// 404/410: событие уже удалили вручную.
export const removeEvent = (b) => call('DELETE', `/${eventId(b)}`, undefined, [404, 410]);
