import crypto from 'node:crypto';
import { config } from '../config.js';

// Sessions are stateless: the cookie carries a signed payload, so any server
// instance can verify it without a shared session table. This is required on
// serverless hosts, where each instance has its own ephemeral SQLite file.

function sign(payload) {
  return crypto.createHmac('sha256', config.appSecret).update(payload).digest('base64url');
}

export function createSessionToken(user) {
  const payload = Buffer.from(JSON.stringify({
    uid: user.id,
    un: user.username,
    iat: Date.now(),
    exp: Date.now() + config.sessionTtlMs,
  })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

/** Returns the session payload, or null when the token is missing, forged or expired. */
export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;

  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length) return null;
  if (!crypto.timingSafeEqual(expected, actual)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.uid || !data.exp || data.exp <= Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}
