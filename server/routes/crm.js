import { Router } from 'express';
import { getDb, nowIso } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { ApiError, asyncHandler, ok } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';

const router = Router();
router.use(requireAuth);

const STAGES = new Set(['lead', 'member', 'client', 'partner', 'athlete']);
const PRIORITIES = new Set(['low', 'normal', 'high']);
const INTERACTION_TYPES = new Set(['note', 'call', 'meeting', 'message']);

function ensurePerson(personId) {
  const person = getDb().prepare('SELECT id FROM people WHERE id = ? AND deleted_at IS NULL').get(personId);
  if (!person) throw new ApiError(404, 'فرد یافت نشد');
}

function relationshipFor(personId) {
  return getDb().prepare(
    `SELECT r.*, u.username AS owner_username
     FROM person_relationships r LEFT JOIN users u ON u.id = r.owner_user_id
     WHERE r.person_id = ?`
  ).get(personId);
}

router.get('/overview', (req, res) => {
  const db = getDb();
  const openFollowups = db.prepare(
    `SELECT f.*, p.full_name, p.profile_image, c.name AS category_name, c.color AS category_color
     FROM followups f
     JOIN people p ON p.id = f.person_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE f.status = 'open' AND p.deleted_at IS NULL
     ORDER BY f.due_at ASC LIMIT 12`
  ).all();
  const counts = db.prepare(
    `SELECT
       SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_count,
       SUM(CASE WHEN status = 'open' AND due_at <= ? THEN 1 ELSE 0 END) AS due_count
     FROM followups`
  ).get(nowIso());
  ok(res, { followups: openFollowups, openCount: Number(counts?.open_count || 0), dueCount: Number(counts?.due_count || 0) });
});

router.get('/people/:id', (req, res) => {
  const personId = Number(req.params.id);
  ensurePerson(personId);
  const db = getDb();
  const relationship = relationshipFor(personId);
  const interactions = db.prepare(
    `SELECT i.*, u.username FROM person_interactions i LEFT JOIN users u ON u.id = i.user_id
     WHERE i.person_id = ? ORDER BY i.created_at DESC LIMIT 30`
  ).all(personId);
  const followups = db.prepare(
    `SELECT * FROM followups WHERE person_id = ? ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, due_at ASC LIMIT 30`
  ).all(personId);
  ok(res, { relationship, interactions, followups });
});

router.put('/people/:id/relationship', asyncHandler(async (req, res) => {
  const personId = Number(req.params.id);
  ensurePerson(personId);
  const { stage = 'member', priority = 'normal', next_followup_at = null } = req.body || {};
  if (!STAGES.has(stage) || !PRIORITIES.has(priority)) throw new ApiError(400, 'وضعیت رابطه یا اولویت معتبر نیست');
  const now = nowIso();
  getDb().prepare(
    `INSERT INTO person_relationships (person_id, owner_user_id, stage, priority, next_followup_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(person_id) DO UPDATE SET owner_user_id=excluded.owner_user_id, stage=excluded.stage,
       priority=excluded.priority, next_followup_at=excluded.next_followup_at, updated_at=excluded.updated_at`
  ).run(personId, req.user.id, stage, priority, next_followup_at || null, now, now);
  logActivity(req.user.id, 'crm.relationship.update', 'person', personId, { stage, priority }, req.ip);
  ok(res, { relationship: relationshipFor(personId) });
}));

router.post('/people/:id/interactions', asyncHandler(async (req, res) => {
  const personId = Number(req.params.id);
  ensurePerson(personId);
  const { type, body } = req.body || {};
  if (!INTERACTION_TYPES.has(type)) throw new ApiError(400, 'نوع تعامل معتبر نیست');
  if (!String(body || '').trim()) throw new ApiError(400, 'متن تعامل الزامی است');
  const now = nowIso();
  const info = getDb().prepare(
    'INSERT INTO person_interactions (person_id, user_id, type, body, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(personId, req.user.id, type, String(body).trim(), now);
  getDb().prepare(
    `INSERT INTO person_relationships (person_id, owner_user_id, last_contact_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(person_id) DO UPDATE SET last_contact_at=excluded.last_contact_at, updated_at=excluded.updated_at`
  ).run(personId, req.user.id, now, now, now);
  logActivity(req.user.id, 'crm.interaction.create', 'person', personId, { type }, req.ip);
  ok(res, { interaction: getDb().prepare('SELECT * FROM person_interactions WHERE id = ?').get(info.lastInsertRowid) }, 201);
}));

router.post('/people/:id/followups', asyncHandler(async (req, res) => {
  const personId = Number(req.params.id);
  ensurePerson(personId);
  const { title, due_at } = req.body || {};
  if (!String(title || '').trim() || !due_at) throw new ApiError(400, 'عنوان و زمان پیگیری الزامی است');
  const due = new Date(due_at);
  if (Number.isNaN(due.getTime())) throw new ApiError(400, 'زمان پیگیری معتبر نیست');
  const now = nowIso();
  const info = getDb().prepare(
    'INSERT INTO followups (person_id, owner_user_id, title, due_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(personId, req.user.id, String(title).trim(), due.toISOString(), now, now);
  getDb().prepare(
    `INSERT INTO person_relationships (person_id, owner_user_id, next_followup_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(person_id) DO UPDATE SET next_followup_at=excluded.next_followup_at, updated_at=excluded.updated_at`
  ).run(personId, req.user.id, due.toISOString(), now, now);
  logActivity(req.user.id, 'crm.followup.create', 'person', personId, { title: String(title).trim() }, req.ip);
  ok(res, { followup: getDb().prepare('SELECT * FROM followups WHERE id = ?').get(info.lastInsertRowid) }, 201);
}));

router.post('/followups/:id/complete', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const current = getDb().prepare('SELECT * FROM followups WHERE id = ?').get(id);
  if (!current) throw new ApiError(404, 'پیگیری یافت نشد');
  const now = nowIso();
  getDb().prepare('UPDATE followups SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?').run('done', now, now, id);
  logActivity(req.user.id, 'crm.followup.complete', 'person', current.person_id, { followupId: id }, req.ip);
  ok(res, { completed: true });
}));

export default router;
