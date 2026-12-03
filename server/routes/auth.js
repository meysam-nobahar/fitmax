import { Router } from 'express';
import { getDb, nowIso } from '../db.js';
import { hashPassword, verifyPassword, randomToken, sha256hex } from '../lib/crypto.js';
import { setSessionCookie, clearSessionCookie } from '../lib/cookies.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { asyncHandler, ok, ApiError } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';

const router = Router();

router.post('/login', rateLimit({ windowMs: 60_000, max: 10, keyFn: (req) => 'login:' + req.ip }), asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) throw new ApiError(400, 'نام کاربری و رمز عبور الزامی است');
  const name = String(username).trim();
  const user = getDb().prepare('SELECT * FROM users WHERE username = ?').get(name);
  if (!user || !verifyPassword(password, user.password_hash, config.appSecret)) {
    logActivity(null, 'auth.login_failed', 'user', null, { username: name }, req.ip);
    throw new ApiError(401, 'نام کاربری یا رمز عبور نادرست است');
  }
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + config.sessionTtlMs).toISOString();
  getDb().prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ip, user_agent) VALUES (?,?,?,?,?,?)')
    .run(sha256hex(token), user.id, nowIso(), expiresAt, req.ip, req.headers['user-agent'] || null);
  setSessionCookie(res, token);
  logActivity(user.id, 'auth.login', 'user', user.id, null, req.ip);
  ok(res, { user: { id: user.id, username: user.username } });
}));

router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  getDb().prepare('DELETE FROM sessions WHERE id = ?').run(req.user.sessionId);
  clearSessionCookie(res);
  logActivity(req.user.id, 'auth.logout', 'user', req.user.id, null, req.ip);
  ok(res, { loggedOut: true });
}));

router.get('/me', requireAuth, (req, res) => {
  ok(res, { user: { id: req.user.id, username: req.user.username } });
});

router.post('/change-password', requireAuth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) throw new ApiError(400, 'رمز فعلی و رمز جدید الزامی است');
  if (String(newPassword).length < 8) throw new ApiError(400, 'رمز جدید باید حداقل ۸ کاراکتر باشد');
  const user = getDb().prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(currentPassword, user.password_hash, config.appSecret)) {
    throw new ApiError(400, 'رمز فعلی نادرست است');
  }
  getDb().prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(hashPassword(newPassword, config.appSecret), nowIso(), req.user.id);
  getDb().prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(req.user.id, req.user.sessionId);
  logActivity(req.user.id, 'auth.change_password', 'user', req.user.id, null, req.ip);
  ok(res, { changed: true });
}));

export default router;
