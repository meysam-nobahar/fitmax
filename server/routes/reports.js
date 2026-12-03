import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';
import { toCsv, buildXlsx } from '../services/exportService.js';
import { buildFilters, peopleSelectBase, decoratePerson, todayJalali } from './people.js';
import {
  gregorianToJalali,
  jalaliMonthLength,
  jalaliMonthName,
  formatJalali,
} from '../lib/jalaali.js';
import { tehranLocalParts } from '../lib/time.js';

const router = Router();
router.use(requireAuth);

const GENDER_FA = { male: 'مرد', female: 'زن' };
const STATUS_FA = { active: 'فعال', inactive: 'غیرفعال' };

async function sendExport(res, format, filename, headers, rows) {
  if (format === 'xlsx') {
    const buf = await buildXlsx(filename, headers, rows);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);
    res.send(buf);
  } else {
    const csv = toCsv([headers, ...rows]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    res.send(csv);
  }
}

const PEOPLE_HEADERS = [
  'نام و نام خانوادگی', 'جنسیت', 'دسته‌بندی', 'تاریخ تولد (شمسی)',
  'تاریخ تولد (میلادی)', 'سن', 'موبایل', 'وضعیت', 'توضیحات', 'تاریخ ثبت',
];

function personRows(people, todayJ) {
  return people.map((p) => [
    p.full_name,
    GENDER_FA[p.gender] || p.gender,
    p.category_name || '',
    formatJalali(p.birth_year_jalali, p.birth_month_jalali, p.birth_day_jalali),
    p.birth_date_gregorian,
    decoratePerson(p, todayJ).age,
    p.phone || '',
    STATUS_FA[p.status] || p.status,
    p.description || '',
    p.created_at ? p.created_at.slice(0, 10) : '',
  ]);
}

router.get('/summary', (req, res) => {
  const db = getDb();
  const todayJ = todayJalali();

  const gender = db.prepare(
    `SELECT gender, COUNT(*) AS count FROM people WHERE deleted_at IS NULL GROUP BY gender`
  ).all();

  const category = db.prepare(
    `SELECT c.name, c.color, COUNT(p.id) AS count
     FROM categories c LEFT JOIN people p ON p.category_id = c.id AND p.deleted_at IS NULL
     WHERE c.deleted_at IS NULL GROUP BY c.id ORDER BY COUNT(p.id) DESC`
  ).all();

  const year = parseInt(req.query.year, 10) || todayJ.jy;
  const monthly = [];
  for (let m = 1; m <= 12; m += 1) {
    const c = db.prepare(
      'SELECT COUNT(*) AS count FROM people WHERE deleted_at IS NULL AND birth_month_jalali = ?'
    ).get(m).c;
    monthly.push({ month: m, name: jalaliMonthName(m), count: c });
  }

  const delivery = db.prepare(
    `SELECT channel, status, COUNT(*) AS count FROM notification_logs
     WHERE created_at >= datetime('now', '-30 days') GROUP BY channel, status`
  ).all();

  ok(res, { gender, category, year, monthly, delivery });
});

router.get('/people', asyncHandler(async (req, res) => {
  const format = (req.query.format === 'xlsx' ? 'xlsx' : 'csv');
  const { where, params } = buildFilters(req.query);
  let rows;
  if (req.query.ids) {
    const ids = String(req.query.ids).split(',').map((s) => parseInt(s, 10)).filter(Number.isFinite);
    const placeholders = ids.map(() => '?').join(',');
    rows = getDb().prepare(`${peopleSelectBase()} WHERE p.id IN (${placeholders})`).all(...ids);
  } else {
    rows = getDb().prepare(`${peopleSelectBase()} ${where} ORDER BY p.full_name ASC`).all(...params);
  }
  const todayJ = todayJalali();
  logActivity(req.user.id, 'report.export_people', 'report', null, { count: rows.length, format }, req.ip);
  await sendExport(res, format, 'fitmax-people', PEOPLE_HEADERS, personRows(rows, todayJ));
}));

router.get('/birthdays', asyncHandler(async (req, res) => {
  const format = (req.query.format === 'xlsx' ? 'xlsx' : 'csv');
  const todayJ = todayJalali();
  const month = parseInt(req.query.month, 10);
  const year = parseInt(req.query.year, 10) || todayJ.jy;

  let where = 'WHERE p.deleted_at IS NULL';
  const params = [];
  if (month >= 1 && month <= 12) {
    where += ' AND p.birth_month_jalali = ?';
    params.push(month);
  }
  const rows = getDb().prepare(
    `${peopleSelectBase()} ${where} ORDER BY p.birth_month_jalali, p.birth_day_jalali`
  ).all(...params);

  const headers = ['نام و نام خانوادگی', 'جنسیت', 'دسته‌بندی', 'تاریخ تولد (شمسی)', 'سن', 'موبایل', 'وضعیت'];
  const data = rows.map((p) => [
    p.full_name,
    GENDER_FA[p.gender] || p.gender,
    p.category_name || '',
    formatJalali(p.birth_year_jalali, p.birth_month_jalali, p.birth_day_jalali),
    decoratePerson(p, todayJ).age,
    p.phone || '',
    STATUS_FA[p.status] || p.status,
  ]);
  logActivity(req.user.id, 'report.export_birthdays', 'report', null, { month, count: rows.length, format }, req.ip);
  await sendExport(res, format, `fitmax-birthdays-${month ? String(month).padStart(2, '0') : 'all'}`, headers, data);
}));

router.get('/notifications', asyncHandler(async (req, res) => {
  const format = (req.query.format === 'xlsx' ? 'xlsx' : 'csv');
  const rows = getDb().prepare(
    `SELECT l.channel, l.status, l.error, l.created_at, p.full_name, r.reminder_type
     FROM notification_logs l
     LEFT JOIN people p ON p.id = l.person_id
     LEFT JOIN scheduled_reminders r ON r.id = l.reminder_id
     ORDER BY l.created_at DESC`
  ).all();
  const headers = ['زمان', 'کانال', 'وضعیت', 'نوع یادآوری', 'فرد', 'خطا'];
  const data = rows.map((l) => [
    l.created_at ? l.created_at.slice(0, 19).replace('T', ' ') : '',
    l.channel === 'telegram' ? 'تلگرام' : 'داخل برنامه',
    l.status === 'success' ? 'موفق' : 'ناموفق',
    l.reminder_type === '10_day' ? '۱۰ روز' : l.reminder_type === '48_hour' ? '۴۸ ساعت' : '',
    l.full_name || '',
    l.error || '',
  ]);
  logActivity(req.user.id, 'report.export_notifications', 'report', null, { count: rows.length, format }, req.ip);
  await sendExport(res, format, 'fitmax-notifications', headers, data);
}));

export default router;
