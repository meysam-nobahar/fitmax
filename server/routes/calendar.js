import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { ok, ApiError } from '../lib/http.js';
import {
  jalaliToGregorian,
  gregorianToJalali,
  jalaliMonthLength,
  jalaliMonthName,
  gregorianDateStr,
  formatJalali,
  PERSIAN_WEEKDAYS,
} from '../lib/jalaali.js';
import { tehranLocalParts } from '../lib/time.js';

const router = Router();
router.use(requireAuth);

function weekdayOf(gy, gm, gd) {
  // JS getDay(): 0=Sun..6=Sat; Persian week: 0=Sat..6=Fri
  const js = new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay();
  return (js + 1) % 7;
}

router.get('/', (req, res) => {
  const today = tehranLocalParts();
  const todayJ = gregorianToJalali(today.year, today.month, today.day);

  const year = parseInt(req.query.year, 10) || todayJ.jy;
  const month = parseInt(req.query.month, 10) || todayJ.jm;
  if (month < 1 || month > 12) throw new ApiError(400, 'ماه نامعتبر است');
  const length = jalaliMonthLength(year, month);

  const occasions = getDb().prepare(
    'SELECT * FROM occasions WHERE deleted_at IS NULL AND jalali_month = ?'
  ).all(month);

  const birthdays = getDb().prepare(
    `SELECT p.id, p.full_name, p.birth_month_jalali, p.birth_day_jalali, p.birth_year_jalali, p.gender,
            c.name AS category_name, c.color AS category_color
     FROM people p LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.deleted_at IS NULL AND p.birth_month_jalali = ?`
  ).all(month);

  const days = [];
  for (let d = 1; d <= length; d += 1) {
    const g = jalaliToGregorian(year, month, d);
    const greg = gregorianDateStr(g.gy, g.gm, g.gd);
    const dayOccasions = occasions
      .filter((o) => o.jalali_day === d && (o.jalali_year == null || o.jalali_year === year))
      .map((o) => ({
        id: o.id, title: o.title, type: o.type, is_holiday: !!o.is_holiday, description: o.description,
      }));
    const dayBirthdays = birthdays.filter((b) => b.birth_day_jalali === d);
    days.push({
      day: d,
      weekday: PERSIAN_WEEKDAYS[weekdayOf(g.gy, g.gm, g.gd)],
      gregorian: greg,
      isToday: year === todayJ.jy && month === todayJ.jm && d === todayJ.jd,
      isHoliday: dayOccasions.some((o) => o.is_holiday),
      occasions: dayOccasions,
      birthdays: dayBirthdays.map((b) => ({
        id: b.id, full_name: b.full_name, gender: b.gender, category_name: b.category_name, category_color: b.category_color,
        birth_jalali: formatJalali(b.birth_year_jalali, b.birth_month_jalali, b.birth_day_jalali),
      })),
    });
  }

  ok(res, {
    year,
    month,
    monthName: jalaliMonthName(month),
    length,
    today: { jy: todayJ.jy, jm: todayJ.jm, jd: todayJ.jd },
    days,
  });
});

export default router;
