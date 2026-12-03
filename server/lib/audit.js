import { getDb } from '../db.js';

export function logActivity(userId, action, entityType = null, entityId = null, details = null, ip = null) {
  try {
    getDb().prepare(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, ip, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId ?? null,
      action,
      entityType,
      entityId ?? null,
      details != null ? JSON.stringify(details) : null,
      ip ?? null,
      new Date().toISOString()
    );
  } catch (e) {
    console.error('[audit] failed to log activity:', e);
  }
}
