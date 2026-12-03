import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok, ApiError } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';
import {
  jalaliToGregorian,
  isValidJalaliDate,
  gregorianDateStr,
  jalaliMonthLength,
} from '../lib/jalaali.js';

const router = Router();
router.use(requireAuth);

function mapOccasion(r) {
  return {
    id: r.id,
    title: r.title,
    type: r.type,
    jalali_year: r.jalali_year,
    jalali_month: r.jalali_month,
    jalali_day: r.jalali_day,
    is_holiday: !!r.is_holiday,
    description: r.description,
  };
}

router.get('/', (req, res) => {
  const type = req.query.type;
  let rows;
  if (type === 'official' || type === 'custom') {
    rows = getDb().prepare('SELECT * FROM occasions WHERE deleted_at IS NULL AND type = ? ORDER BY jalali_month, jalali_day').all(type);
  } else {
    rows = getDb().prepare('SELECT * FROM occasions WHERE deleted_at IS NULL ORDER BY jalali_month, jalali_day').all();
  }
  ok(res, { occasions: rows.map(mapOccasion) });
});

function validateOccasion(body) {
  const title = String(body.title || '').trim();
  if (!title) throw new ApiError(400, 'عنوان مناسبت الزامی است');
  const jm = Number(body.jalali_month);
  const jd = Number(body.jalali_day);
  const jy = body.jalali_year ? Number(body.jalali_year) : null;
  if (!isValidJalaliDate(jy ?? 1403, jm, jd)) throw new ApiError(400, 'تاریخ شمسی نامعتبر است');
  return { title, jm, jd, jy, type: body.type === 'official' ? 'official' : 'custom', isHoliday: body.is_holiday ? 1 : 0, description: body.description || null };
}

router.post('/', asyncHandler(async (req, res) => {
  const v = validateOccasion(req.body || {});
  const now = new Date().toISOString();
  const info = getDb().prepare(
    'INSERT INTO occasions (title, type, jalali_year, jalali_month, jalali_day, is_holiday, description, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)'
  ).run(v.title, v.type, v.jy, v.jm, v.jd, v.isHoliday, v.description, now, now);
  logActivity(req.user.id, 'occasion.create', 'occasion', info.lastInsertRowid, { title: v.title }, req.ip);
  ok(res, { occasion: getDb().prepare('SELECT * FROM occasions WHERE id = ?').get(info.lastInsertRowid) }, 201);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT * FROM occasions WHERE id = ? AND deleted_at IS NULL').get(id);
  if (!existing) throw new ApiError(404, 'مناسبت یافت نشد');
  const v = validateOccasion({ ...existing, ...(req.body || {}) });
  getDb().prepare(
    'UPDATE occasions SET title=?, type=?, jalali_year=?, jalali_month=?, jalali_day=?, is_holiday=?, description=?, updated_at=? WHERE id=?'
  ).run(v.title, v.type, v.jy, v.jm, v.jd, v.isHoliday, v.description, new Date().toISOString(), id);
  logActivity(req.user.id, 'occasion.update', 'occasion', id, { title: v.title }, req.ip);
  ok(res, { occasion: getDb().prepare('SELECT * FROM occasions WHERE id = ?').get(id) });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT * FROM occasions WHERE id = ? AND deleted_at IS NULL').get(id);
  if (!existing) throw new ApiError(404, 'مناسبت یافت نشد');
  getDb().prepare('UPDATE occasions SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  logActivity(req.user.id, 'occasion.delete', 'occasion', id, { title: existing.title }, req.ip);
  ok(res, { deleted: true });
}));

export default router;
