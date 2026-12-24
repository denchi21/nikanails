import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { TEXTS } from '../public/i18n.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('каждый текст переведён на три языка с одинаковыми подстановками', () => {
  const vars = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, list] of Object.entries(TEXTS)) {
    assert.equal(list.length, 3, key);
    for (const s of list) { assert.ok(s, key); assert.deepEqual(vars(s), vars(list[0]), key); }
  }
});

test('все ключи со страниц и коды ошибок сервера есть в словаре', () => {
  const used = [];
  for (const f of ['public/index.html', 'public/admin.html']) used.push(...[...read(f).matchAll(/data-t(?:-label)?="(\w+)"/g)].map((m) => m[1]));
  for (const f of ['public/site.js', 'public/admin.js', 'public/common.js']) used.push(...[...read(f).matchAll(/\bt\('(\w+)'/g)].map((m) => m[1]));
  for (const f of readdirSync(new URL('../src/', import.meta.url))) used.push(...[...read(`src/${f}`).matchAll(/new UserError\('(\w+)'/g)].map((m) => `err_${m[1]}`));
  assert.ok(used.length > 50);
  for (const key of used) assert.ok(Object.hasOwn(TEXTS, key), key);
});
