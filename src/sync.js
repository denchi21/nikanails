// Досылает письма и события календаря. Если почта или Google недоступны,
// запись клиента всё равно сохранена, а отправка повторится позже.
export function createSync({ store, mail, calendar, log = console.error }) {
  let running = null;
  let again = false;

  async function step(b, field, value, action, errors) {
    try { await action(b); store.mark(b.id, field, value); return true; } catch (e) {
      errors.push(e.message);
      log(`[${b.id}] ${field}: ${e.message}`);
      return false;
    }
  }

  async function pass() {
    for (const b of store.unsynced()) {
      const errors = [];
      if (!b.cancelled) {
        if (mail && !b.owner_mail) await step(b, 'owner_mail', 1, mail.mailOwner, errors);
        if (mail && !b.client_mail && b.email) await step(b, 'client_mail', 1, mail.mailClient, errors);
        // Пока отправлялись письма, запись могли отменить.
        if (calendar && !b.in_calendar && !store.isCancelled(b.id)) await step(b, 'in_calendar', 1, calendar.addEvent, errors);
      } else {
        if (calendar && b.in_calendar) await step(b, 'in_calendar', 0, calendar.removeEvent, errors);
        if (mail && !b.cancel_mail && b.client_mail) await step(b, 'cancel_mail', 1, mail.mailCancelled, errors);
      }
      const text = errors.join('; ');
      if (text !== b.sync_error) store.mark(b.id, 'sync_error', text);
    }
  }

  return function sync() {
    if (running) { again = true; return running; }
    running = (async () => {
      do { again = false; await pass(); } while (again);
    })().catch((e) => log(e)).finally(() => { running = null; });
    return running;
  };
}
