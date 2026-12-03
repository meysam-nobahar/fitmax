import { parseCookies } from '../lib/cookies.js';
import { verifySessionToken } from '../lib/session.js';
import { ApiError } from '../lib/http.js';
import { config } from '../config.js';

export function readSessionToken(req) {
  return parseCookies(req)[config.sessionCookieName] || null;
}

export function requireAuth(req, res, next) {
  const token = readSessionToken(req);
  if (!token) throw new ApiError(401, 'لطفاً وارد شوید');
  const session = verifySessionToken(token);
  if (!session) throw new ApiError(401, 'نشست منقضی شده است');
  req.user = { id: session.uid, username: session.un, sessionId: null };
  req.session = session;
  next();
}
