import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const env = process.env;
const dataDir = resolve(env.DATA_DIR || 'data');
mkdirSync(dataDir, { recursive: true });

// Значение, которое создаётся один раз и хранится рядом с базой.
function persisted(name, make) {
  const file = join(dataDir, name);
  if (!existsSync(file)) writeFileSync(file, make(), { mode: 0o600 });
  return readFileSync(file, 'utf8').trim();
}

export const config = {
  dataDir,
  port: Number(env.PORT || 3000),
  trustProxy: env.TRUST_PROXY === '1',
  tz: env.STUDIO_TZ || 'Europe/Prague',
  ownerLang: ['ru', 'cs', 'en'].includes(env.OWNER_LANG) ? env.OWNER_LANG : 'ru',
  adminLink: env.SHOW_ADMIN_LINK !== '0',
  minNoticeHours: Number(env.MIN_NOTICE_HOURS || 3),
  studio: {
    name: env.STUDIO_NAME || 'Nikanails',
    address: env.STUDIO_ADDRESS || '',
    phone: env.STUDIO_PHONE || '',
  },
  generatedPassword: !env.ADMIN_PASSWORD,
  adminPassword: env.ADMIN_PASSWORD || persisted('admin-password.txt', () => randomBytes(6).toString('hex')),
  sessionSecret: persisted('session-secret.txt', () => randomBytes(32).toString('hex')),
  mail: {
    host: env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(env.SMTP_PORT || 465),
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    owner: env.OWNER_EMAIL || env.SMTP_USER || '',
  },
  google: {
    keyFile: env.GOOGLE_KEY_FILE || '',
    calendarId: env.GOOGLE_CALENDAR_ID || '',
  },
};

export const mailReady = Boolean(config.mail.user && config.mail.pass);
export const calendarReady = Boolean(config.google.keyFile && config.google.calendarId);
