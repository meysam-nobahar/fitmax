import { useState } from 'react';
import { IconChevronRight, IconChevronLeft } from '@tabler/icons-react';
import { MONTHS, WEEKDAYS, monthLength, faNum, jalaliToday, jalaliToGregorian } from '../lib/format.js';

const YEARS = [];
for (let y = 1450; y >= 1280; y -= 1) YEARS.push(y);

function weekdayIndex(jy, jm, jd) {
  const g = jalaliToGregorian(jy, jm, jd);
  const js = new Date(Date.UTC(g.gy, g.gm - 1, g.gd)).getUTCDay();
  return (js + 1) % 7; // 0=شنبه ... 6=جمعه
}

export default function DatePicker({ value, onChange }) {
  const today = jalaliToday();
  const cur = value && value.year ? value : { year: today.jy, month: today.jm, day: today.jd };
  const [view, setView] = useState({ year: cur.year, month: cur.month });

  const length = monthLength(view.year, view.month);
  const offset = weekdayIndex(view.year, view.month, 1);

  const shiftMonth = (delta) => {
    let m = view.month + delta;
    let y = view.year;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    setView({ year: y, month: m });
  };

  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let d = 1; d <= length; d += 1) cells.push(d);

  const selected = value && value.year === view.year && value.month === view.month ? value.day : null;

  return (
    <div className="datepicker">
      <div className="dp-head">
        <button type="button" className="icon-btn" onClick={() => shiftMonth(1)} aria-label="ماه قبل">
          <IconChevronRight size={18} />
        </button>
        <select className="select dp-select" value={view.month} onChange={(e) => setView({ ...view, month: Number(e.target.value) })}>
          {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
        </select>
        <select className="select dp-select" value={view.year} onChange={(e) => setView({ ...view, year: Number(e.target.value) })}>
          {YEARS.map((y) => <option key={y} value={y}>{faNum(y)}</option>)}
        </select>
        <button type="button" className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="ماه بعد">
          <IconChevronLeft size={18} />
        </button>
      </div>
      <div className="dp-weekdays">
        {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
      </div>
      <div className="dp-days">
        {cells.map((d, i) => {
          if (d == null) return <span key={`e${i}`} />;
          const isToday = d === today.day && view.year === today.jy && view.month === today.jm;
          const isSel = d === selected;
          return (
            <button
              key={d}
              type="button"
              className={`dp-day${isSel ? ' sel' : ''}${isToday ? ' today' : ''}`}
              onClick={() => onChange({ year: view.year, month: view.month, day: d })}
            >
              {faNum(d)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
