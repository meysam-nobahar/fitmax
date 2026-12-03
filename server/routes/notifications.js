import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok, ApiError } from '../lib/http.js';
import { markRead, markAllRead, unreadCount } from '../services/notificationService.js';

const router = Router();
router.use(requireAuth);

router.get('/unread-count', (req, res) => {
  ok(res, { count: unreadCount() });
});

router.get('/', (req, res) => {
  const filter = req.query.filter || 'all';
  let where = '';
  if (filter === 'unread') where = 'WHERE read_at IS NULL';
  else if (filter === 'read') where = 'WHERE read_at IS NOT NULL';

  const total = getDb().prepare(`SELECT COUNT(*) AS c FROM notifications ${where}`).get().c;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.perPage, 10) || 25));
  const rows = getDb().prepare(
    `SELECT * FROM notifications ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`
  ).all(perPage, (page - 1) * perPage);

  ok(res, {
    notifications: rows,
    total,
    page,
    perPage,
    pages: Math.max(1, Math.ceil(total / perPage)),
    unread: unreadCount(),
  });
});

router.post('/read-all', (req, res) => {
  ok(res, { updated: markAllRead() });
});

router.post('/:id/read', (req, res) => {
  ok(res, { updated: markRead(Number(req.params.id)) });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = getDb().prepare('SELECT id FROM notifications WHERE id = ?').get(id);
  if (!existing) throw new ApiError(404, 'اعلان یافت نشد');
  getDb().prepare('DELETE FROM notifications WHERE id = ?').run(id);
  ok(res, { deleted: true });
});

export default router;
