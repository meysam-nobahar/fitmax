import { getDb } from '../db.js';
import { sha256hex } from '../lib/crypto.js';
import { parseCookies } from '../lib/cookies.js';
import { ApiError } from '../lib/http.js';
import { config } from '../config.js';

export function readSessionToken(req) {
  return parseCookies(req)[config.sessionCookieName] || null;
}

export function requireAuth(req, res, next) {
  const token = readSessionToken(req);
  if (!token) throw new ApiError(401, 'لطفاً وارد شوید');
  const tokenHash = sha256hex(token);
  const row = getDb().prepare(
    `SELECT s.id AS session_id, s.user_id, s.expires_at, u.username
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`
  ).get(tokenHash);
  if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
    throw new ApiError(401, 'نشست منقضی شده است');
  }
  req.user = { id: row.user_id, username: row.username, sessionId: row.session_id };
  req.session = row;
  next();
}
