import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok, ApiError } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';
import { runScheduler } from '../services/birthdayEngine.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const where = [];
  const params = [];
  if (req.query.status) {
    where.push('r.status = ?');
    params.push(req.query.status);
  }
  if (req.query.channel) {
    where.push('r.channel = ?');
    params.push(req.query.channel);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = getDb().prepare(`SELECT COUNT(*) AS c FROM scheduled_reminders r ${clause}`).get(...params).c;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.perPage, 10) || 25));
  const rows = getDb().prepare(
    `SELECT r.*, p.full_name, p.birth_month_jalali, p.birth_day_jalali
     FROM scheduled_reminders r JOIN people p ON p.id = r.person_id
     ${clause} ORDER BY r.scheduled_at DESC LIMIT ? OFFSET ?`
  ).all(...params, perPage, (page - 1) * perPage);
  ok(res, { reminders: rows, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) });
});

router.post('/run', asyncHandler(async (req, res) => {
  const result = await runScheduler();
  logActivity(req.user.id, 'reminders.run', 'reminder', null, result, req.ip);
  ok(res, result);
}));

router.post('/:id/retry', (req, res) => {
  const id = Number(req.params.id);
  const r = getDb().prepare('SELECT * FROM scheduled_reminders WHERE id = ?').get(id);
  if (!r) throw new ApiError(404, 'یادآوری یافت نشد');
  getDb().prepare(
    `UPDATE scheduled_reminders SET status = 'pending', error = NULL, retry_count = 0, updated_at = ? WHERE id = ?`
  ).run(new Date().toISOString(), id);
  logActivity(req.user.id, 'reminder.retry', 'reminder', id, null, req.ip);
  ok(res, { retried: true });
});

export default router;
