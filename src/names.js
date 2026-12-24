// Названия услуг хранятся как { ru, cs, en }. Если перевода нет, берётся любой заполненный.
export const LANGS = ['ru', 'cs', 'en'];
export const pick = (names, lang) => names[lang] || names.ru || names.cs || names.en || '';
