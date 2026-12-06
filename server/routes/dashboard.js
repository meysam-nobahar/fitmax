import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { ok } from '../lib/http.js';
import {
  gregorianToJalali,
  jalaliToGregorian,
  jalaliMonthLength,
  gregorianDateStr,
  formatJalali,
  birthdayInJalaliYear,
} from '../lib/jalaali.js';
import { tehranLocalParts, utcFromTehran } from '../lib/time.js';
import { upcomingBirthdayFor } from '../services/birthdayEngine.js';

const router = Router();
router.use(requireAuth);

const DAY_MS = 24 * 3600 * 1000;

export function dashboardData() {
  const db = getDb();
  const t = tehranLocalParts();
  const todayJ = gregorianToJalali(t.year, t.month, t.day);
  const todayGreg = gregorianDateStr(t.year, t.month, t.day);

  const people = db.prepare(
    `SELECT p.*, c.name AS category_name FROM people p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.deleted_at IS NULL`
  ).all();

  const totalPeople = people.length;
  const totalActive = people.filter((p) => p.status === 'active').length;

  const catRows = db.prepare(
    `SELECT c.id, c.name, c.color, COUNT(p.id) AS count
     FROM categories c LEFT JOIN people p ON p.category_id = c.id AND p.deleted_at IS NULL
     WHERE c.deleted_at IS NULL
     GROUP BY c.id ORDER BY COUNT(p.id) DESC, c.id ASC`
  ).all();
  const byName = {};
  for (const r of catRows) byName[r.name] = r.count;

  // New registrations in the current Jalali month.
  const monthLen = jalaliMonthLength(todayJ.jy, todayJ.jm);
  const gStart = jalaliToGregorian(todayJ.jy, todayJ.jm, 1);
  const gEnd = jalaliToGregorian(todayJ.jy, todayJ.jm, monthLen);
  const monthStart = utcFromTehran(gStart.gy, gStart.gm, gStart.gd, 0, 0, 0).toISOString();
  const monthEnd = utcFromTehran(gEnd.gy, gEnd.gm, gEnd.gd, 23, 59, 59).toISOString();
  const newThisMonth = db.prepare(
    'SELECT COUNT(*) AS c FROM people WHERE deleted_at IS NULL AND created_at >= ? AND created_at <= ?'
  ).get(monthStart, monthEnd).c;

  // Birthday recurrence for each active person this Jalali year.
  const todayBirthdays = [];
  const upcoming = [];
  const within48 = [];
  for (const p of people) {
    if (p.status !== 'active') continue;
    const thisYear = birthdayInJalaliYear(todayJ.jy, p.birth_month_jalali, p.birth_day_jalali);
    const up = upcomingBirthdayFor(p, todayJ);
    const daysUntil = Math.round((Date.parse(up.gregorian + 'T00:00:00Z') - Date.parse(todayGreg + 'T00:00:00Z')) / DAY_MS);
    const rec = {
      id: p.id,
      full_name: p.full_name,
      gender: p.gender,
      phone: p.phone,
      category_name: p.category_name,
      age_next: up.jy - p.birth_year_jalali,
      birthday_jalali: formatJalali(up.jy, up.jm, up.jd),
      birthday_gregorian: up.gregorian,
      days_until: daysUntil,
      is_today: daysUntil === 0,
    };
    if (thisYear.jm === todayJ.jm && thisYear.jd === todayJ.jd) todayBirthdays.push(rec);
    if (daysUntil >= 0 && daysUntil <= 2) within48.push(rec);
    if (daysUntil >= 0 && daysUntil <= 30) upcoming.push(rec);
  }
  upcoming.sort((a, b) => a.days_until - b.days_until);
  within48.sort((a, b) => a.days_until - b.days_until);
  todayBirthdays.sort((a, b) => a.full_name.localeCompare(b.full_name, 'fa'));

  const birthdaysThisMonth = db.prepare(
    'SELECT COUNT(*) AS c FROM people WHERE deleted_at IS NULL AND status = \'active\' AND birth_month_jalali = ?'
  ).get(todayJ.jm).c;

  const latestPeople = db.prepare(
    `SELECT p.id, p.full_name, p.gender, p.status, p.created_at, c.name AS category_name, c.color AS category_color
     FROM people p LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.deleted_at IS NULL ORDER BY p.created_at DESC LIMIT 6`
  ).all();

  const recentNotifications = db.prepare(
    'SELECT * FROM notifications ORDER BY created_at DESC LIMIT 8'
  ).all();

  return {
    today: todayJ,
    totalPeople,
    totalActive,
    newThisMonth,
    birthdaysThisMonth,
    namedStats: {
      customers: byName['مشتریان'] || 0,
      athletes: byName['ورزشکاران'] || 0,
      employees: byName['کارمندان'] || 0,
    },
    categoryDistribution: catRows,
    todayBirthdays: todayBirthdays.slice(0, 20),
    upcomingBirthdays: upcoming.slice(0, 20),
    within48h: within48.slice(0, 20),
    latestPeople,
    recentNotifications,
  };
}

router.get('/', (req, res) => {
  ok(res, dashboardData());
});

export default router;
