import { config } from '../config.js';

export function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k) out[k] = safeDecode(part.slice(idx + 1).trim());
  }
  return out;
}

function safeDecode(v) {
  try { return decodeURIComponent(v); } catch { return v; }
}

export function setSessionCookie(res, token) {
  const secure = config.isProd ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${config.sessionCookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(config.sessionTtlMs / 1000)}${secure}`);
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie',
    `${config.sessionCookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}
