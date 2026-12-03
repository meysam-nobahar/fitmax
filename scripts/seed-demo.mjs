// Seed 40 realistic demo people across all categories, with varied Jalali
// birth dates (several upcoming within the reminder window). Uses the HTTP API
// so the data is created exactly as the UI would create it.
import { config } from '../server/config.js';
import { tehranLocalParts } from '../server/lib/time.js';
import { gregorianToJalali, jalaliToGregorian } from '../server/lib/jalaali.js';

const BASE = process.env.BASE_URL || config.publicBaseUrl;

const MALE = ['علی', 'محمد', 'رضا', 'حسین', 'مهدی', 'امیر', 'سعید', 'مجید', 'کامران', 'آرش', 'بهرام', 'پویا', 'داریوش', 'فرهاد', 'نیما', 'بابک', 'کیانوش', 'سینا', 'شهاب', 'امید'];
const FEMALE = ['مریم', 'زهرا', 'فاطمه', 'سارا', 'نرگس', 'الهام', 'شیوا', 'لیلا', 'مهسا', 'پریسا', 'نگار', 'رویا', 'آیدا', 'شیرین', 'غزل', 'مینا', 'نازنین', 'ترانه', 'یاسمن', 'رها'];
const LAST = ['رضایی', 'احمدی', 'محمدی', 'کریمی', 'حسینی', 'موسوی', 'قاسمی', 'عباسی', 'صادقی', 'نوری', 'شریفی', 'جعفری', 'کاظمی', 'رحیمی', 'توکلی'];

function addDays(jy, jm, jd, n) {
  const g = jalaliToGregorian(jy, jm, jd);
  const d = new Date(Date.UTC(g.gy, g.gm - 1, g.gd));
  d.setUTCDate(d.getUTCDate() + n);
  return gregorianToJalali(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

async function login() {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: config.adminUsername, password: config.adminPassword }),
  });
  if (!res.ok) throw new Error(`login failed: ${res.status}`);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  return cookie;
}

async function main() {
  const cookie = await login();
  const api = async (method, p, body) => {
    const res = await fetch(`${BASE}${p}`, {
      method,
      headers: { 'content-type': 'application/json', cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && res.status !== 201) throw new Error(`${p}: ${res.status} ${data.error || ''}`);
    return data.data;
  };

  const cats = (await api('GET', '/api/categories')).categories;
  const today = tehranLocalParts();
  const todayJ = gregorianToJalali(today.year, today.month, today.day);

  const people = [];
  for (let i = 0; i < 40; i += 1) {
    const female = i % 2 === 1;
    const first = female ? FEMALE[i % FEMALE.length] : MALE[i % MALE.length];
    const last = LAST[i % LAST.length];
    const cat = cats[i % cats.length];

    // Distribute birth dates:
    //   0-2   -> today / +1 / +2 (48h window)
    //   3-4   -> +10 days (10-day reminder due now)
    //   5-9   -> +11..+30 days (upcoming)
    //   rest  -> spread across the year
    let bd;
    if (i <= 2) bd = addDays(todayJ.jy, todayJ.jm, todayJ.jd, i);
    else if (i <= 4) bd = addDays(todayJ.jy, todayJ.jm, todayJ.jd, 10);
    else if (i <= 9) bd = addDays(todayJ.jy, todayJ.jm, todayJ.jd, 10 + (i - 4) * 4);
    else {
      bd = { jy: todayJ.jy - 20 - (i % 35), jm: (i % 12) + 1, jd: (i * 7 % 28) + 1 };
    }

    const phone = `09${String(10 + (i * 7) % 90).padStart(2, '0')}${String(1000000 + i * 137913).slice(0, 7)}`;

    const body = {
      full_name: `${first} ${last}`,
      gender: female ? 'female' : 'male',
      category_id: cat.id,
      birth: { year: bd.jy, month: bd.jm, day: bd.jd },
      phone,
      description: i % 5 === 0 ? 'نمونه دادهٔ آزمایشی' : undefined,
      // Keep the upcoming-birthday window (i < 10) active so reminders fire;
      // a few inactive people only among the spread-out group.
      status: (i >= 10 && i % 6 === 5) ? 'inactive' : 'active',
    };
    await api('POST', '/api/people', body);
    people.push(body.full_name);
  }

  console.log(`Seeded ${people.length} people across ${cats.length} categories.`);
  console.log('Upcoming-window people:', people.slice(0, 10).join('، '));
}

main().catch((e) => { console.error(e); process.exit(1); });
