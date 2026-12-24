export const $ = (id) => document.getElementById(id);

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

export async function api(path, body) {
  let res;
  try {
    res = await fetch(path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error('Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Ошибка на сайте. Попробуйте ещё раз.'), { status: res.status });
  return data;
}

export const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fmtDate = (date, options) =>
  new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`));
export const longDate = (date) => fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' });
export function duration(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return [h && `${h} ч`, m && `${m} мин`].filter(Boolean).join(' ');
}
