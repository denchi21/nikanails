import { $, api, duration, el, fmtDate, hhmm, longDate } from './common.js';

const FIRST_DAYS = 10;
const state = { service: null, days: {}, date: null, start: null, all: false };
let request = 0;

function press(box, button) {
  for (const b of box.children) b.setAttribute('aria-pressed', b === button);
}

function showDays() {
  const dates = Object.keys(state.days);
  $('empty').hidden = dates.length > 0;
  $('empty').textContent = 'Свободного времени для этой услуги пока нет. Загляните позже или выберите другую услугу.';
  const shown = state.all ? dates : dates.slice(0, FIRST_DAYS);
  if (state.date && !shown.includes(state.date)) shown.push(state.date);
  $('days').replaceChildren(...shown.map((date) => el('button', {
    class: 'day', type: 'button', 'aria-pressed': String(date === state.date), 'aria-label': longDate(date),
    onclick: (e) => { state.date = date; state.start = null; press($('days'), e.currentTarget); showTimes(); },
  }, el('span', {}, fmtDate(date, { weekday: 'short' })), el('strong', {}, String(Number(date.slice(8)))),
  el('span', {}, fmtDate(date, { month: 'short' }).replace('.', '')))));
  $('more').hidden = state.all || dates.length <= shown.length;
}

function showTimes() {
  $('times').hidden = !state.date;
  if (state.date) {
    $('times-title').textContent = `Время, ${longDate(state.date)}`;
    $('nails').replaceChildren(...state.days[state.date].map((start) => el('button', {
      class: 'nail', type: 'button', 'aria-pressed': String(start === state.start),
      onclick: (e) => { state.start = start; press($('nails'), e.currentTarget); showForm(); },
    }, hhmm(start))));
  }
  showForm();
}

function showForm() {
  $('form').hidden = state.start === null;
  if (state.start === null) return;
  $('error').hidden = true;
  $('summary').textContent = `${state.service.name}, ${fmtDate(state.date, { day: 'numeric', month: 'long' })} в ${hhmm(state.start)}`;
}

async function loadDays() {
  const mine = ++request;
  try {
    const days = await api(`/api/availability?service=${state.service.id}`);
    if (mine !== request) return;
    state.days = days;
    // День и время сохраняются, если подходят и новой услуге.
    if (!days[state.date]) state.date = null;
    if (!days[state.date]?.includes(state.start)) state.start = null;
    showDays();
    showTimes();
  } catch (e) {
    if (mine !== request) return;
    $('empty').hidden = false;
    $('empty').textContent = e.message;
  }
}

function showServices(services) {
  $('services').replaceChildren(...services.map((s) => el('label', { class: 'service' },
    el('input', { type: 'radio', name: 'service', checked: s === state.service, onchange: () => { state.service = s; loadDays(); } }),
    el('b', {}, s.name), s.price && el('span', { class: 'price' }, s.price),
    el('span', { class: 'hint' }, duration(s.duration)))));
}

$('more').addEventListener('click', () => { state.all = true; showDays(); });

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = e.target.querySelector('.primary');
  button.disabled = true;
  $('error').hidden = true;
  try {
    const b = await api('/api/book', {
      ...Object.fromEntries(new FormData(e.target)), serviceId: state.service.id, date: state.date, start: state.start,
    });
    $('done-text').textContent = `${b.service}, ${longDate(b.date)}, ${hhmm(b.start)}–${hhmm(b.start + b.duration)}.`;
    $('done-mail').hidden = !b.emailed;
    $('booking').hidden = true;
    $('done').hidden = false;
    scrollTo(0, 0);
    $('done').querySelector('h2').focus();
  } catch (err) {
    if (err.status === 409) {
      await loadDays();
      $('empty').hidden = false;
      $('empty').textContent = err.message;
      $('empty').scrollIntoView({ block: 'center' });
    } else {
      $('error').textContent = err.message;
      $('error').hidden = false;
    }
  } finally { button.disabled = false; }
});

$('again').addEventListener('click', () => {
  state.date = state.start = null;
  $('done').hidden = true;
  $('booking').hidden = false;
  loadDays();
});

try {
  const { studio, services } = await api('/api/info');
  $('brand').textContent = studio.name;
  document.title = `${studio.name}: запись на маникюр и педикюр`;
  $('contacts').append(...[
    studio.address && el('span', {}, studio.address),
    studio.phone && el('a', { href: `tel:${studio.phone.replace(/[^\d+]/g, '')}` }, studio.phone),
  ].filter(Boolean));
  if (services.length) {
    state.service = services[0];
    showServices(services);
    await loadDays();
  } else $('empty').textContent = 'Онлайн-запись пока закрыта.';
} catch (e) { $('empty').textContent = e.message; }
