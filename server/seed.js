import { getDb, nowIso } from './db.js';
import { config } from './config.js';
import { hashPassword } from './lib/crypto.js';

export const SAMPLE_CATEGORIES = [
  { name: 'مشتریان', color: '#E31B32', icon: 'users', key: 'customers' },
  { name: 'خریداران', color: '#F59E0B', icon: 'shopping-cart', key: 'buyers' },
  { name: 'ورزشکاران', color: '#10B981', icon: 'dumbbell', key: 'athletes' },
  { name: 'مربیان', color: '#3B82F6', icon: 'whistle', key: 'coaches' },
  { name: 'کارمندان', color: '#8B5CF6', icon: 'briefcase', key: 'employees' },
  { name: 'مدیران', color: '#EC4899', icon: 'crown', key: 'managers' },
  { name: 'نمایندگان', color: '#06B6D4', icon: 'handshake', key: 'representatives' },
  { name: 'مشتریان ویژه', color: '#D4A017', icon: 'star', key: 'vip' },
  { name: 'سایر', color: '#A1A1AA', icon: 'dots', key: 'other' },
];

// Fixed solar Iranian official holidays (Jalali month/day; these never shift).
export const OFFICIAL_HOLIDAYS = [
  { jm: 1, jd: 1, title: 'نوروز', holiday: true, desc: 'آغاز سال نو خورشیدی' },
  { jm: 1, jd: 2, title: 'نوروز', holiday: true, desc: 'تعطیل رسمی' },
  { jm: 1, jd: 3, title: 'نوروز', holiday: true, desc: 'تعطیل رسمی' },
  { jm: 1, jd: 4, title: 'نوروز', holiday: true, desc: 'تعطیل رسمی' },
  { jm: 1, jd: 12, title: 'روز جمهوری اسلامی', holiday: true, desc: 'تعطیل رسمی' },
  { jm: 1, jd: 13, title: 'سیزده‌به‌در', holiday: true, desc: 'روز طبیعت' },
  { jm: 3, jd: 14, title: 'رحلت امام خمینی', holiday: true, desc: 'تعطیل رسمی' },
  { jm: 3, jd: 15, title: 'قیام ۱۵ خرداد', holiday: true, desc: 'تعطیل رسمی' },
  { jm: 11, jd: 22, title: 'پیروزی انقلاب اسلامی', holiday: true, desc: '۲۲ بهمن' },
  { jm: 12, jd: 29, title: 'ملی شدن صنعت نفت', holiday: true, desc: '۲۹ اسفند' },
];

export function seedAdmin() {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0) return { created: false };
  if (config.isProd) {
    const missing = ['APP_SECRET', 'ADMIN_PASSWORD'].filter((k) => !process.env[k]);
    if (missing.length) {
      throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
    }
  }
  const now = nowIso();
  db.prepare('INSERT INTO users (username, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?)')
    .run(config.adminUsername, hashPassword(config.adminPassword, config.appSecret), now, now);
  return { created: true, username: config.adminUsername };
}

export function seedCategories() {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
  if (count > 0) return 0;
  const now = nowIso();
  const ins = db.prepare(
    'INSERT INTO categories (name, color, icon, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)'
  );
  for (const c of SAMPLE_CATEGORIES) ins.run(c.name, c.color, c.icon, now, now);
  return SAMPLE_CATEGORIES.length;
}

export function seedOccasions() {
  const db = getDb();
  const count = db.prepare(`SELECT COUNT(*) AS c FROM occasions WHERE type = 'official'`).get().c;
  if (count > 0) return 0;
  const now = nowIso();
  const ins = db.prepare(
    `INSERT INTO occasions (title, type, jalali_month, jalali_day, is_holiday, description, created_at, updated_at)
     VALUES (?, 'official', ?, ?, ?, ?, ?, ?)`
  );
  for (const h of OFFICIAL_HOLIDAYS) {
    ins.run(h.title, h.jm, h.jd, h.holiday ? 1 : 0, h.desc ?? null, now, now);
  }
  return OFFICIAL_HOLIDAYS.length;
}

/** Idempotent bootstrapping: creates the admin, sample categories and official holidays. */
export function seedAll() {
  const admin = seedAdmin();
  const cats = seedCategories();
  const occ = seedOccasions();
  return { admin, categories: cats, occasions: occ };
}
