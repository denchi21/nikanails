import { $, api, duration, el, fmtDate, hhmm, longDate } from './common.js';
import { errorText, lang, pick, setupLanguage, t } from './i18n.js';

const FIRST_DAYS = 10;
const state = { service: null, days: {}, date: null, start: null, all: false, services: [], posts: [], studio: null, booked: null, status: 'loading' };
let request = 0;

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// На телефоне следующий шаг оказывается ниже экрана, поэтому подводим к нему.
function guide(node) {
  if (matchMedia('(max-width: 859px)').matches) node.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
}

function press(box, button) {
  for (const b of box.children) b.setAttribute('aria-pressed', b === button);
}

function showDays() {
  const dates = Object.keys(state.days);
  $('empty').hidden = !state.status;
  if (state.status) $('empty').textContent = t(state.status);
  const shown = state.all ? dates : dates.slice(0, FIRST_DAYS);
  if (state.date && !shown.includes(state.date)) shown.push(state.date);
  $('days').replaceChildren(...shown.map((date) => el('button', {
    class: 'day', type: 'button', 'aria-pressed': String(date === state.date), 'aria-label': longDate(date),
    onclick: (e) => { state.date = date; state.start = null; press($('days'), e.currentTarget); showTimes(); guide($('times')); },
  }, el('span', {}, fmtDate(date, { weekday: 'short' })), el('strong', {}, String(Number(date.slice(8)))),
  el('span', {}, fmtDate(date, { month: 'short' }).replace('.', '')))));
  $('more').hidden = state.all || dates.length <= shown.length;
}

function showTimes() {
  $('times').hidden = !state.date;
  if (state.date) {
    $('times-title').textContent = t('time_on', { date: longDate(state.date) });
    $('nails').replaceChildren(...state.days[state.date].map((start) => el('button', {
      class: 'nail', type: 'button', 'aria-pressed': String(start === state.start),
      onclick: (e) => { state.start = start; $('error').hidden = true; press($('nails'), e.currentTarget); showForm(); guide($('form')); },
    }, hhmm(start))));
  }
  showForm();
}

function showForm() {
  $('form').hidden = state.start === null;
  if (state.start === null) return;
  $('summary').textContent = t('summary', {
    service: pick(state.service.names), date: fmtDate(state.date, { day: 'numeric', month: 'long' }), time: hhmm(state.start),
  });
}

async function loadDays() {
  const mine = ++request;
  try {
    const days = await api(`/api/availability?service=${state.service.id}`);
    if (mine !== request) return;
    state.days = days;
    state.status = Object.keys(days).length ? '' : 'no_times';
    // День и время сохраняются, если подходят и новой услуге.
    if (!days[state.date]) state.date = null;
    if (!days[state.date]?.includes(state.start)) state.start = null;
    showDays();
    showTimes();
  } catch (e) {
    if (mine !== request) return;
    state.status = `err_${e.code}`;
    showDays();
  }
}

function showServices() {
  $('price-label').hidden = !state.services.some((s) => s.price);
  $('services').replaceChildren(...state.services.map((s) => el('label', { class: 'service' },
    el('input', { type: 'radio', name: 'service', checked: s === state.service, onchange: () => { state.service = s; loadDays(); } }),
    el('b', {}, pick(s.names)), s.price && el('span', { class: 'price' }, s.price),
    el('span', { class: 'hint' }, duration(s.duration)))));
}

function showDone() {
  const b = state.booked;
  $('done-text').textContent = `${pick(b.names)}, ${longDate(b.date)}, ${hhmm(b.start)}–${hhmm(b.start + b.duration)}.`;
  $('done-mail').hidden = !b.emailed;
}

// Перерисовывает всё, что зависит от языка. Выбор и заполненная форма остаются.
function redraw() {
  document.title = state.studio ? `${state.studio.name}: ${t('title')}` : t('title');
  if (!$('error').hidden) $('error').textContent = errorText($('error').dataset.code);
  showServices();
  showDays();
  showTimes();
  if (state.booked) showDone();
  showWorks();
}

// --- портфолио: лента листается пальцем, стрелками на экране и на клавиатуре ---

const track = $('track');
function showWorks() {
  $('works').hidden = !state.posts.length;
  const at = track.scrollLeft;
  track.replaceChildren(...state.posts.map((p, i) => {
    const caption = pick(p.captions);
    return el('li', {}, el('img', { src: `/photos/${p.id}.jpg`, alt: caption || t('work_photo', { n: i + 1 }), loading: 'lazy', decoding: 'async' }),
      caption && el('p', {}, caption));
  }));
  track.scrollLeft = at;
  updateArrows();
}
function updateArrows() {
  $('prev').disabled = track.scrollLeft < 8;
  $('next').disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 8;
  $('prev').parentElement.hidden = $('prev').disabled && $('next').disabled;
}
function slide(direction) {
  const [first, second] = track.children;
  const step = second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
  // На широком экране листаем сразу на все видимые фото, кроме одного.
  const count = Math.max(1, Math.floor(track.clientWidth / step) - 1);
  track.scrollBy({ left: direction * step * count, behavior: calm() ? 'auto' : 'smooth' });
}
$('prev').addEventListener('click', () => slide(-1));
$('next').addEventListener('click', () => slide(1));
track.addEventListener('scroll', updateArrows, { passive: true });
addEventListener('resize', updateArrows);

$('more').addEventListener('click', () => { state.all = true; showDays(); });

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = e.target.querySelector('.primary');
  button.disabled = true;
  $('error').hidden = true;
  try {
    const b = await api('/api/book', {
      ...Object.fromEntries(new FormData(e.target)), serviceId: state.service.id, date: state.date, start: state.start, lang,
    });
    state.booked = b;
    showDone();
    $('booking').hidden = true;
    $('done').hidden = false;
    scrollTo(0, 0);
    $('done').querySelector('h2').focus();
  } catch (err) {
    if (err.status === 409) {
      await loadDays();
      state.status = 'err_time_taken';
      showDays();
      $('empty').scrollIntoView({ block: 'center' });
    } else {
      $('error').dataset.code = err.code ?? 'server';
      $('error').textContent = errorText($('error').dataset.code);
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

setupLanguage(redraw);
redraw();

try {
  const { studio, services, posts, adminLink } = await api('/api/info');
  Object.assign(state, { studio, services, posts, service: services[0] ?? null });
  $('admin-link').hidden = !adminLink;
  $('brand').textContent = studio.name;
  $('contacts').append(...[
    studio.address && el('span', {}, studio.address),
    studio.phone && el('a', { href: `tel:${studio.phone.replace(/[^\d+]/g, '')}` }, studio.phone),
  ].filter(Boolean));
  if (!services.length) state.status = 'no_services';
  redraw();
  if (services.length) await loadDays();
} catch (e) {
  state.status = `err_${e.code ?? 'server'}`;
  redraw();
}
