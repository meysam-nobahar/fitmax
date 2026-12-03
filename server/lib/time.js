import { config } from '../config.js';

export const TEHRAN_OFFSET_MS = config.tehranOffsetMinutes * 60 * 1000;

/** Shift a UTC Date into a "Tehran wall-clock" representation (UTC fields + offset). */
export function toTehran(dateUtc = new Date()) {
  return new Date(dateUtc.getTime() + TEHRAN_OFFSET_MS);
}

/** Current Tehran-local calendar parts (Gregorian). */
export function tehranLocalParts(dateUtc = new Date()) {
  const d = toTehran(dateUtc);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    weekday: d.getUTCDay(),
  };
}

/** Build a UTC Date from Tehran wall-clock components. */
export function utcFromTehran(y, m, d, hh = 0, mm = 0, ss = 0) {
  const wall = Date.UTC(y, m - 1, d, hh, mm, ss);
  return new Date(wall - TEHRAN_OFFSET_MS);
}

export function parseTime(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '09:00').trim());
  if (!m) return { hour: 9, minute: 0 };
  const hour = Math.max(0, Math.min(23, parseInt(m[1], 10)));
  const minute = Math.max(0, Math.min(59, parseInt(m[2], 10)));
  return { hour, minute };
}

export function formatTehran(isoUtc) {
  if (!isoUtc) return '';
  const d = toTehran(new Date(isoUtc));
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
