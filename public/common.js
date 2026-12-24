export const $ = (id) => document.getElementById(id);

import { errorText, locale, t } from './i18n.js';

// el('button', { class: 'x', onclick }, 'текст', node). Текст вставляется безопасно.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c != null && c !== false));
  return node;
}

const failure = (code, status) => Object.assign(new Error(errorText(code)), { code, status });

export async function api(path, body) {
  let res;
  try {
    res = await fetch(path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw failure('offline'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw failure(data.error || 'server', res.status);
  return data;
}

export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fmtDate = (date, options) =>
  new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`));
export const longDate = (date) => fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' });
export function duration(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return [h && `${h} ${t('hours')}`, m && `${m} ${t('minutes')}`].filter(Boolean).join(' ');
}
