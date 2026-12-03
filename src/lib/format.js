import jalaali from 'jalaali-js';

export const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function faNum(input) {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[+d]);
}

export const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

export function jalaliToGregorian(jy, jm, jd) { return jalaali.toGregorian(jy, jm, jd); }
export function gregorianToJalali(gy, gm, gd) { return jalaali.toJalaali(gy, gm, gd); }
export function monthLength(jy, jm) { return jalaali.jalaaliMonthLength(jy, jm); }

export function fmtJalali(jy, jm, jd, persian = true) {
  const s = `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
  return persian ? faNum(s) : s;
}

export function jalaliToday() {
  const now = new Date();
  const shifted = new Date(now.getTime() + 3.5 * 3600 * 1000); // Asia/Tehran fixed +03:30
  return gregorianToJalali(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

export function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const s = new Date(d.getTime() + 3.5 * 3600 * 1000);
  const j = gregorianToJalali(s.getUTCFullYear(), s.getUTCMonth() + 1, s.getUTCDate());
  const date = fmtJalali(j.jy, j.jm, j.jd);
  const time = faNum(`${String(s.getUTCHours()).padStart(2, '0')}:${String(s.getUTCMinutes()).padStart(2, '0')}`);
  return `${date} — ${time}`;
}

export function genderFa(g) { return g === 'male' ? 'مرد' : g === 'female' ? 'زن' : g || ''; }
export function statusFa(s) { return { active: 'فعال', inactive: 'غیرفعال' }[s] || s; }
export function reminderTypeFa(t) { return { '10_day': '۱۰ روز قبل', '48_hour': '۴۸ ساعت قبل' }[t] || t; }
export function channelFa(c) { return c === 'telegram' ? 'تلگرام' : c === 'in_app' ? 'داخل برنامه' : c; }
