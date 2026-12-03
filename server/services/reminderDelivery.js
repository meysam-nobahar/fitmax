import { getDb } from '../db.js';
import { createNotification } from './notificationService.js';
import { sendTelegramMessage, buildBirthdayMessage, telegramConfig } from './telegramService.js';
import { birthdayInJalaliYear, formatJalali } from '../lib/jalaali.js';

function logDelivery(r, status, error) {
  getDb().prepare(
    `INSERT INTO notification_logs (reminder_id, person_id, channel, status, error, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(r.id, r.person_id, r.channel, status, error ? String(error).slice(0, 500) : null, new Date().toISOString());
}

function deliverInApp(r) {
  const upcoming = birthdayInJalaliYear(r.birthday_year, r.birth_month_jalali, r.birth_day_jalali);
  const dateStr = formatJalali(upcoming.jy, upcoming.jm, upcoming.jd, { persianDigits: true });
  const label = r.reminder_type === '10_day' ? '۱۰ روز' : '۴۸ ساعت';
  createNotification({
    personId: r.person_id,
    title: '🎂 یادآوری تولد',
    body: `تولد «${r.full_name}» تا ${label} دیگر نزدیک است (${dateStr}).`,
    type: 'birthday',
    link: `#/people/${r.person_id}`,
  });
}

async function deliverTelegram(r) {
  const cfg = telegramConfig();
  if (!cfg.enabled) throw new Error('تلگرام غیرفعال است');
  const upcoming = birthdayInJalaliYear(r.birthday_year, r.birth_month_jalali, r.birth_day_jalali);
  const dateStr = formatJalali(upcoming.jy, upcoming.jm, upcoming.jd, { persianDigits: false });
  const msg = buildBirthdayMessage({
    person: { full_name: r.full_name },
    categoryName: r.category_name,
    birthdayJalali: dateStr,
    reminderType: r.reminder_type,
  });
  await sendTelegramMessage(msg);
}

/**
 * Deliver every due reminder. Each reminder is claimed atomically (status ->
 * 'processing') so concurrent runs cannot double-send; the two channels are
 * delivered independently, so a Telegram failure never blocks the in-app
 * notification and vice versa.
 */
export async function deliverDueReminders({ now = new Date(), maxRetries = 3 } = {}) {
  const db = getDb();
  const nowIso = now.toISOString();
  const due = db.prepare(
    `SELECT r.*, p.full_name, p.birth_month_jalali, p.birth_day_jalali,
            c.name AS category_name
     FROM scheduled_reminders r
     JOIN people p ON p.id = r.person_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE (r.status = 'pending' OR (r.status = 'failed' AND r.retry_count < ?))
       AND r.scheduled_at <= ?
     ORDER BY r.scheduled_at ASC`
  ).all(maxRetries, nowIso);

  let sent = 0;
  let failed = 0;
  for (const r of due) {
    const claim = db.prepare(
      `UPDATE scheduled_reminders SET status = 'processing', updated_at = ? WHERE id = ? AND status IN ('pending','failed')`
    ).run(nowIso, r.id);
    if (claim.changes === 0) continue;

    try {
      if (r.channel === 'in_app') deliverInApp(r);
      else await deliverTelegram(r);

      db.prepare(
        `UPDATE scheduled_reminders SET status = 'sent', delivered_at = ?, updated_at = ?, error = NULL WHERE id = ?`
      ).run(nowIso, nowIso, r.id);
      logDelivery(r, 'success', null);
      sent += 1;
    } catch (e) {
      db.prepare(
        `UPDATE scheduled_reminders SET status = 'failed', retry_count = retry_count + 1, error = ?, updated_at = ? WHERE id = ?`
      ).run(String(e.message).slice(0, 500), nowIso, r.id);
      logDelivery(r, 'failed', e.message);
      failed += 1;
    }
  }
  return { sent, failed };
}
