import { useEffect, useState } from 'react';
import { IconFileDownload, IconChartBar } from '@tabler/icons-react';
import { api, download } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { LoadingCenter } from '../components/ui.jsx';
import { faNum, MONTHS, genderFa } from '../lib/format.js';

export default function Reports() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [birthMonth, setBirthMonth] = useState('');

  useEffect(() => { api('/reports/summary').then(setData).catch((e) => toast(e.message, 'error')); }, []);

  if (!data) return <LoadingCenter />;

  const totalGender = data.gender.reduce((s, g) => s + g.count, 0);
  const maxMonthly = Math.max(1, ...data.monthly.map((m) => m.count));
  const delivery = data.delivery.reduce((acc, d) => {
    const key = `${d.channel}-${d.status}`;
    acc[key] = (acc[key] || 0) + d.count;
    return acc;
  }, {});

  return (
    <div>
      <div className="toolbar">
        <h2 style={{ margin: 0, fontSize: 18 }}>گزارش‌ها</h2>
        <div className="spacer" />
        <button className="btn btn-outline" onClick={() => download('/reports/people?format=csv')}><IconFileDownload size={16} /> خروجی افراد (CSV)</button>
        <button className="btn btn-outline" onClick={() => download('/reports/people?format=xlsx')}><IconFileDownload size={16} /> خروجی افراد (Excel)</button>
        <button className="btn btn-outline" onClick={() => download('/reports/notifications?format=csv')}><IconFileDownload size={16} /> گزارش ارسال‌ها (CSV)</button>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title" style={{ marginBottom: 14 }}>توزیع جنسیت</div>
          {data.gender.map((g) => {
            const pct = totalGender ? Math.round((g.count / totalGender) * 100) : 0;
            return (
              <div key={g.gender} style={{ marginBottom: 14 }}>
                <div className="flex justify-between text-sm" style={{ marginBottom: 6 }}>
                  <span>{genderFa(g.gender)}</span>
                  <span className="muted">{faNum(g.count)} نفر ({faNum(pct)}٪)</span>
                </div>
                <div className="bar"><div className="bar-fill" style={{ width: `${pct}%`, background: g.gender === 'male' ? '#3b82f6' : '#ec4899' }} /></div>
              </div>
            );
          })}
          {data.gender.length === 0 && <p className="muted">داده‌ای وجود ندارد.</p>}
        </div>

        <div className="card">
          <div className="card-title" style={{ marginBottom: 14 }}>توزیع دسته‌بندی</div>
          {data.category.map((c) => {
            const pct = data.category.length && c.count ? Math.round((c.count / Math.max(1, data.category.reduce((s, x) => s + x.count, 0))) * 100) : 0;
            return (
              <div key={c.name} style={{ marginBottom: 12 }}>
                <div className="flex justify-between text-sm" style={{ marginBottom: 6 }}>
                  <span className="flex items-center gap-8"><span className="swatch" style={{ background: c.color }} />{c.name}</span>
                  <span className="muted">{faNum(c.count)}</span>
                </div>
                <div className="bar"><div className="bar-fill" style={{ width: `${pct}%`, background: c.color }} /></div>
              </div>
            );
          })}
          {data.category.length === 0 && <p className="muted">داده‌ای وجود ندارد.</p>}
        </div>
      </div>

      <div className="grid grid-report" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">تولدها به تفکیک ماه — {faNum(data.year)}</div>
              <div className="card-sub">تعداد افراد با تولد در هر ماه</div>
            </div>
            <IconChartBar size={20} className="dim" />
          </div>
          <div className="monthly-bars">
            {data.monthly.map((m) => (
              <div key={m.month} className="monthly-row" title={`${m.name}: ${m.count}`}>
                <span className="monthly-label">{m.name}</span>
                <div className="bar"><div className="bar-fill" style={{ width: `${(m.count / maxMonthly) * 100}%` }} /></div>
                <span className="monthly-count">{faNum(m.count)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">گزارش ارسال اعلان‌ها</div>
              <div className="card-sub">۳۰ روز اخیر</div>
            </div>
          </div>
          <div className="detail-grid">
            <div className="detail"><span>تلگرام — موفق</span><b style={{ color: 'var(--success)' }}>{faNum(delivery['telegram-success'] || 0)}</b></div>
            <div className="detail"><span>تلگرام — ناموفق</span><b style={{ color: 'var(--danger)' }}>{faNum(delivery['telegram-failed'] || 0)}</b></div>
            <div className="detail"><span>داخل برنامه — موفق</span><b style={{ color: 'var(--success)' }}>{faNum(delivery['in_app-success'] || 0)}</b></div>
            <div className="detail"><span>داخل برنامه — ناموفق</span><b style={{ color: 'var(--danger)' }}>{faNum(delivery['in_app-failed'] || 0)}</b></div>
          </div>

          <div className="card-title" style={{ margin: '18px 0 10px' }}>خروجی تولدها</div>
          <div className="flex gap-8 items-center">
            <select className="select" value={birthMonth} onChange={(e) => setBirthMonth(e.target.value)}>
              <option value="">همه ماه‌ها</option>
              {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </select>
            <button className="btn btn-outline" onClick={() => download(`/reports/birthdays?format=csv${birthMonth ? `&month=${birthMonth}` : ''}`)}>CSV</button>
            <button className="btn btn-outline" onClick={() => download(`/reports/birthdays?format=xlsx${birthMonth ? `&month=${birthMonth}` : ''}`)}>Excel</button>
          </div>
        </div>
      </div>
    </div>
  );
}
