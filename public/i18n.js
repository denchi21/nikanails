export const LANGS = { cs: 'Čeština', en: 'English', ru: 'Русский' };
const LOCALES = { cs: 'cs-CZ', en: 'en-GB', ru: 'ru-RU' };
const ORDER = ['ru', 'cs', 'en'];

// ключ: [русский, чешский, английский]
export const TEXTS = {
  // страница записи
  title: ['запись на маникюр и педикюр', 'rezervace manikúry a pedikúry', 'manicure and pedicure booking'],
  headline: ['Выберите время для своих ногтей', 'Vyberte si čas pro své nehty', 'Pick a time for your nails'],
  try_color: ['Примерьте цвет', 'Vyzkoušejte barvu', 'Try on a colour'],
  color_cherry: ['Вишня', 'Višeň', 'Cherry'],
  color_plum: ['Слива', 'Švestka', 'Plum'],
  color_cobalt: ['Кобальт', 'Kobalt', 'Cobalt'],
  color_petrol: ['Морская волна', 'Petrolejová', 'Petrol'],
  color_cocoa: ['Какао', 'Kakao', 'Cocoa'],
  service: ['Услуга', 'Služba', 'Service'],
  day: ['День', 'Den', 'Day'],
  time_on: ['Время, {date}', 'Čas, {date}', 'Time, {date}'],
  loading: ['Загружаем свободное время…', 'Načítáme volné termíny…', 'Loading available times…'],
  no_times: [
    'Свободного времени для этой услуги пока нет. Загляните позже или выберите другую услугу.',
    'Pro tuto službu teď není volný termín. Zkuste to později nebo vyberte jinou službu.',
    'There are no free times for this service yet. Check back later or choose another service.'],
  no_services: ['Онлайн-запись пока закрыта.', 'Online rezervace jsou zatím zavřené.', 'Online booking is closed for now.'],
  more_days: ['Показать ещё дни', 'Zobrazit další dny', 'Show more days'],
  summary: ['{service}, {date} в {time}', '{service}, {date} v {time}', '{service}, {date} at {time}'],
  name: ['Имя', 'Jméno', 'Name'],
  phone: ['Телефон', 'Telefon', 'Phone'],
  email: ['Почта, если нужно подтверждение', 'E-mail, pokud chcete potvrzení', 'Email, if you want a confirmation'],
  note: ['Пожелания, если есть', 'Přání, pokud nějaké máte', 'Requests, if you have any'],
  privacy: [
    'Контакты увидит только мастер, они нужны для связи по этой записи.',
    'Kontakt uvidí jen salon a použije ho pouze kvůli této rezervaci.',
    'Only your nail technician sees your contact details, and only to reach you about this booking.'],
  book: ['Записаться', 'Rezervovat', 'Book'],
  booked: ['Вы записаны', 'Máte rezervaci', 'You are booked'],
  mail_sent: ['Подтверждение отправляем на вашу почту.', 'Potvrzení posíláme na váš e-mail.', 'We are sending a confirmation to your email.'],
  book_again: ['Записаться ещё раз', 'Vytvořit další rezervaci', 'Book another time'],
  portfolio: ['Портфолио', 'Portfolio', 'Portfolio'],
  works: ['Наши работы', 'Naše práce', 'Our work'],
  prev_photo: ['Предыдущее фото', 'Předchozí fotka', 'Previous photo'],
  next_photo: ['Следующее фото', 'Další fotka', 'Next photo'],
  work_photo: ['Фото работы {n}', 'Fotka práce {n}', 'Work photo {n}'],
  language: ['Язык', 'Jazyk', 'Language'],
  hours: ['ч', 'h', 'h'],
  minutes: ['мин', 'min', 'min'],

  // админка
  admin_title: ['Админка записи', 'Správa rezervací', 'Booking admin'],
  login_title: ['Вход в админку', 'Přihlášení do správy', 'Admin sign in'],
  password: ['Пароль', 'Heslo', 'Password'],
  login: ['Войти', 'Přihlásit se', 'Sign in'],
  logout: ['Выйти', 'Odhlásit se', 'Sign out'],
  schedule: ['Расписание', 'Rozvrh', 'Schedule'],
  open_site: ['Открыть сайт', 'Otevřít web', 'Open site'],
  hours_label: ['Часы для записи', 'Hodiny pro rezervace', 'Booking hours'],
  prev_week: ['Предыдущая неделя', 'Předchozí týden', 'Previous week'],
  next_week: ['Следующая неделя', 'Další týden', 'Next week'],
  this_week: ['Эта неделя', 'Tento týden', 'This week'],
  grid_help: [
    'Нажмите на клетку, чтобы открыть или закрыть полчаса. Мышкой можно провести по нескольким клеткам. Нажатие на день открывает его с 10:00 до 18:00 или закрывает целиком.',
    'Kliknutím na políčko otevřete nebo zavřete půlhodinu. Myší můžete přejet přes více políček. Kliknutím na den ho otevřete od 10:00 do 18:00, nebo celý zavřete.',
    'Click a cell to open or close half an hour. Drag with the mouse to change several cells. Click a day to open it from 10:00 to 18:00 or close it completely.'],
  open: ['открыто', 'otevřeno', 'open'],
  closed: ['закрыто', 'zavřeno', 'closed'],
  busy: ['запись', 'rezervace', 'booking'],
  copy_week: ['Повторить эти часы на следующей неделе', 'Zopakovat tyto hodiny příští týden', 'Repeat these hours next week'],
  upcoming: ['Ближайшие записи', 'Nejbližší rezervace', 'Upcoming bookings'],
  no_bookings: [
    'Пока никто не записан. Откройте время в расписании, и оно сразу появится на сайте.',
    'Zatím nemáte žádné rezervace. Otevřete hodiny v rozvrhu a hned se objeví na webu.',
    'No bookings yet. Open hours in the schedule and they appear on the site right away.'],
  services: ['Услуги', 'Služby', 'Services'],
  no_price: ['цена не указана', 'cena není uvedena', 'no price set'],
  add_service: ['Добавить услугу', 'Přidat službu', 'Add service'],
  toggle_day: ['{date}: открыть или закрыть весь день', '{date}: otevřít nebo zavřít celý den', '{date}: open or close the whole day'],
  sections: ['Разделы', 'Sekce', 'Sections'],
  tab_bookings: ['Записи', 'Rezervace', 'Bookings'],
  open_day: ['Открыть день с 10:00 до 18:00', 'Otevřít den od 10:00 do 18:00', 'Open the day from 10:00 to 18:00'],
  close_day: ['Закрыть весь день', 'Zavřít celý den', 'Close the whole day'],
  grid_help_phone: [
    'Выберите день и нажимайте на время, чтобы открыть или закрыть его.',
    'Vyberte den a klepnutím otevřete nebo zavřete čas.',
    'Choose a day, then tap a time to open or close it.'],
  no_posts: [
    'Постов пока нет. Добавьте фото работы, и под записью на сайте появится слайдер.',
    'Zatím tu nejsou žádné příspěvky. Přidejte fotku práce a na webu se pod rezervací objeví galerie.',
    'No posts yet. Add a photo of your work and a slider appears below the booking on the site.'],
  add_post: ['Добавить пост', 'Přidat příspěvek', 'Add post'],
  new_post: ['Новый пост', 'Nový příspěvek', 'New post'],
  edit_post: ['Изменить пост', 'Upravit příspěvek', 'Edit post'],
  choose_photo: ['Выбрать фото', 'Vybrat fotku', 'Choose photo'],
  caption_ru: ['Подпись на русском', 'Popisek v ruštině', 'Caption in Russian'],
  caption_cs: ['Подпись на чешском', 'Popisek v češtině', 'Caption in Czech'],
  caption_en: ['Подпись на английском', 'Popisek v angličtině', 'Caption in English'],
  captions_help: ['Подписи можно не заполнять.', 'Popisky nejsou povinné.', 'Captions are optional.'],
  remove_post: ['Удалить пост', 'Smazat příspěvek', 'Delete post'],
  remove_post_sure: ['Точно удалить', 'Opravdu smazat', 'Yes, delete post'],
  close: ['Закрыть окно', 'Zavřít okno', 'Close window'],
  requests: ['Пожелания: {note}', 'Přání: {note}', 'Requests: {note}'],
  not_sent: ['Не отправилось: {error}', 'Neodesláno: {error}', 'Not sent: {error}'],
  cancel_booking: ['Отменить запись', 'Zrušit rezervaci', 'Cancel booking'],
  cancel_sure: ['Точно отменить', 'Opravdu zrušit', 'Yes, cancel booking'],
  cancel_mail: [
    'Клиент получит письмо об отмене, а время снова станет свободным.',
    'Klient dostane e-mail o zrušení a termín se znovu uvolní.',
    'The client gets a cancellation email and the time becomes free again.'],
  cancel_no_mail: [
    'Время снова станет свободным. Клиент не узнает об отмене сам, поэтому позвоните или напишите.',
    'Termín se znovu uvolní. Klient se o zrušení sám nedozví, proto mu zavolejte nebo napište.',
    'The time becomes free again. The client is not notified, so call or write to them.'],
  new_service: ['Новая услуга', 'Nová služba', 'New service'],
  edit_service: ['Изменить услугу', 'Upravit službu', 'Edit service'],
  name_ru: ['Название на русском', 'Název v ruštině', 'Name in Russian'],
  name_cs: ['Название на чешском', 'Název v češtině', 'Name in Czech'],
  name_en: ['Название на английском', 'Název v angličtině', 'Name in English'],
  names_help: [
    'Если перевода нет, клиент увидит название на другом языке.',
    'Pokud překlad chybí, klient uvidí název v jiném jazyce.',
    'If a translation is missing, clients see the name in another language.'],
  duration: ['Длительность в минутах', 'Délka v minutách', 'Duration in minutes'],
  price: ['Цена, например «800 Kč»', 'Cena, například „800 Kč“', 'Price, for example “800 Kč”'],
  save: ['Сохранить', 'Uložit', 'Save'],
  remove_service: ['Удалить услугу', 'Smazat službu', 'Delete service'],
  copy_title: ['Заменить часы следующей недели?', 'Nahradit hodiny příštího týdne?', 'Replace next week’s hours?'],
  copy_text: [
    'На следующей неделе уже есть открытые часы. Они заменятся часами этой недели. Записи клиентов останутся.',
    'Příští týden už má otevřené hodiny. Nahradí je hodiny tohoto týdne. Rezervace klientů zůstanou.',
    'Next week already has open hours. They will be replaced with this week’s hours. Client bookings stay.'],
  replace: ['Заменить', 'Nahradit', 'Replace'],
  keep: ['Оставить как есть', 'Ponechat', 'Keep as is'],
  setup_mail: [
    'Письма о записях пока не отправляются: почта не настроена. Заполните SMTP_USER и SMTP_PASS в файле .env.',
    'E-maily o rezervacích se zatím neposílají: pošta není nastavená. Vyplňte SMTP_USER a SMTP_PASS v souboru .env.',
    'Booking emails are not being sent yet because email is not set up. Fill in SMTP_USER and SMTP_PASS in the .env file.'],
  setup_calendar: [
    'Записи пока не попадают в Google Календарь. Как его подключить, написано в README.',
    'Rezervace se zatím neukládají do Google Kalendáře. Postup připojení je v README.',
    'Bookings are not added to Google Calendar yet. The README explains how to connect it.'],
  sync_failed: [
    'Не всё отправилось для записи «{name}»: {error}. Сайт повторяет попытку каждые 5 минут.',
    'U rezervace „{name}“ se neodeslalo vše: {error}. Web to zkouší znovu každých 5 minut.',
    'Not everything was sent for the booking “{name}”: {error}. The site retries every 5 minutes.'],

  // ошибки, коды приходят с сервера
  err_offline: ['Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.', 'Web není dostupný. Zkontrolujte připojení a zkuste to znovu.', 'Cannot reach the site. Check your connection and try again.'],
  err_server: ['Ошибка на сайте. Попробуйте ещё раз.', 'Na webu nastala chyba. Zkuste to znovu.', 'Something failed on the site. Try again.'],
  err_bad_request: ['Не получилось выполнить запрос. Обновите страницу.', 'Požadavek se nepodařilo zpracovat. Obnovte stránku.', 'The request could not be processed. Refresh the page.'],
  err_not_found: ['Страница не найдена.', 'Stránka nenalezena.', 'Page not found.'],
  err_service_gone: ['Такой услуги больше нет. Обновите страницу.', 'Tato služba už neexistuje. Obnovte stránku.', 'This service no longer exists. Refresh the page.'],
  err_time_taken: ['Это время только что заняли или закрыли. Выберите другое.', 'Tento termín byl právě obsazen nebo zavřen. Vyberte jiný.', 'This time was just taken or closed. Choose another one.'],
  err_already_cancelled: ['Эта запись уже отменена.', 'Tato rezervace už je zrušená.', 'This booking is already cancelled.'],
  err_many_bookings: ['Слишком много записей подряд. Попробуйте через час.', 'Příliš mnoho rezervací za sebou. Zkuste to za hodinu.', 'Too many bookings in a row. Try again in an hour.'],
  err_many_logins: ['Слишком много попыток. Подождите 15 минут.', 'Příliš mnoho pokusů. Počkejte 15 minut.', 'Too many attempts. Wait 15 minutes.'],
  err_password: ['Пароль не подошёл.', 'Heslo nesouhlasí.', 'That password is not correct.'],
  err_login: ['Войдите в админку.', 'Přihlaste se do správy.', 'Sign in to the admin.'],
  err_name: ['Напишите имя.', 'Vyplňte jméno.', 'Enter your name.'],
  err_phone: ['Проверьте номер телефона.', 'Zkontrolujte telefonní číslo.', 'Check the phone number.'],
  err_email: ['Проверьте адрес почты.', 'Zkontrolujte e-mailovou adresu.', 'Check the email address.'],
  err_service_name: ['Напишите название хотя бы на одном языке.', 'Vyplňte název alespoň v jednom jazyce.', 'Enter the name in at least one language.'],
  err_service_duration: ['Длительность должна быть от 30 до 600 минут и кратна 30.', 'Délka musí být 30 až 600 minut a násobek 30.', 'Duration must be 30 to 600 minutes, in steps of 30.'],
  err_photo: ['Не получилось открыть фото. Выберите файл JPG, PNG или WebP.', 'Fotku se nepodařilo otevřít. Vyberte soubor JPG, PNG nebo WebP.', 'This photo could not be opened. Choose a JPG, PNG or WebP file.'],
  err_too_big: ['Файл слишком большой. Выберите фото поменьше.', 'Soubor je příliš velký. Vyberte menší fotku.', 'The file is too large. Choose a smaller photo.'],
  err_post_gone: ['Этот пост уже удалён.', 'Tento příspěvek už je smazaný.', 'This post was already deleted.'],
  err_google_key: ['Google не принял ключ сервисного аккаунта', 'Google nepřijal klíč servisního účtu', 'Google rejected the service account key'],
  err_calendar_access: ['нет доступа к календарю, проверьте его ID и права сервисного аккаунта', 'chybí přístup ke kalendáři, zkontrolujte jeho ID a práva servisního účtu', 'no access to the calendar, check its ID and the service account permissions'],
};

function detect() {
  const asked = new URLSearchParams(location.search).get('lang');
  if (Object.hasOwn(LANGS, asked ?? '')) return asked;
  try { const saved = localStorage.getItem('lang'); if (Object.hasOwn(LANGS, saved ?? '')) return saved; } catch { /* хранилище закрыто */ }
  const near = { cs: 'cs', sk: 'cs', ru: 'ru', uk: 'ru', be: 'ru', en: 'en' };
  for (const l of navigator.languages ?? []) { const hit = near[l.slice(0, 2)]; if (hit) return hit; }
  return 'en';
}

export let lang = 'ru';
export const locale = () => LOCALES[lang];

export function t(key, values = {}) {
  const text = TEXTS[key]?.[ORDER.indexOf(lang)] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
}
export const errorText = (code) => (Object.hasOwn(TEXTS, `err_${code}`) ? t(`err_${code}`) : code);
export const pick = (names) => names[lang] || names.ru || names.cs || names.en || '';

function translatePage() {
  document.documentElement.lang = lang;
  for (const n of document.querySelectorAll('[data-t]')) n.textContent = t(n.dataset.t);
  for (const n of document.querySelectorAll('[data-t-label]')) n.setAttribute('aria-label', t(n.dataset.tLabel));
}

// Рисует переключатели во всех .langs и вызывает redraw после смены языка.
export function setupLanguage(redraw) {
  lang = detect();
  const boxes = document.querySelectorAll('.langs');
  const mark = () => boxes.forEach((box) => [...box.children].forEach((b) => b.setAttribute('aria-pressed', b.lang === lang)));
  for (const box of boxes) {
    box.setAttribute('role', 'group');
    box.dataset.tLabel = 'language';
    for (const [code, name] of Object.entries(LANGS)) {
      const b = document.createElement('button');
      Object.assign(b, { type: 'button', lang: code, title: name, textContent: code.toUpperCase() });
      b.setAttribute('aria-label', name);
      b.addEventListener('click', () => {
        lang = code;
        try { localStorage.setItem('lang', code); } catch { /* хранилище закрыто */ }
        translatePage(); mark(); redraw();
      });
      box.append(b);
    }
  }
  translatePage();
  mark();
  document.documentElement.classList.add('ready');
}
