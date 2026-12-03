import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config.js';

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

/**
 * Accepts a base64 data URL (data:image/png;base64,...) and writes it into the
 * uploads directory. Returns a public path (/uploads/<name>) or null when empty.
 * Throws on invalid type / oversized payload.
 */
export function saveProfileImage(dataUrl) {
  if (!dataUrl) return null;
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl).trim());
  if (!m) throw Object.assign(new Error('فرمت تصویر نامعتبر است'), { status: 400 });
  const mime = m[1];
  const ext = ALLOWED[mime];
  if (!ext) throw Object.assign(new Error('فقط تصاویر PNG، JPEG یا WebP مجاز هستند'), { status: 400 });
  const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
  if (buf.length > MAX_BYTES) throw Object.assign(new Error('حجم تصویر نباید بیشتر از ۲ مگابایت باشد'), { status: 400 });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  fs.writeFileSync(path.join(config.uploadsDir, name), buf);
  return `/uploads/${name}`;
}
