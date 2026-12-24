import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { LANGS, pick } from './names.js';
import { STEP, addDays, toLocal } from './time.js';

// code переводится на язык посетителя в public/i18n.js (ключ err_<code>).
export class UserError extends Error {
  constructor(code, status = 400) { super(code); this.status = status; }
}

const STARTER_SERVICES = [
  [{ ru: 'Маникюр без покрытия', cs: 'Manikúra bez lakování', en: 'Manicure without polish' }, 60],
  [{ ru: 'Маникюр с гель-лаком', cs: 'Manikúra s gel lakem', en: 'Gel polish manicure' }, 120],
  [{ ru: 'Наращивание ногтей', cs: 'Modeláž nehtů', en: 'Nail extensions' }, 180],
  [{ ru: 'Педикюр', cs: 'Pedikúra', en: 'Pedicure' }, 90],
];

export function openStore(file, { tz, minNoticeHours, now = () => new Date() }) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, duration INTEGER NOT NULL,
      price TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS open_cells (
      date TEXT NOT NULL, minute INTEGER NOT NULL, PRIMARY KEY (date, minute)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY, date TEXT NOT NULL, start INTEGER NOT NULL, duration INTEGER NOT NULL,
      service TEXT NOT NULL, price TEXT NOT NULL,
      name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, note TEXT NOT NULL,
      cancelled INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL,
      owner_mail INTEGER NOT NULL DEFAULT 0,
      client_mail INTEGER NOT NULL DEFAULT 0,
      cancel_mail INTEGER NOT NULL DEFAULT 0,
      in_calendar INTEGER NOT NULL DEFAULT 0,
      sync_error TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY, captions TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS bookings_date ON bookings (date);
  `);

  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version < 1) {
    tx(() => {
      const add = db.prepare('INSERT INTO services (name, duration) VALUES (?, ?)');
      for (const [names, duration] of STARTER_SERVICES) add.run(names.ru, duration);
      db.exec('PRAGMA user_version = 1');
    });
  }
  if (version < 2) {
    // Вторая версия: названия на трёх языках и язык клиента.
    tx(() => {
      db.exec(`
        ALTER TABLE services ADD COLUMN names TEXT NOT NULL DEFAULT '{}';
        ALTER TABLE bookings ADD COLUMN names TEXT NOT NULL DEFAULT '{}';
        ALTER TABLE bookings ADD COLUMN lang TEXT NOT NULL DEFAULT 'ru';
      `);
      const known = Object.fromEntries(STARTER_SERVICES.map(([names]) => [names.ru, names]));
      for (const [table, column] of [['services', 'name'], ['bookings', 'service']]) {
        const set = db.prepare(`UPDATE ${table} SET names = ? WHERE id = ?`);
        for (const r of db.prepare(`SELECT id, ${column} AS name FROM ${table}`).all()) {
          set.run(JSON.stringify(known[r.name] ?? { ru: r.name }), r.id);
        }
      }
      db.exec('PRAGMA user_version = 2');
    });
  }

  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  const parse = (row) => ({ ...row, names: JSON.parse(row.names) });
  const getService = (id) => db.prepare('SELECT * FROM services WHERE id = ? AND active = 1').get(id);

  // Возвращает { "2026-12-28": [600, 630, ...] }: время, с которого услуга помещается целиком.
  function availability(serviceId) {
    const service = getService(serviceId);
    if (!service) throw new UserError('service_gone', 404);
    const from = toLocal(new Date(now().getTime() + minNoticeHours * 3600000), tz);
    const cells = db.prepare('SELECT date, minute FROM open_cells WHERE date >= ? ORDER BY date, minute').all(from.date);
    const taken = db.prepare('SELECT date, start, duration FROM bookings WHERE cancelled = 0 AND date >= ?').all(from.date);
    const free = new Set(cells.map((c) => `${c.date} ${c.minute}`));
    for (const b of taken) {
      for (let m = b.start; m < b.start + b.duration; m += STEP) free.delete(`${b.date} ${m}`);
    }
    const days = {};
    for (const { date, minute } of cells) {
      if (date === from.date && minute < from.minute) continue;
      let fits = true;
      for (let m = minute; m < minute + service.duration; m += STEP) {
        if (!free.has(`${date} ${m}`)) { fits = false; break; }
      }
      if (fits) (days[date] ??= []).push(minute);
    }
    return days;
  }

  return {
    close: () => db.close(),
    availability,
    services: () => db.prepare('SELECT id, names, duration, price FROM services WHERE active = 1 ORDER BY id').all().map(parse),

    saveService({ id, names, duration, price }) {
      const name = pick(names, LANGS[0]);
      if (id) {
        const r = db.prepare('UPDATE services SET name = ?, names = ?, duration = ?, price = ? WHERE id = ? AND active = 1')
          .run(name, JSON.stringify(names), duration, price, id);
        if (!r.changes) throw new UserError('service_gone', 404);
      } else {
        db.prepare('INSERT INTO services (name, names, duration, price) VALUES (?, ?, ?, ?)')
          .run(name, JSON.stringify(names), duration, price);
      }
    },
    removeService: (id) => db.prepare('UPDATE services SET active = 0 WHERE id = ?').run(id),

    book({ serviceId, date, start, name, phone, email, note, lang }) {
      return tx(() => {
        if (!availability(serviceId)[date]?.includes(start)) {
          throw new UserError('time_taken', 409);
        }
        const s = getService(serviceId);
        const id = randomUUID();
        db.prepare(`INSERT INTO bookings (id, date, start, duration, service, price, name, phone, email, note, created_at, names, lang)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .run(id, date, start, s.duration, s.name, s.price, name, phone, email, note, now().toISOString(), s.names, lang);
        return parse(db.prepare('SELECT * FROM bookings WHERE id = ?').get(id));
      });
    },

    cancel(id) {
      const r = db.prepare(`UPDATE bookings SET cancelled = 1, sync_error = '' WHERE id = ? AND cancelled = 0`).run(id);
      if (!r.changes) throw new UserError('already_cancelled', 404);
    },

    week(from) {
      const to = addDays(from, 6);
      return {
        open: db.prepare('SELECT date, minute FROM open_cells WHERE date BETWEEN ? AND ?').all(from, to),
        bookings: db.prepare('SELECT * FROM bookings WHERE cancelled = 0 AND date BETWEEN ? AND ? ORDER BY date, start').all(from, to).map(parse),
      };
    },
    upcoming: () => db.prepare('SELECT * FROM bookings WHERE cancelled = 0 AND date >= ? ORDER BY date, start LIMIT 200')
      .all(toLocal(now(), tz).date).map(parse),

    setCells(cells, open) {
      const q = db.prepare(open
        ? 'INSERT OR IGNORE INTO open_cells (date, minute) VALUES (?, ?)'
        : 'DELETE FROM open_cells WHERE date = ? AND minute = ?');
      tx(() => { for (const c of cells) q.run(c.date, c.minute); });
    },

    copyWeek(from, to) {
      tx(() => {
        db.prepare('DELETE FROM open_cells WHERE date BETWEEN ? AND ?').run(to, addDays(to, 6));
        const add = db.prepare('INSERT INTO open_cells (date, minute) SELECT ?, minute FROM open_cells WHERE date = ?');
        for (let i = 0; i < 7; i++) add.run(addDays(to, i), addDays(from, i));
      });
    },

    // Портфолио, новые посты первыми.
    posts: () => db.prepare('SELECT id, captions FROM posts ORDER BY created_at DESC, rowid DESC').all()
      .map((p) => ({ ...p, captions: JSON.parse(p.captions) })),
    addPost: (id, captions) => db.prepare('INSERT INTO posts (id, captions, created_at) VALUES (?, ?, ?)')
      .run(id, JSON.stringify(captions), now().toISOString()),
    editPost(id, captions) {
      const r = db.prepare('UPDATE posts SET captions = ? WHERE id = ?').run(JSON.stringify(captions), id);
      if (!r.changes) throw new UserError('post_gone', 404);
    },
    removePost: (id) => db.prepare('DELETE FROM posts WHERE id = ?').run(id).changes > 0,

    // Записи, по которым ещё могут быть неотправленные письма или события календаря.
    unsynced: () => db.prepare(`SELECT * FROM bookings WHERE date >= ? AND (
        (cancelled = 0 AND (owner_mail = 0 OR in_calendar = 0 OR (client_mail = 0 AND email <> '')))
        OR (cancelled = 1 AND (in_calendar = 1 OR (cancel_mail = 0 AND client_mail = 1)))
      ) ORDER BY created_at`).all(toLocal(now(), tz).date).map(parse),
    mark(id, field, value) {
      if (!['owner_mail', 'client_mail', 'cancel_mail', 'in_calendar', 'sync_error'].includes(field)) throw new Error(field);
      db.prepare(`UPDATE bookings SET ${field} = ? WHERE id = ?`).run(value, id);
    },
    isCancelled: (id) => Boolean(db.prepare('SELECT cancelled FROM bookings WHERE id = ?').get(id)?.cancelled),
  };
}
