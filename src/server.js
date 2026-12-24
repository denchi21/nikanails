import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calendarReady, config, mailReady } from './config.js';
import * as calendar from './calendar.js';
import * as mail from './mail.js';
import { LANGS } from './names.js';
import { MAX_UPLOAD, openPhotos } from './photos.js';
import { UserError, openStore } from './store.js';
import { createSync } from './sync.js';
import { STEP, isDate, toLocal } from './time.js';

const store = openStore(join(config.dataDir, 'nikanails.db'), config);
const photos = openPhotos(config.dataDir);
const sync = createSync({ store, mail: mailReady && mail, calendar: calendarReady && calendar });
sync();
setInterval(sync, 5 * 60000).unref();

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
};

// --- вход в админку ---

const SESSION_DAYS = 30;
const sign = (s) => createHmac('sha256', `${config.sessionSecret}:${config.adminPassword}`).update(s).digest('hex');
const digest = (s) => createHash('sha256').update(s).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

function isAdmin(req) {
  const value = /(?:^|;\s*)session=(\d+)\.([0-9a-f]{64})/.exec(req.headers.cookie || '');
  return Boolean(value && Number(value[1]) > Date.now() && same(value[2], sign(value[1])));
}

const clientIp = (req) =>
  (config.trustProxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;

function sessionCookie(req, value, maxAge) {
  const secure = config.trustProxy && req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

// --- ограничение частоты ---

function limiter(max, windowMs) {
  const hits = new Map();
  setInterval(() => {
    for (const [k, v] of hits) if (v.until < Date.now()) hits.delete(k);
  }, windowMs).unref();
  return {
    blocked: (key) => { const h = hits.get(key); return Boolean(h && h.until > Date.now() && h.n >= max); },
    hit(key) {
      const h = hits.get(key);
      if (h && h.until > Date.now()) h.n++; else hits.set(key, { n: 1, until: Date.now() + windowMs });
    },
  };
}
const logins = limiter(8, 15 * 60000);
const bookings = limiter(6, 60 * 60000);

// --- проверка ввода ---

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const oneLine = (v, max) => text(v, max).replace(/\s+/g, ' ');
const needDate = (v) => { if (!isDate(v)) throw new UserError('bad_request'); return v; };

function cellList(v) {
  const ok = Array.isArray(v) && v.length <= 7 * 48 && v.every((c) => c && isDate(c.date)
    && Number.isInteger(c.minute) && c.minute >= 0 && c.minute < 1440 && c.minute % STEP === 0);
  if (!ok) throw new UserError('bad_request');
  return v;
}

async function readJson(req, limit) {
  // Требование JSON вместе с SameSite не даёт чужому сайту отправить форму от имени админа.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new UserError('bad_request', 415);
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    if ((size += c.length) > limit) throw new UserError('too_big', 413);
    chunks.push(c);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new UserError('bad_request'); }
  if (!body || typeof body !== 'object') throw new UserError('bad_request');
  return body;
}

// --- маршруты ---

const captions = (body) => Object.fromEntries(LANGS.map((l) => [l, oneLine(body[`caption_${l}`], 200)]));

const publicRoutes = {
  'GET /api/info': () => ({ studio: config.studio, adminLink: config.adminLink, services: store.services(), posts: store.posts(), today: toLocal(new Date(), config.tz).date }),
  'GET /api/availability': ({ query }) => store.availability(Number(query.get('service'))),

  'POST /api/book': ({ req, body }) => {
    const ip = clientIp(req);
    if (bookings.blocked(ip)) throw new UserError('many_bookings', 429);
    if (body.website) throw new UserError('bad_request'); // скрытое поле заполняют только боты
    const data = {
      serviceId: Number(body.serviceId), date: needDate(body.date), start: Number(body.start),
      name: oneLine(body.name, 80), phone: oneLine(body.phone, 40), email: oneLine(body.email, 120), note: text(body.note, 500),
      lang: LANGS.includes(body.lang) ? body.lang : config.ownerLang,
    };
    if (!data.name) throw new UserError('name');
    if (data.phone.replace(/\D/g, '').length < 6) throw new UserError('phone');
    if (data.email && !/^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"()]+$/.test(data.email)) throw new UserError('email');
    const b = store.book(data);
    bookings.hit(ip);
    sync();
    return { date: b.date, start: b.start, duration: b.duration, names: b.names, emailed: Boolean(mailReady && b.email) };
  },

  'POST /api/login': ({ req, res, body }) => {
    const ip = clientIp(req);
    if (logins.blocked(ip)) throw new UserError('many_logins', 429);
    if (!same(text(body.password, 200), config.adminPassword)) {
      logins.hit(ip);
      throw new UserError('password', 401);
    }
    const until = String(Date.now() + SESSION_DAYS * 86400000);
    res.setHeader('set-cookie', sessionCookie(req, `${until}.${sign(until)}`, SESSION_DAYS * 86400));
    return {};
  },
  'POST /api/logout': ({ req, res }) => { res.setHeader('set-cookie', sessionCookie(req, '', 0)); return {}; },
};

const adminRoutes = {
  'GET /api/admin/state': ({ query }) => ({
    ...store.week(needDate(query.get('from'))),
    upcoming: store.upcoming(), services: store.services(), posts: store.posts(), studio: config.studio,
    now: toLocal(new Date(), config.tz), mailReady, calendarReady, ownerEmail: config.mail.owner,
  }),
  'POST /api/admin/cells': ({ body }) => { store.setCells(cellList(body.cells), body.open === true); return {}; },
  'POST /api/admin/copy-week': ({ body }) => { store.copyWeek(needDate(body.from), needDate(body.to)); return {}; },
  'POST /api/admin/cancel': ({ body }) => { store.cancel(text(body.id, 40)); sync(); return {}; },
  'POST /api/admin/service': ({ body }) => {
    const s = {
      id: Number(body.id) || 0,
      names: Object.fromEntries(LANGS.map((l) => [l, oneLine(body[`name_${l}`], 80)])),
      duration: Number(body.duration), price: oneLine(body.price, 40),
    };
    if (!LANGS.some((l) => s.names[l])) throw new UserError('service_name');
    if (!Number.isInteger(s.duration) || s.duration < STEP || s.duration > 600 || s.duration % STEP) {
      throw new UserError('service_duration');
    }
    store.saveService(s);
    return {};
  },
  'POST /api/admin/post': async ({ body }) => {
    if (body.id) { store.editPost(text(body.id, 40), captions(body)); return {}; }
    const id = typeof body.photo === 'string' && await photos.save(body.photo);
    if (!id) throw new UserError('photo');
    try { store.addPost(id, captions(body)); } catch (e) { await photos.remove(id); throw e; }
    return {};
  },
  'POST /api/admin/post-remove': async ({ body }) => {
    const id = text(body.id, 40);
    if (store.removePost(id)) await photos.remove(id);
    return {};
  },
  'POST /api/admin/service-remove': ({ body }) => { store.removeService(Number(body.id)); return {}; },
};

async function servePhoto(res, path) {
  const id = /^\/photos\/([0-9a-f-]{36})\.jpg$/.exec(path)?.[1];
  if (!id) return false;
  let data;
  try { data = await photos.read(id); } catch { return false; }
  res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' });
  res.end(data);
  return true;
}

// Страницы читаются один раз при запуске. Если обновить файлы и не перезапустить сайт,
// он целиком работает на прежней версии, а не смешивает новые страницы со старым сервером.
const files = new Map(readdirSync(publicDir, { recursive: true })
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => Object.hasOwn(TYPES, extname(f)))
  .map((f) => [f, readFileSync(join(publicDir, f))]));

function serveFile(res, path) {
  const file = path === '/' ? 'index.html' : path === '/admin' ? 'admin.html' : path.slice(1);
  const data = files.get(file);
  if (!data) return false;
  const ext = extname(file);
  res.setHeader('content-type', TYPES[ext]);
  res.setHeader('cache-control', ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache');
  res.end(data);
  return true;
}

const server = createServer(async (req, res) => {
  res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'same-origin');
  const json = (status, value) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(value));
  };
  try {
    const url = new URL(req.url, 'http://localhost');
    const key = `${req.method} ${url.pathname}`;
    const isAdminRoute = Object.hasOwn(adminRoutes, key);
    if (isAdminRoute && !isAdmin(req)) throw new UserError('login', 401);
    const route = isAdminRoute ? adminRoutes[key] : Object.hasOwn(publicRoutes, key) && publicRoutes[key];
    if (route) {
      const body = req.method === 'POST' ? await readJson(req, key === 'POST /api/admin/post' ? MAX_UPLOAD : 65536) : null;
      return json(200, await route({ req, res, body, query: url.searchParams }));
    }
    if (req.method === 'GET' && (await servePhoto(res, url.pathname) || serveFile(res, url.pathname))) return;
    json(404, { error: 'not_found' });
  } catch (e) {
    if (!(e instanceof UserError)) console.error(e);
    if (!res.headersSent) json(e.status || 500, { error: e instanceof UserError ? e.message : 'server' });
  }
});

server.listen(config.port, () => {
  console.log(`Сайт:    http://localhost:${config.port}`);
  console.log(`Админка: http://localhost:${config.port}/admin`);
  if (config.generatedPassword) console.log(`Пароль админки: ${config.adminPassword}`);
  if (!mailReady) console.log('Почта не настроена: заполните SMTP_USER и SMTP_PASS в .env');
  if (!calendarReady) console.log('Календарь не настроен: заполните GOOGLE_KEY_FILE и GOOGLE_CALENDAR_ID в .env');
});
