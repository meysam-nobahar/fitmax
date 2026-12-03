import { Router } from 'express';
import { getDb, nowIso } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok, ApiError } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';

const router = Router();
router.use(requireAuth);

function categoryCounts() {
  const rows = getDb().prepare(
    `SELECT c.id, COUNT(p.id) AS people_count
     FROM categories c LEFT JOIN people p ON p.category_id = c.id AND p.deleted_at IS NULL
     GROUP BY c.id`
  ).all();
  return new Map(rows.map((r) => [r.id, r.people_count]));
}

router.get('/', (req, res) => {
  const search = (req.query.search || '').toString().trim();
  const rows = search
    ? getDb().prepare('SELECT * FROM categories WHERE deleted_at IS NULL AND name LIKE ? ORDER BY name').all(`%${search}%`)
    : getDb().prepare('SELECT * FROM categories WHERE deleted_at IS NULL ORDER BY id').all();
  const counts = categoryCounts();
  ok(res, { categories: rows.map((r) => ({ ...r, people_count: counts.get(r.id) || 0 })) });
});

router.post('/', asyncHandler(async (req, res) => {
  const { name, color, icon } = req.body || {};
  if (!name || !String(name).trim()) throw new ApiError(400, 'نام دسته‌بندی الزامی است');
  const now = nowIso();
  const info = getDb().prepare(
    'INSERT INTO categories (name, color, icon, is_active, created_at, updated_at) VALUES (?,?,?,1,?,?)'
  ).run(String(name).trim(), color || '#E31B32', icon || 'users', now, now);
  logActivity(req.user.id, 'category.create', 'category', info.lastInsertRowid, { name }, req.ip);
  ok(res, { category: getDb().prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid) }, 201);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT * FROM categories WHERE id = ? AND deleted_at IS NULL').get(id);
  if (!existing) throw new ApiError(404, 'دسته‌بندی یافت نشد');
  const { name, color, icon, is_active } = req.body || {};
  const nextName = name !== undefined ? String(name).trim() : existing.name;
  if (!nextName) throw new ApiError(400, 'نام دسته‌بندی الزامی است');
  getDb().prepare(
    'UPDATE categories SET name=?, color=?, icon=?, is_active=?, updated_at=? WHERE id=?'
  ).run(
    nextName,
    color ?? existing.color,
    icon ?? existing.icon,
    is_active === undefined ? existing.is_active : (is_active ? 1 : 0),
    nowIso(),
    id
  );
  logActivity(req.user.id, 'category.update', 'category', id, { name: nextName }, req.ip);
  ok(res, { category: getDb().prepare('SELECT * FROM categories WHERE id = ?').get(id) });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT * FROM categories WHERE id = ? AND deleted_at IS NULL').get(id);
  if (!existing) throw new ApiError(404, 'دسته‌بندی یافت نشد');
  const peopleCount = getDb().prepare('SELECT COUNT(*) AS c FROM people WHERE category_id = ? AND deleted_at IS NULL').get(id).c;
  const reassignTo = req.query.reassignTo ? Number(req.query.reassignTo) : null;
  if (peopleCount > 0) {
    if (!reassignTo) throw new ApiError(409, 'این دسته‌بندی دارای افراد است؛ ابتدا آن‌ها را به دسته دیگری منتقل کنید');
    const target = getDb().prepare('SELECT id FROM categories WHERE id = ? AND deleted_at IS NULL').get(reassignTo);
    if (!target) throw new ApiError(400, 'دسته مقصد نامعتبر است');
    getDb().prepare('UPDATE people SET category_id = ?, updated_at = ? WHERE category_id = ?').run(reassignTo, nowIso(), id);
  }
  getDb().prepare('UPDATE categories SET deleted_at = ? WHERE id = ?').run(nowIso(), id);
  logActivity(req.user.id, 'category.delete', 'category', id, { peopleCount, reassignTo }, req.ip);
  ok(res, { deleted: true, peopleCount, reassignTo });
}));

export default router;
