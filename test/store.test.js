import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { openStore } from '../src/store.js';
import { createSync } from '../src/sync.js';
import { toInstant, toLocal } from '../src/time.js';

const tz = 'Europe/Berlin';
const D = '2026-12-28';
const cells = (from, to, date = D) => Array.from({ length: (to - from) / 30 }, (_, i) => ({ date, minute: from + i * 30 }));
const client = { name: 'Анна', phone: '+49 170 0000000', email: 'a@example.com', note: '', lang: 'cs' };

function setup(now = '2026-12-27T08:00:00Z') {
  const store = openStore(':memory:', { tz, minNoticeHours: 3, now: () => new Date(now) });
  store.saveService({ names: { ru: 'Тест' }, duration: 90, price: '40 €' });
  return { store, id: store.services().at(-1).id };
}

test('показывается только время, куда услуга помещается целиком', () => {
  const { store, id } = setup();
  assert.deepEqual(store.availability(id), {});
  store.setCells(cells(600, 780), true); // 10:00–13:00
  assert.deepEqual(store.availability(id)[D], [600, 630, 660, 690]);
  store.setCells([{ date: D, minute: 660 }], false);
  assert.deepEqual(store.availability(id), { [D]: [690] });
});

test('одно время нельзя занять дважды, отмена его возвращает', () => {
  const { store, id } = setup();
  store.setCells(cells(600, 780), true);
  const b = store.book({ ...client, serviceId: id, date: D, start: 630 });
  assert.throws(() => store.book({ ...client, serviceId: id, date: D, start: 660 }), /time_taken/);
  assert.deepEqual(store.availability(id), {});
  store.cancel(b.id);
  assert.equal(store.availability(id)[D].length, 4);
});

test('время ближе трёх часов закрыто', () => {
  const { store, id } = setup('2026-12-28T07:10:00Z'); // 08:10 в Берлине
  store.setCells(cells(600, 840), true);
  assert.deepEqual(store.availability(id)[D], [690, 720, 750]);
});

test('копирование недели переносит часы по дням', () => {
  const { store, id } = setup();
  store.setCells(cells(600, 690), true);
  store.copyWeek('2026-12-28', '2027-01-04');
  assert.deepEqual(store.availability(id), { [D]: [600], '2027-01-04': [600] });
});

test('перевод часов учитывается', () => {
  assert.equal(toInstant('2026-07-01', 600, tz).toISOString(), '2026-07-01T08:00:00.000Z');
  assert.equal(toInstant('2026-12-28', 600, tz).toISOString(), '2026-12-28T09:00:00.000Z');
  assert.equal(toInstant('2027-03-28', 600, tz).toISOString(), '2027-03-28T08:00:00.000Z');
  assert.deepEqual(toLocal(new Date('2026-12-27T23:30:00Z'), tz), { date: D, minute: 30 });
});

test('письма и календарь: повтор после сбоя без дублей, отмена убирает событие', async () => {
  const { store, id } = setup();
  store.setCells(cells(600, 780), true);
  const sent = [];
  let down = true;
  const rec = (n) => async () => { sent.push(n); };
  const sync = createSync({
    store, log: () => {},
    mail: { mailOwner: rec('owner'), mailClient: rec('client'), mailCancelled: rec('cancelled') },
    calendar: { addEvent: async () => { if (down) throw new Error('нет сети'); sent.push('event'); }, removeEvent: rec('remove') },
  });
  const b = store.book({ ...client, serviceId: id, date: D, start: 600 });
  await sync();
  assert.deepEqual(sent, ['owner', 'client']);
  assert.equal(store.upcoming()[0].sync_error, 'нет сети');
  down = false;
  await sync();
  await sync();
  assert.deepEqual(sent, ['owner', 'client', 'event']);
  assert.equal(store.upcoming()[0].sync_error, '');
  store.cancel(b.id);
  await sync();
  await sync();
  assert.deepEqual(sent.slice(3), ['remove', 'cancelled']);
});

test('база первой версии получает переводы и не теряет записи', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nika-'));
  const file = join(dir, 'old.db');
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE services (id INTEGER PRIMARY KEY, name TEXT NOT NULL, duration INTEGER NOT NULL, price TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE bookings (id TEXT PRIMARY KEY, date TEXT NOT NULL, start INTEGER NOT NULL, duration INTEGER NOT NULL,
      service TEXT NOT NULL, price TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, note TEXT NOT NULL,
      cancelled INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, owner_mail INTEGER NOT NULL DEFAULT 0, client_mail INTEGER NOT NULL DEFAULT 0,
      cancel_mail INTEGER NOT NULL DEFAULT 0, in_calendar INTEGER NOT NULL DEFAULT 0, sync_error TEXT NOT NULL DEFAULT '');
    INSERT INTO services (name, duration, price) VALUES ('Педикюр', 90, '900 Kč'), ('Своя услуга', 60, '');
    INSERT INTO bookings (id, date, start, duration, service, price, name, phone, email, note, created_at)
      VALUES ('b1', '${D}', 600, 90, 'Педикюр', '', 'Анна', '1234567', '', '', '2026-12-24T00:00:00Z');
    PRAGMA user_version = 1;
  `);
  old.close();
  for (let i = 0; i < 2; i++) { // второй запуск ничего не меняет
    const store = openStore(file, { tz, minNoticeHours: 3, now: () => new Date('2026-12-27T08:00:00Z') });
    assert.deepEqual(store.services().map((s) => [s.names.cs, s.names.ru, s.price]), [['Pedikúra', 'Педикюр', '900 Kč'], [undefined, 'Своя услуга', '']]);
    assert.equal(store.upcoming()[0].names.en, 'Pedicure');
    store.close();
  }
  rmSync(dir, { recursive: true });
});

test('портфолио: новые посты первыми, подпись меняется, пост удаляется', () => {
  const { store } = setup();
  store.addPost('p1', { ru: 'Первый' });
  store.addPost('p2', {});
  store.editPost('p1', { cs: 'První' });
  assert.deepEqual(store.posts(), [{ id: 'p2', captions: {} }, { id: 'p1', captions: { cs: 'První' } }]);
  assert.equal(store.removePost('p2'), true);
  assert.equal(store.removePost('p2'), false);
  assert.throws(() => store.editPost('p2', {}), /post_gone/);
});
