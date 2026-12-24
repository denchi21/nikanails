import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openStore } from '../src/store.js';
import { createSync } from '../src/sync.js';
import { toInstant, toLocal } from '../src/time.js';

const tz = 'Europe/Berlin';
const D = '2026-12-28';
const cells = (from, to, date = D) => Array.from({ length: (to - from) / 30 }, (_, i) => ({ date, minute: from + i * 30 }));
const client = { name: 'Анна', phone: '+49 170 0000000', email: 'a@example.com', note: '' };

function setup(now = '2026-12-27T08:00:00Z') {
  const store = openStore(':memory:', { tz, minNoticeHours: 3, now: () => new Date(now) });
  store.saveService({ name: 'Тест', duration: 90, price: '40 €' });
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
  assert.throws(() => store.book({ ...client, serviceId: id, date: D, start: 660 }), /заняли/);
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
