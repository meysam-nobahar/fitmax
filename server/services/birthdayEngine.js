import { getDb } from '../db.js';
import {
  birthdayInJalaliYear,
  jalaliToGregorian,
  gregorianToJalali,
  gregorianDateStr,
} from '../lib/jalaali.js';
import { tehranLocalParts, utcFromTehran, parseTime } from '../lib/time.js';
import { getSetting } from '../lib/settings.js';
import { deliverDueReminders } from './reminderDelivery.js';

const DAY_MS = 24 * 3600 * 1000;

/**
 * The next birthday occurrence for a person on or after the given Tehran date.
 * `today` is a {jy, jm, jd} triple.
 */
export function upcomingBirthdayFor(person, today) {
  let jy = today.jy;
  let cand = birthdayInJalaliYear(jy, person.birth_month_jalali, person.birth_day_jalali);
  const past = cand.jm < today.jm || (cand.jm === today.jm && cand.jd < today.jd);
  if (past) {
    jy += 1;
    cand = birthdayInJalaliYear(jy, person.birth_month_jalali, person.birth_day_jalali);
  }
  const g = jalaliToGregorian(cand.jy, cand.jm, cand.jd);
  return {
    jy: cand.jy,
    jm: cand.jm,
    jd: cand.jd,
    gregorian: gregorianDateStr(g.gy, g.gm, g.gd),
  };
}

/**
 * Reminder scheduling plan. Both reminders fire at the configured notification
 * time in Asia/Tehran: the 10-day reminder 10 days before the birthday, the
 * 48-hour reminder exactly 48 hours before the birthday's notification time.
 */
export function reminderPlan(birthdayGregorian, notifyTime) {
  const [by, bm, bd] = birthdayGregorian.split('-').map(Number);
  const { hour, minute } = parseTime(notifyTime);
  const birthdayUtc = utcFromTehran(by, bm, bd, hour, minute);
  return {
    '10_day': new Date(birthdayUtc.getTime() - 10 * DAY_MS).toISOString(),
    '48_hour': new Date(birthdayUtc.getTime() - 48 * 3600 * 1000).toISOString(),
  };
}

export function idempotencyKey(personId, birthdayYear, reminderType, channel) {
  return `${personId}:${birthdayYear}:${reminderType}:${channel}`;
}

/**
 * Generate persistent upcoming reminders for all active, non-archived people.
 * Idempotent: a unique idempotency key prevents duplicate rows.
 */
export function generateReminders({ now = new Date(), horizonDays = 45 } = {}) {
  const db = getDb();
  if (getSetting('reminders_enabled') === '0') return { created: 0, checked: 0 };

  const notifyTime = getSetting('birthday_notify_time') || '09:00';
  const r10 = getSetting('reminder_10_day_enabled') !== '0';
  const r48 = getSetting('reminder_48_hour_enabled') !== '0';

  const today = tehranLocalParts(now);
  const todayJ = gregorianToJalali(today.year, today.month, today.day);

  const people = db.prepare(
    `SELECT * FROM people WHERE deleted_at IS NULL AND status = 'active'`
  ).all();

  const insert = db.prepare(
    `INSERT INTO scheduled_reminders
     (person_id, birthday_year, birthday_date_gregorian, reminder_type, channel, scheduled_at, status, retry_count, idempotency_key, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?, ?)`
  );

  let created = 0;
  for (const p of people) {
    const upcoming = upcomingBirthdayFor(p, todayJ);
    const plan = reminderPlan(upcoming.gregorian, notifyTime);
    const types = [];
    if (r10) types.push('10_day');
    if (r48) types.push('48_hour');

    for (const type of types) {
      const scheduledMs = Date.parse(plan[type]);
      if (scheduledMs > now.getTime() + horizonDays * DAY_MS) continue; // too far ahead
      for (const channel of ['telegram', 'in_app']) {
        const key = idempotencyKey(p.id, upcoming.jy, type, channel);
        const exists = db.prepare('SELECT id FROM scheduled_reminders WHERE idempotency_key = ?').get(key);
        if (exists) continue;
        const nowIso = now.toISOString();
        try {
          insert.run(p.id, upcoming.jy, upcoming.gregorian, type, channel, plan[type], key, nowIso, nowIso);
          created += 1;
        } catch (e) {
          // unique-constraint race: already present
        }
      }
    }
  }
  return { created, checked: people.length };
}

/** Recover reminders stuck in 'processing' from a previous crash. */
export function recoverStuckReminders({ now = new Date(), maxAgeMs = 10 * 60 * 1000 } = {}) {
  const db = getDb();
  const cutoff = new Date(now.getTime() - maxAgeMs).toISOString();
  return db.prepare(
    `UPDATE scheduled_reminders SET status = 'pending', updated_at = ?
     WHERE status = 'processing' AND updated_at < ?`
  ).run(now.toISOString(), cutoff).changes;
}

export async function runScheduler({ now = new Date(), horizonDays = 45 } = {}) {
  const recovered = recoverStuckReminders({ now });
  const generated = generateReminders({ now, horizonDays });
  const delivered = await deliverDueReminders({ now });
  return { recovered, generated, delivered };
}
