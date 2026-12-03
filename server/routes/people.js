import { Router } from 'express';
import { getDb, nowIso } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok, ApiError } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';
import { saveProfileImage } from '../lib/upload.js';
import {
  jalaliToGregorian,
  gregorianToJalali,
  isValidJalaliDate,
  gregorianDateStr,
  formatJalali,
  ageInJalaliYears,
} from '../lib/jalaali.js';
import { tehranLocalParts } from '../lib/time.js';
import { upcomingBirthdayFor } from '../services/birthdayEngine.js';

const router = Router();
router.use(requireAuth);

function normalizePhone(p) {
  if (!p) return null;
  return String(p).replace(/[\s\-()]/g, '').replace(/^0/, '');
}

export function todayJalali() {
  const t = tehranLocalParts();
  return gregorianToJalali(t.year, t.month, t.day);
}

/** Validate and normalise the Jalali birth-date input; returns stored fields. */
function parseBirthDate(body) {
  const b = body.birth || {};
  const jy = Number(body.birth_year_jalali ?? b.year);
  const jm = Number(body.birth_month_jalali ?? b.month);
  const jd = Number(body.birth_day_jalali ?? b.day);
  if (!isValidJalaliDate(jy, jm, jd)) throw new ApiError(400, 'تاریخ تولد شمسی نامعتبر است');
  const g = jalaliToGregorian(jy, jm, jd);
  return {
    birth_year_jalali: jy,
    birth_month_jalali: jm,
    birth_day_jalali: jd,
    birth_calendar: 'jalali',
    birth_date_gregorian: gregorianDateStr(g.gy, g.gm, g.gd),
  };
}

function validatePersonBody(body) {
  const fullName = String(body.full_name || '').trim();
  if (!fullName) throw new ApiError(400, 'نام و نام خانوادگی الزامی است');
  const gender = body.gender;
  if (!['male', 'female'].includes(gender)) throw new ApiError(400, 'جنسیت باید مرد یا زن باشد');
  let categoryId = null;
  if (body.category_id != null) {
    categoryId = Number(body.category_id);
    const cat = getDb().prepare('SELECT id FROM categories WHERE id = ? AND deleted_at IS NULL').get(categoryId);
    if (!cat) throw new ApiError(400, 'دسته‌بندی انتخاب‌شده نامعتبر است');
  }
  const status = body.status === 'inactive' ? 'inactive' : 'active';
  const phone = body.phone ? normalizePhone(body.phone) : null;
  return { fullName, gender, categoryId, status, phone };
}

export function peopleSelectBase() {
  return `
    SELECT p.*, c.name AS category_name, c.color AS category_color
    FROM people p
    LEFT JOIN categories c ON c.id = p.category_id
  `;
}

export function buildFilters(query) {
  const where = [];
  const params = [];
  const search = (query.search || '').toString().trim();
  const phone = (query.phone || '').toString().trim();

  if (query.includeArchived === '1' || query.includeArchived === 'true') {
    // show everything (including archived)
  } else {
    where.push('p.deleted_at IS NULL');
  }

  if (search) {
    where.push('(p.full_name LIKE ? OR p.phone LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (phone) {
    where.push('p.phone LIKE ?');
    params.push(`%${normalizePhone(phone)}%`);
  }
  if (query.category) {
    where.push('p.category_id = ?');
    params.push(Number(query.category));
  }
  if (query.gender && ['male', 'female'].includes(query.gender)) {
    where.push('p.gender = ?');
    params.push(query.gender);
  }
  if (query.status === 'active' || query.status === 'inactive') {
    where.push('p.status = ?');
    params.push(query.status);
  }
  if (query.birthdayMonth) {
    where.push('p.birth_month_jalali = ?');
    params.push(Number(query.birthdayMonth));
  }
  return { where: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

export function decoratePerson(p, todayJ) {
  const age = ageInJalaliYears(
    { jy: p.birth_year_jalali, jm: p.birth_month_jalali, jd: p.birth_day_jalali },
    todayJ
  );
  const upcoming = upcomingBirthdayFor(p, todayJ);
  return {
    ...p,
    age,
    birthday_jalali: formatJalali(p.birth_year_jalali, p.birth_month_jalali, p.birth_day_jalali),
    upcoming_birthday_jalali: formatJalali(upcoming.jy, upcoming.jm, upcoming.jd),
    upcoming_birthday_gregorian: upcoming.gregorian,
    is_archived: !!p.deleted_at,
  };
}

router.get('/duplicates', (req, res) => {
  const rows = getDb().prepare(
    `SELECT p.*, c.name AS category_name FROM people p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.phone IS NOT NULL AND p.phone != '' AND p.deleted_at IS NULL
     ORDER BY p.phone, p.id`
  ).all();
  const byPhone = new Map();
  for (const r of rows) {
    const key = normalizePhone(r.phone);
    if (!byPhone.has(key)) byPhone.set(key, []);
    byPhone.get(key).push(r);
  }
  const groups = [...byPhone.values()].filter((g) => g.length > 1);
  ok(res, { groups });
});

router.get('/', (req, res) => {
  const { where, params } = buildFilters(req.query);

  let orderBy = 'p.created_at DESC';
  const sort = (req.query.sort || 'created_desc').toString();
  const sortMap = {
    name_asc: 'p.full_name ASC',
    name_desc: 'p.full_name DESC',
    created_desc: 'p.created_at DESC',
    created_asc: 'p.created_at ASC',
    age_asc: 'p.birth_date_gregorian DESC',
    age_desc: 'p.birth_date_gregorian ASC',
  };
  if (sortMap[sort]) orderBy = sortMap[sort];

  const total = getDb().prepare(`SELECT COUNT(*) AS c FROM people p ${where}`).get(...params).c;

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const perPage = Math.min(200, Math.max(1, parseInt(req.query.perPage, 10) || 25));
  const offset = (page - 1) * perPage;

  const rows = getDb().prepare(
    `${peopleSelectBase()} ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`
  ).all(...params, perPage, offset);

  const todayJ = todayJalali();
  ok(res, {
    people: rows.map((p) => decoratePerson(p, todayJ)),
    total,
    page,
    perPage,
    pages: Math.max(1, Math.ceil(total / perPage)),
  });
});

router.post('/', asyncHandler(async (req, res) => {
  const v = validatePersonBody(req.body || {});
  const b = parseBirthDate(req.body || {});
  const profileImage = req.body.profile_image ? saveProfileImage(req.body.profile_image) : null;
  const now = nowIso();
  const info = getDb().prepare(
    `INSERT INTO people
     (full_name, gender, category_id, birth_date_gregorian, birth_year_jalali, birth_month_jalali, birth_day_jalali, birth_calendar, phone, profile_image, description, status, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(
    v.fullName, v.gender, v.categoryId, b.birth_date_gregorian,
    b.birth_year_jalali, b.birth_month_jalali, b.birth_day_jalali, b.birth_calendar,
    v.phone, profileImage, req.body.description || null, v.status, now, now
  );
  const id = info.lastInsertRowid;

  const duplicates = v.phone
    ? getDb().prepare('SELECT id, full_name, phone FROM people WHERE phone = ? AND id != ? AND deleted_at IS NULL').all(v.phone, id)
    : [];

  logActivity(req.user.id, 'person.create', 'person', id, { full_name: v.fullName }, req.ip);
  ok(res, { person: getDb().prepare(`${peopleSelectBase()} WHERE p.id = ?`).get(id), duplicates }, 201);
}));

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const p = getDb().prepare(`${peopleSelectBase()} WHERE p.id = ?`).get(id);
  if (!p) throw new ApiError(404, 'فرد یافت نشد');
  const todayJ = todayJalali();
  const reminders = getDb().prepare(
    'SELECT * FROM scheduled_reminders WHERE person_id = ? ORDER BY scheduled_at DESC LIMIT 20'
  ).all(id);
  const notifications = getDb().prepare(
    'SELECT * FROM notifications WHERE person_id = ? ORDER BY created_at DESC LIMIT 20'
  ).all(id);
  ok(res, { person: decoratePerson(p, todayJ), reminders, notifications });
});

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT * FROM people WHERE id = ? AND deleted_at IS NULL').get(id);
  if (!existing) throw new ApiError(404, 'فرد یافت نشد');
  const v = validatePersonBody({ ...existing, ...(req.body || {}) });
  const b = parseBirthDate({
    birth_year_jalali: req.body.birth_year_jalali ?? existing.birth_year_jalali,
    birth_month_jalali: req.body.birth_month_jalali ?? existing.birth_month_jalali,
    birth_day_jalali: req.body.birth_day_jalali ?? existing.birth_day_jalali,
  });
  const profileImage = req.body.profile_image ? saveProfileImage(req.body.profile_image) : existing.profile_image;
  const description = req.body.description !== undefined ? (req.body.description || null) : existing.description;

  getDb().prepare(
    `UPDATE people SET full_name=?, gender=?, category_id=?, birth_date_gregorian=?, birth_year_jalali=?, birth_month_jalali=?, birth_day_jalali=?, birth_calendar=?, phone=?, profile_image=?, description=?, status=?, updated_at=? WHERE id=?`
  ).run(
    v.fullName, v.gender, v.categoryId, b.birth_date_gregorian,
    b.birth_year_jalali, b.birth_month_jalali, b.birth_day_jalali, b.birth_calendar,
    v.phone, profileImage, description, v.status, nowIso(), id
  );
  logActivity(req.user.id, 'person.update', 'person', id, { full_name: v.fullName }, req.ip);
  ok(res, { person: getDb().prepare(`${peopleSelectBase()} WHERE p.id = ?`).get(id) });
}));

router.post('/:id/archive', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT * FROM people WHERE id = ?').get(id);
  if (!existing) throw new ApiError(404, 'فرد یافت نشد');
  getDb().prepare('UPDATE people SET deleted_at = ?, updated_at = ? WHERE id = ?').run(nowIso(), nowIso(), id);
  getDb().prepare("DELETE FROM scheduled_reminders WHERE person_id = ? AND status IN ('pending','processing')").run(id);
  logActivity(req.user.id, 'person.archive', 'person', id, null, req.ip);
  ok(res, { archived: true });
}));

router.post('/:id/restore', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT * FROM people WHERE id = ?').get(id);
  if (!existing) throw new ApiError(404, 'فرد یافت نشد');
  getDb().prepare('UPDATE people SET deleted_at = NULL, updated_at = ? WHERE id = ?').run(nowIso(), id);
  logActivity(req.user.id, 'person.restore', 'person', id, null, req.ip);
  ok(res, { restored: true });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT * FROM people WHERE id = ?').get(id);
  if (!existing) throw new ApiError(404, 'فرد یافت نشد');
  getDb().prepare('DELETE FROM people WHERE id = ?').run(id);
  logActivity(req.user.id, 'person.delete_permanent', 'person', id, { full_name: existing.full_name }, req.ip);
  ok(res, { deleted: true });
}));

router.post('/bulk', asyncHandler(async (req, res) => {
  const { action, ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) throw new ApiError(400, 'هیچ رکوردی انتخاب نشده است');
  const placeholders = ids.map(() => '?').join(',');
  const db = getDb();
  let affected = 0;
  const now = nowIso();

  if (action === 'archive') {
    const r = db.prepare(`UPDATE people SET deleted_at = ?, updated_at = ? WHERE id IN (${placeholders})`).run(now, now, ...ids);
    affected = r.changes;
    db.prepare(`DELETE FROM scheduled_reminders WHERE person_id IN (${placeholders}) AND status IN ('pending','processing')`).run(...ids);
  } else if (action === 'restore') {
    affected = db.prepare(`UPDATE people SET deleted_at = NULL, updated_at = ? WHERE id IN (${placeholders})`).run(now, ...ids).changes;
  } else if (action === 'activate') {
    affected = db.prepare(`UPDATE people SET status = 'active', updated_at = ? WHERE id IN (${placeholders})`).run(now, ...ids).changes;
  } else if (action === 'deactivate') {
    affected = db.prepare(`UPDATE people SET status = 'inactive', updated_at = ? WHERE id IN (${placeholders})`).run(now, ...ids).changes;
  } else if (action === 'delete') {
    affected = db.prepare(`DELETE FROM people WHERE id IN (${placeholders})`).run(...ids).changes;
  } else {
    throw new ApiError(400, 'عملیات نامعتبر است');
  }

  logActivity(req.user.id, `person.bulk.${action}`, 'person', null, { ids, affected }, req.ip);
  ok(res, { affected });
}));

export default router;
