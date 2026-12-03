import jalaali from 'jalaali-js';

export const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input) {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[+d]);
}

export const PERSIAN_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

export const PERSIAN_WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

export function gregorianToJalali(gy, gm, gd) {
  return jalaali.toJalaali(gy, gm, gd); // {jy, jm, jd}
}

export function jalaliToGregorian(jy, jm, jd) {
  return jalaali.toGregorian(jy, jm, jd); // {gy, gm, gd}
}

export function jalaliMonthLength(jy, jm) {
  return jalaali.jalaaliMonthLength(jy, jm);
}

export function isLeapJalaliYear(jy) {
  return jalaali.isLeapJalaaliYear(jy);
}

export function isValidJalaliDate(jy, jm, jd) {
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) return false;
  if (jm < 1 || jm > 12) return false;
  if (jd < 1 || jd > jalaliMonthLength(jy, jm)) return false;
  if (jy < 1200 || jy > 1600) return false;
  return true;
}

export function formatJalali(jy, jm, jd, { persianDigits = true, pad = true } = {}) {
  const s = pad
    ? `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`
    : `${jy}/${jm}/${jd}`;
  return persianDigits ? toPersianDigits(s) : s;
}

export function jalaliMonthName(jm) {
  return PERSIAN_MONTHS[(jm - 1 + 12) % 12];
}

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function gregorianDateStr(gy, gm, gd) {
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

/**
 * Recurrence rule. A birthday recurs every Jalali year on the ORIGINAL Jalali
 * month/day (never the converted Gregorian month/day). The only date that can
 * overflow is Esfand 30 (اسفند ۳۰), which exists only in leap years; in a
 * non-leap year it is celebrated on Esfand 29 (the last day of the month).
 */
export function birthdayInJalaliYear(jy, birthMonth, birthDay) {
  const maxDay = jalaliMonthLength(jy, birthMonth);
  return { jy, jm: birthMonth, jd: Math.min(birthDay, maxDay) };
}

export function ageInJalaliYears(birth, today) {
  let age = today.jy - birth.jy;
  const hadBirthday = today.jm > birth.jm || (today.jm === birth.jm && today.jd >= birth.jd);
  if (!hadBirthday) age -= 1;
  return Math.max(0, age);
}
