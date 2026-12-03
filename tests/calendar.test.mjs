import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gregorianToJalali,
  jalaliToGregorian,
  jalaliMonthLength,
  isLeapJalaliYear,
  isValidJalaliDate,
  birthdayInJalaliYear,
  ageInJalaliYears,
} from '../server/lib/jalaali.js';
import { upcomingBirthdayFor, reminderPlan, idempotencyKey } from '../server/services/birthdayEngine.js';

test('Jalali <-> Gregorian conversion round-trips known dates', () => {
  assert.deepEqual(gregorianToJalali(2024, 3, 20), { jy: 1403, jm: 1, jd: 1 });
  assert.deepEqual(jalaliToGregorian(1403, 1, 1), { gy: 2024, gm: 3, gd: 20 });
  assert.deepEqual(gregorianToJalali(2024, 3, 21), { jy: 1403, jm: 1, jd: 2 });
  // round-trip stability across a range
  for (let y = 1395; y <= 1410; y += 1) {
    for (let m = 1; m <= 12; m += 1) {
      const len = jalaliMonthLength(y, m);
      const g = jalaliToGregorian(y, m, len);
      assert.deepEqual(gregorianToJalali(g.gy, g.gm, g.gd), { jy: y, jm: m, jd: len });
    }
  }
});

test('Leap years and Esfand length are correct', () => {
  assert.equal(isLeapJalaliYear(1403), true);
  assert.equal(isLeapJalaliYear(1402), false);
  assert.equal(jalaliMonthLength(1403, 12), 30);
  assert.equal(jalaliMonthLength(1402, 12), 29);
});

test('Esfand 30 birthday clamps to Esfand 29 in a non-leap year', () => {
  assert.deepEqual(birthdayInJalaliYear(1403, 12, 30), { jy: 1403, jm: 12, jd: 30 }); // leap: stays 30
  assert.deepEqual(birthdayInJalaliYear(1402, 12, 30), { jy: 1402, jm: 12, jd: 29 }); // non-leap: clamps to 29
  assert.deepEqual(birthdayInJalaliYear(1402, 6, 15), { jy: 1402, jm: 6, jd: 15 }); // normal day unchanged
});

test('Impossible Jalali dates are rejected', () => {
  assert.equal(isValidJalaliDate(1403, 12, 30), true);
  assert.equal(isValidJalaliDate(1402, 12, 30), false);
  assert.equal(isValidJalaliDate(1402, 7, 31), false); // Mehr has 30 days
  assert.equal(isValidJalaliDate(1402, 13, 1), false);
  assert.equal(isValidJalaliDate(1402, 0, 1), false);
  assert.equal(isValidJalaliDate(1402, 6, 0), false);
});

test('Age is computed from the full Jalali birth date', () => {
  // birthday already passed this year
  assert.equal(ageInJalaliYears({ jy: 1370, jm: 6, jd: 15 }, { jy: 1405, jm: 9, jd: 11 }), 35);
  // birthday not yet reached this year
  assert.equal(ageInJalaliYears({ jy: 1370, jm: 12, jd: 1 }, { jy: 1405, jm: 9, jd: 11 }), 34);
  // birthday today
  assert.equal(ageInJalaliYears({ jy: 1370, jm: 9, jd: 11 }, { jy: 1405, jm: 9, jd: 11 }), 35);
});

test('upcoming birthday uses the original Jalali month/day (not the Gregorian repeat)', () => {
  const person = { birth_month_jalali: 12, birth_day_jalali: 30 }; // Esfand 30
  // On Esfand 1 of a leap year (1403), the next occurrence is Esfand 30 of that year.
  const inLeap = upcomingBirthdayFor(person, { jy: 1403, jm: 12, jd: 1 });
  assert.equal(inLeap.jd, 30);
  assert.equal(inLeap.jy, 1403);
  // On the day after Esfand 29 in a NON-leap year (1402/12/30), Esfand-30 birthday
  // is already over this year, so it rolls to next year's (leap) Esfand 30.
  const afterNonLeap = upcomingBirthdayFor(person, { jy: 1402, jm: 12, jd: 30 });
  assert.equal(afterNonLeap.jy, 1403);
  assert.equal(afterNonLeap.jd, 30);
});

test('reminderPlan: 10-day reminder is 10 days before, 48h is exactly 48h before', () => {
  const plan = reminderPlan('2025-01-01', '09:00');
  const birthdayUtc = Date.parse('2025-01-01T05:30:00Z'); // 09:00 Tehran = 05:30 UTC
  assert.equal(Date.parse(plan['10_day']), birthdayUtc - 10 * 24 * 3600 * 1000);
  assert.equal(Date.parse(plan['48_hour']), birthdayUtc - 48 * 3600 * 1000);
});

test('idempotency key is stable and unique per channel', () => {
  const k1 = idempotencyKey(7, 1405, '10_day', 'telegram');
  const k2 = idempotencyKey(7, 1405, '10_day', 'in_app');
  assert.equal(k1, '7:1405:10_day:telegram');
  assert.equal(k2, '7:1405:10_day:in_app');
  assert.notEqual(k1, k2);
});
