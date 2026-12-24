import { $, api, duration, el, fmtDate, hhmm, longDate } from './common.js';
import { errorText, pick, setupLanguage, t } from './i18n.js';

const FROM = 8 * 60, TO = 21 * 60, STEP = 30;
const DAY_OPEN = 10 * 60, DAY_CLOSE = 18 * 60;
const phone = matchMedia('(max-width: 700px)');
let monday = null, day = 0, data = null, open = new Set(), current = null, brush = null, loading = 0;

const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekday = (date) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
const mondayOf = (date) => addDays(date, -weekday(date));
const key = (c) => `${c.date} ${c.minute}`;
const range = (date, a, b) => { const r = []; for (let m = a; m < b; m += STEP) r.push({ date, minute: m }); return r; };

function fail(e, box = $('error')) {
  if (e.status === 401) return showLogin();
  box.textContent = e.message;
  box.hidden = false;
}

function showLogin() { $('admin').hidden = $('tabs').hidden = true; $('login').hidden = false; $('login').password.focus(); }

async function load() {
  const mine = ++loading;
  try {
    // Первая загрузка узнаёт «сегодня» по часам салона, а не этого устройства.
    if (!monday) {
      const { today } = await api('/api/info');
      day = weekday(today);
      monday = mondayOf(today);
    }
    const fresh = await api(`/api/admin/state?from=${monday}`);
    if (mine !== loading) return;
    data = fresh;
    open = new Set(data.open.map(key));
    $('login').hidden = true;
    $('admin').hidden = $('tabs').hidden = false;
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
      class: `head${date === data.now.date ? ' today' : ''}`, style: `grid-area: 1 / ${i + 2}; --i: ${i}`, 'data-head': i, 'data-past': String(past),
      'aria-label': t('toggle_day', { date: longDate(date) }), onclick: () => { if (phone.matches) { day = i; showDay(); } else if (!past) toggleDay(date); },
    }, el('span', {}, fmtDate(date, { weekday: 'short' })), el('b', {}, String(Number(date.slice(8))))));
    for (const c of range(date, from, to)) {
      if (busy.has(key(c))) continue;
      const gone = past || (date === data.now.date && c.minute < data.now.minute);
      const cell = el('button', { class: `cell${gone ? ' past' : ''}`, style: `grid-area: ${line(c.minute)} / ${i + 2}`, 'data-key': key(c), 'data-day': i, disabled: gone });
      paint(cell);
      nodes.push(cell);
    }
  });
  for (const b of data.bookings) {
    nodes.push(el('button', {
      class: 'appt', 'data-day': days.indexOf(b.date), style: `grid-area: ${line(b.start)} / ${days.indexOf(b.date) + 2} / span ${b.duration / STEP}`,
      onclick: () => showBooking(b),
    }, el('b', {}, hhmm(b.start)), el('span', {}, b.name), el('span', {}, pick(b.names))));
  }
  $('grid').replaceChildren(...nodes);
  showDay();
  const a = fmtDate(days[0], { day: 'numeric', month: 'long' }), z = fmtDate(days[6], { day: 'numeric', month: 'long' });
  $('week-title').textContent = `${a} – ${z}`;
}

// На телефоне видна только колонка выбранного дня, см. admin.css.
function showDay() {
  for (const n of $('grid').querySelectorAll('[data-day]')) n.classList.toggle('sel', n.dataset.day === String(day));
  for (const n of $('grid').querySelectorAll('[data-head]')) {
    n.classList.toggle('sel', n.dataset.head === String(day));
    const date = addDays(monday, Number(n.dataset.head));
    n.disabled = !phone.matches && n.dataset.past === 'true';
    n.setAttribute('aria-label', phone.matches ? longDate(date) : t('toggle_day', { date: longDate(date) }));
    n.classList.toggle('has', data.bookings.some((b) => b.date === date));
  }
  const date = addDays(monday, day);
  $('day-toggle').hidden = date < data.now.date;
  $('day-toggle').textContent = t([...open].some((k) => k.startsWith(date)) ? 'close_day' : 'open_day');
}

function paint(cell) {
  const [date, minute] = cell.dataset.key.split(' ');
  const on = open.has(cell.dataset.key);
  cell.classList.toggle('open', on);
  cell.dataset.state = `${hhmm(Number(minute))} ${t(on ? 'open' : 'closed')}`;
  cell.setAttribute('aria-pressed', on);
  const label = `${fmtDate(date, { weekday: 'short', day: 'numeric' })}, ${hhmm(Number(minute))}, ${t(on ? 'open' : 'closed')}`;
  cell.setAttribute('aria-label', label);
  cell.title = label;
}

function draw() {
  $('studio').textContent = data.studio.name;
  drawSetup();
  drawGrid();
  drawPosts();
  $('upcoming').replaceChildren(...(data.upcoming.length
    ? data.upcoming.map((b) => el('li', {}, el('button', { class: 'row', onclick: () => showBooking(b) },
      el('span', { class: 'date' }, el('strong', {}, String(Number(b.date.slice(8)))), fmtDate(b.date, { month: 'short' }).replace('.', '')),
      el('span', {}, el('b', {}, `${fmtDate(b.date, { weekday: 'short' })} ${hhmm(b.start)}, ${b.name}`), pick(b.names)))))
    : [el('li', { class: 'hint' }, t('no_bookings'))]));
  $('services').replaceChildren(...data.services.map((s) => el('li', {}, el('button', { class: 'row', onclick: () => editService(s) },
    el('span', { class: 'grow' }, el('b', {}, pick(s.names)), duration(s.duration)),
    el('span', { class: s.price ? 'price' : 'hint' }, s.price || t('no_price'))))));
}

// --- открыть и закрыть время ---

async function setCells(cells, on) {
  if (!cells.length) return;
  for (const c of cells) on ? open.add(key(c)) : open.delete(key(c));
  document.querySelectorAll('.cell').forEach(paint);
  showDay();
  loading++; // ответ, запрошенный до этой правки, уже устарел
  try { await api('/api/admin/cells', { cells, open: on }); $('error').hidden = true; } catch (e) { await load(); fail(e); }
}

function toggleDay(date) {
  const all = range(date, 0, 1440).filter((c) => date > data.now.date || c.minute >= data.now.minute);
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
$('day-toggle').addEventListener('click', () => toggleDay(addDays(monday, day)));
phone.addEventListener('change', () => { if (data) showDay(); });
$('prev').addEventListener('click', () => go(addDays(monday, -7)));
$('next').addEventListener('click', () => go(addDays(monday, 7)));
$('today').addEventListener('click', () => { day = weekday(data.now.date); go(mondayOf(data.now.date)); });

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

// --- портфолио ---

const postForm = $('post-form');
let photo = null, removing = false;

function drawPosts() {
  $('no-posts').hidden = data.posts.length > 0;
  $('posts').replaceChildren(...data.posts.map((p, i) => el('li', {}, el('button', { class: 'post', onclick: () => editPost(p) },
    el('img', { src: `/photos/${p.id}.jpg`, alt: t('work_photo', { n: i + 1 }), loading: 'lazy' }), el('span', {}, pick(p.captions))))));
}

function preview(src) {
  $('pd-preview').hidden = !src;
  if (src) $('pd-preview').src = src; else $('pd-preview').removeAttribute('src');
}

function editPost(p) {
  current = p;
  photo = null;
  removing = false;
  postForm.reset();
  $('pd-title').textContent = t(p ? 'edit_post' : 'new_post');
  $('pd-pick').hidden = Boolean(p);
  postForm.elements.file.required = !p;
  $('pd-remove').hidden = !p;
  $('pd-remove').textContent = t('remove_post');
  $('pd-error').hidden = true;
  preview(p && `/photos/${p.id}.jpg`);
  for (const l of ['ru', 'cs', 'en']) postForm.elements[`caption_${l}`].value = p?.captions[l] ?? '';
  $('post-dialog').showModal();
}

// Уменьшает фото до 1600 точек. Заодно пропадают место съёмки и другие скрытые данные файла.
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.86);
  } catch { throw new Error(errorText('photo')); } finally { URL.revokeObjectURL(url); }
}

postForm.elements.file.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  photo = null;
  preview(null);
  $('pd-error').hidden = true;
  if (!file) return;
  $('pd-save').disabled = true;
  try {
    const result = await shrink(file);
    if (e.target.files[0] === file) { photo = result; preview(result); }
  } catch (err) { e.target.value = ''; fail(err, $('pd-error')); } finally { $('pd-save').disabled = false; }
});

async function savePost(path, body) {
  $('pd-save').disabled = $('pd-remove').disabled = true;
  try { await api(path, body); $('post-dialog').close(); load(); } catch (e) { fail(e, $('pd-error')); }
  finally { $('pd-save').disabled = $('pd-remove').disabled = false; }
}
postForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const { file, ...captions } = Object.fromEntries(new FormData(postForm));
  savePost('/api/admin/post', { ...captions, ...(current ? { id: current.id } : { photo: photo?.split(',')[1] }) });
});
$('pd-remove').addEventListener('click', () => {
  if (removing) return savePost('/api/admin/post-remove', { id: current.id });
  removing = true;
  $('pd-remove').textContent = t('remove_post_sure');
});
$('add-post').addEventListener('click', () => editPost(null));

// --- вкладки на телефоне ---

function showTab(name) {
  $('admin').dataset.now = name;
  for (const p of document.querySelectorAll('[data-tab]')) p.classList.toggle('on', p.dataset.tab === name);
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.go === name);
}
$('tabs').addEventListener('click', (e) => {
  const name = e.target.closest('[data-go]')?.dataset.go;
  if (name) { showTab(name); scrollTo(0, 0); }
});
showTab('schedule');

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
