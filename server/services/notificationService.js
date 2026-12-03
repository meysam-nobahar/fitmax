import { getDb, nowIso } from '../db.js';
import { logActivity } from '../lib/audit.js';

export function createNotification({ personId = null, title, body, type = 'birthday', link = null }) {
  return getDb().prepare(
    `INSERT INTO notifications (person_id, title, body, type, link, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(personId ?? null, title, body, type, link ?? null, nowIso()).lastInsertRowid;
}

export function markRead(id) {
  const r = getDb().prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND read_at IS NULL').run(nowIso(), id);
  return r.changes;
}

export function markAllRead() {
  return getDb().prepare('UPDATE notifications SET read_at = ? WHERE read_at IS NULL').run(nowIso()).changes;
}

export function unreadCount() {
  return getDb().prepare('SELECT COUNT(*) AS c FROM notifications WHERE read_at IS NULL').get().c;
}
