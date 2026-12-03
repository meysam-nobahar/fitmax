import { getDb, nowIso } from '../db.js';
import { seal, unseal } from './crypto.js';
import { config } from '../config.js';

const DEFAULTS = {
  reminders_enabled: '1',
  reminder_10_day_enabled: '1',
  reminder_48_hour_enabled: '1',
  birthday_notify_time: '09:00',
  telegram_enabled: '0',
  telegram_bot_token: '',
  telegram_chat_id: '',
};

const ENCRYPTED_KEYS = new Set(['telegram_bot_token']);

export function getSetting(key) {
  const row = getDb().prepare('SELECT value, is_encrypted FROM settings WHERE key = ?').get(key);
  if (!row) return DEFAULTS[key] ?? null;
  if (row.is_encrypted) return unseal(row.value, config.appSecret) ?? '';
  return row.value;
}

export function getSettingBool(key) {
  return getSetting(key) === '1';
}

export function getSettingInt(key, def = 0) {
  const v = parseInt(getSetting(key), 10);
  return Number.isFinite(v) ? v : def;
}

export function setSetting(key, value) {
  const encrypted = ENCRYPTED_KEYS.has(key);
  const stored = encrypted ? seal(String(value ?? ''), config.appSecret) : String(value ?? '');
  const now = nowIso();
  getDb().prepare(
    `INSERT INTO settings (key, value, is_encrypted, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, is_encrypted = excluded.is_encrypted, updated_at = excluded.updated_at`
  ).run(key, stored, encrypted ? 1 : 0, now, now);
}

export function deleteSetting(key) {
  getDb().prepare('DELETE FROM settings WHERE key = ?').run(key);
}

/** Mask a secret for safe display (never return the raw value). */
export function maskSecret(value) {
  if (!value) return '';
  if (value.length <= 6) return '••••••';
  return `${value.slice(0, 3)}…${value.slice(-4)}`;
}
