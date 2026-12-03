import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { ok } from '../lib/http.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.perPage, 10) || 50));
  const total = getDb().prepare('SELECT COUNT(*) AS c FROM activity_logs').get().c;
  const rows = getDb().prepare(
    `SELECT a.*, u.username FROM activity_logs a LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC LIMIT ? OFFSET ?`
  ).all(perPage, (page - 1) * perPage);
  ok(res, { logs: rows, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) });
});

export default router;
