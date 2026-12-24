import { $, api, duration, el, fmtDate, hhmm, longDate } from './common.js';
import { errorText, pick, setupLanguage, t } from './i18n.js';

const FROM = 8 * 60, TO = 21 * 60, STEP = 30;
const DAY_OPEN = 10 * 60, DAY_CLOSE = 18 * 60;
let monday = null, data = null, open = new Set(), current = null, brush = null, loading = 0;

const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const mondayOf = (date) => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
const key = (c) => `${c.date} ${c.minute}`;
const range = (date, a, b) => { const r = []; for (let m = a; m < b; m += STEP) r.push({ date, minute: m }); return r; };

function fail(e, box = $('error')) {
  if (e.status === 401) return showLogin();
  box.textContent = e.message;
  box.hidden = false;
}

function showLogin() { $('admin').hidden = true; $('login').hidden = false; $('login').password.focus(); }

async function load() {
  const mine = ++loading;
  try {
    // Первая загрузка узнаёт «сегодня» по часам салона, а не этого устройства.
    if (!monday) monday = mondayOf((await api('/api/info')).today);
    const fresh = await api(`/api/admin/state?from=${monday}`);
    if (mine !== loading) return;
    data = fresh;
    open = new Set(data.open.map(key));
    $('login').hidden = true;
    $('admin').hidden = false;
    $('error').hidden = true;
    draw();
  } catch (e) { if (mine === loading) { if (e.status !== 401) $('admin').hidden = false; fail(e); } }
}

const syncError = (b) => b.sync_error.split('; ').map(errorText).join('; ');

function drawSetup() {
  const notes = [];
  if (!data.mailReady) notes.push(t('setup_mail'));
  if (!data.calendarReady) notes.push(t('setup_calendar'));
  const failed = data.upcoming.find((b) => b.sync_error);
  if (failed) notes.push(t('sync_failed', { name: failed.name, error: syncError(failed) }));
  $('setup').replaceChildren(...notes.map((n) => el('p', { class: 'notice' }, n)));
}

function drawGrid() {
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  // Сетка расширяется, если запись или открытое время выходит за 8:00–21:00.
  const from = Math.min(FROM, ...data.open.map((c) => c.minute), ...data.bookings.map((b) => b.start));
  const to = Math.max(TO, ...data.open.map((c) => c.minute + STEP), ...data.bookings.map((b) => b.start + b.duration));
  const line = (m) => (m - from) / STEP + 2;
  const nodes = [];
  const busy = new Set(data.bookings.flatMap((b) => range(b.date, b.start, b.start + b.duration).map(key)));
  for (let m = from; m < to; m += 60) nodes.push(el('span', { class: 'hour', style: `grid-area: ${line(m)} / 1` }, hhmm(m)));
  days.forEach((date, i) => {
    const past = date < data.now.date;
    nodes.push(el('button', {
      class: `head${date === data.now.date ? ' today' : ''}`, style: `grid-area: 1 / ${i + 2}`, disabled: past,
      'aria-label': t('toggle_day', { date: longDate(date) }), onclick: () => toggleDay(date, from, to),
    }, el('span', {}, fmtDate(date, { weekday: 'short' })), el('b', {}, String(Number(date.slice(8))))));
    for (const c of range(date, from, to)) {
      if (busy.has(key(c))) continue;
      const gone = past || (date === data.now.date && c.minute < data.now.minute);
      const cell = el('button', { class: `cell${gone ? ' past' : ''}`, style: `grid-area: ${line(c.minute)} / ${i + 2}`, 'data-key': key(c), disabled: gone });
      paint(cell);
      nodes.push(cell);
    }
  });
  for (const b of data.bookings) {
    nodes.push(el('button', {
      class: 'appt', style: `grid-area: ${line(b.start)} / ${days.indexOf(b.date) + 2} / span ${b.duration / STEP}`,
      onclick: () => showBooking(b),
    }, el('b', {}, hhmm(b.start)), el('span', {}, b.name), el('span', {}, pick(b.names))));
  }
  $('grid').replaceChildren(...nodes);
  const a = fmtDate(days[0], { day: 'numeric', month: 'long' }), z = fmtDate(days[6], { day: 'numeric', month: 'long' });
  $('week-title').textContent = `${a} – ${z}`;
}

function paint(cell) {
  const [date, minute] = cell.dataset.key.split(' ');
  const on = open.has(cell.dataset.key);
  cell.classList.toggle('open', on);
  cell.setAttribute('aria-pressed', on);
  const label = `${fmtDate(date, { weekday: 'short', day: 'numeric' })}, ${hhmm(Number(minute))}, ${t(on ? 'open' : 'closed')}`;
  cell.setAttribute('aria-label', label);
  cell.title = label;
}

function draw() {
  drawSetup();
  drawGrid();
  $('upcoming').replaceChildren(...(data.upcoming.length
    ? data.upcoming.map((b) => el('li', {}, el('button', { class: 'row', onclick: () => showBooking(b) },
      el('span', { class: 'date' }, el('strong', {}, String(Number(b.date.slice(8)))), fmtDate(b.date, { month: 'short' }).replace('.', '')),
      el('span', {}, el('b', {}, `${fmtDate(b.date, { weekday: 'short' })} ${hhmm(b.start)}, ${b.name}`), pick(b.names)))))
    : [el('li', { class: 'hint' }, t('no_bookings'))]));
  $('services').replaceChildren(...data.services.map((s) => el('li', {}, el('button', { class: 'row', onclick: () => editService(s) },
    el('span', {}, el('b', {}, pick(s.names)), [duration(s.duration), s.price || t('no_price')].join(', '))))));
}

// --- открыть и закрыть время ---

async function setCells(cells, on) {
  if (!cells.length) return;
  for (const c of cells) on ? open.add(key(c)) : open.delete(key(c));
  document.querySelectorAll('.cell').forEach(paint);
  loading++; // ответ, запрошенный до этой правки, уже устарел
  try { await api('/api/admin/cells', { cells, open: on }); $('error').hidden = true; } catch (e) { await load(); fail(e); }
}

function toggleDay(date, from, to) {
  const all = range(date, from, to).filter((c) => date > data.now.date || c.minute >= data.now.minute);
  const isOpen = all.filter((c) => open.has(key(c)));
  if (isOpen.length) setCells(isOpen, false);
  else setCells(all.filter((c) => c.minute >= DAY_OPEN && c.minute < DAY_CLOSE), true);
}

const parse = (cell) => { const [date, minute] = cell.dataset.key.split(' '); return { date, minute: Number(minute) }; };
const grid = $('grid');
function stroke(cell) {
  const c = parse(cell);
  if (open.has(key(c)) === brush.on) return;
  brush.on ? open.add(key(c)) : open.delete(key(c));
  brush.cells.push(c);
  paint(cell);
}
// Мышь рисует протягиванием. Палец и клавиатура работают через click, чтобы страница прокручивалась.
grid.addEventListener('pointerdown', (e) => {
  const cell = e.target.closest('.cell:enabled');
  if (!cell || e.pointerType !== 'mouse' || e.button !== 0) return;
  brush = { on: !open.has(cell.dataset.key), cells: [] };
  stroke(cell);
});
grid.addEventListener('pointerover', (e) => {
  const cell = brush && e.target.closest('.cell:enabled');
  if (cell) stroke(cell);
});
let brushedAt = 0;
function endStroke() {
  if (!brush) return;
  const { cells, on } = brush;
  brush = null;
  brushedAt = performance.now();
  setCells(cells, on);
}
addEventListener('pointerup', endStroke);
addEventListener('pointercancel', endStroke);
grid.addEventListener('click', (e) => {
  const cell = e.target.closest('.cell:enabled');
  if (cell && performance.now() - brushedAt > 100) setCells([parse(cell)], !open.has(cell.dataset.key));
});

// --- окна: закрываются крестиком, Esc и нажатием мимо ---

for (const dialog of document.querySelectorAll('dialog')) {
  const outside = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  };
  // Нажатие должно начаться снаружи: выделение текста, уведённое за край, окно не закроет.
  let armed = false;
  dialog.addEventListener('pointerdown', (e) => { armed = outside(e); });
  dialog.addEventListener('click', (e) => { if (armed && outside(e)) dialog.close(); });
  for (const b of dialog.querySelectorAll('[data-close]')) b.addEventListener('click', () => dialog.close());
}

// --- недели ---

const go = (date) => { monday = date; load(); };
$('prev').addEventListener('click', () => go(addDays(monday, -7)));
$('next').addEventListener('click', () => go(addDays(monday, 7)));
$('today').addEventListener('click', () => go(mondayOf(data.now.date)));

async function copyWeek() {
  const next = addDays(monday, 7);
  try { await api('/api/admin/copy-week', { from: monday, to: next }); go(next); } catch (e) { fail(e); }
}
$('copy').addEventListener('click', async () => {
  try {
    const next = await api(`/api/admin/state?from=${addDays(monday, 7)}`);
    if (next.open.length) $('copy-dialog').showModal(); else await copyWeek();
  } catch (e) { fail(e); }
});
$('cd-yes').addEventListener('click', () => { $('copy-dialog').close(); copyWeek(); });

// --- запись ---

let confirming = false;
function showBooking(b) {
  current = b;
  confirming = false;
  $('bd-title').textContent = b.name;
  $('bd-error').hidden = true;
  $('bd-cancel').textContent = t('cancel_booking');
  $('bd-body').replaceChildren(...[
    el('p', {}, `${longDate(b.date)}, ${hhmm(b.start)}–${hhmm(b.start + b.duration)}`),
    el('p', {}, [pick(b.names), b.price].filter(Boolean).join(', ')),
    el('p', {}, el('a', { href: `tel:${b.phone.replace(/[^\d+]/g, '')}` }, b.phone)),
    b.email && el('p', {}, el('a', { href: `mailto:${b.email}` }, b.email)),
    b.note && el('p', {}, t('requests', { note: b.note })),
    b.sync_error && el('p', { class: 'error' }, t('not_sent', { error: syncError(b) })),
  ].filter(Boolean));
  $('booking-dialog').showModal();
}
$('bd-cancel').addEventListener('click', async () => {
  if (!confirming) {
    confirming = true;
    $('bd-cancel').textContent = t('cancel_sure');
    $('bd-body').append(el('p', { class: 'error' }, current.client_mail
      ? t('cancel_mail')
      : t('cancel_no_mail')));
    return;
  }
  $('bd-cancel').disabled = true;
  try { await api('/api/admin/cancel', { id: current.id }); $('booking-dialog').close(); load(); } catch (e) { fail(e, $('bd-error')); }
  finally { $('bd-cancel').disabled = false; }
});

// --- услуги ---

const form = $('service-form');
function editService(s) {
  current = s;
  $('sd-title').textContent = t(s ? 'edit_service' : 'new_service');
  $('sd-remove').hidden = !s;
  $('sd-error').hidden = true;
  for (const l of ['ru', 'cs', 'en']) form.elements[`name_${l}`].value = s?.names[l] ?? '';
  form.elements.duration.value = s?.duration ?? 60;
  form.elements.price.value = s?.price ?? '';
  $('service-dialog').showModal();
}
async function saveService(path, body) {
  try { await api(path, body); $('service-dialog').close(); load(); } catch (e) { fail(e, $('sd-error')); }
}
form.addEventListener('submit', (e) => {
  e.preventDefault();
  saveService('/api/admin/service', { ...Object.fromEntries(new FormData(form)), id: current?.id });
});
$('sd-remove').addEventListener('click', () => saveService('/api/admin/service-remove', { id: current.id }));
$('add-service').addEventListener('click', () => editService(null));

// --- вход ---

$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('login-error').hidden = true;
  try {
    await api('/api/login', { password: e.target.password.value });
    e.target.reset();
    await load();
  } catch (err) { $('login-error').textContent = err.message; $('login-error').hidden = false; }
});
$('logout').addEventListener('click', async () => {
  try { await api('/api/logout', {}); showLogin(); } catch (e) { fail(e); }
});

// Новые записи появляются без перезагрузки страницы.
setInterval(() => {
  if (!$('admin').hidden && !document.hidden && !brush && !document.querySelector('dialog[open]')) load();
}, 60000);

function redraw() {
  document.title = t('admin_title');
  $('error').hidden = $('login-error').hidden = true;
  if (data) draw();
}
setupLanguage(redraw);
redraw();
load();
