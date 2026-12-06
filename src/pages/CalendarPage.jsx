import { useEffect, useState } from 'react';
import {
  IconChevronRight, IconChevronLeft, IconChevronsRight, IconChevronsLeft,
  IconPlus, IconCake, IconCalendarEvent,
} from '@tabler/icons-react';
import { api } from '../api.js';
import { navigate } from '../lib/router.js';
import { useToast } from '../components/Toast.jsx';
import { LoadingCenter, Modal, Badge, EmptyState } from '../components/ui.jsx';
import DatePicker from '../components/DatePicker.jsx';
import { faNum, MONTHS, WEEKDAYS, jalaliToday } from '../lib/format.js';

export default function CalendarPage() {
  const { toast } = useToast();
  const today = jalaliToday();
  const [view, setView] = useState({ year: today.jy, month: today.jm });
  const [data, setData] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  const [addOpen, setAddOpen] = useState(false);

  const load = () => api(`/calendar?year=${view.year}&month=${view.month}`).then(setData).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, [view]);

  const shift = (dm, dy) => {
    let m = view.month + dm;
    let y = view.year + dy;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    setView({ year: y, month: m });
  };

  if (!data) return <LoadingCenter />;

  const totalBirthdays = data.days.reduce((s, d) => s + d.birthdays.length, 0);
  const monthBirthdays = data.days.flatMap((d) => d.birthdays.map((b) => ({ ...b, day: d.day })));

  return (
    <div>
      <div className="toolbar">
        <button className="btn btn-ghost btn-sm" onClick={() => shift(0, -1)} title="سال قبل"><IconChevronsRight size={17} /></button>
        <button className="btn btn-ghost btn-sm" onClick={() => shift(1, 0)} title="ماه قبل"><IconChevronRight size={17} /></button>
        <h2 style={{ margin: 0, fontSize: 17, minWidth: 150, textAlign: 'center' }}>
          {data.monthName} {faNum(data.year)}
        </h2>
        <button className="btn btn-ghost btn-sm" onClick={() => shift(-1, 0)} title="ماه بعد"><IconChevronLeft size={17} /></button>
        <button className="btn btn-ghost btn-sm" onClick={() => shift(0, 1)} title="سال بعد"><IconChevronsLeft size={17} /></button>
        <div className="spacer" />
        <span className="muted text-sm cal-month-total">{faNum(totalBirthdays)} تولد در این ماه</span>
        <button className="btn btn-outline btn-sm" onClick={() => setView({ year: today.jy, month: today.jm })}>امروز</button>
        <button className="btn btn-primary" onClick={() => setAddOpen(true)}><IconPlus size={17} /> مناسبت جدید</button>
      </div>

      <div className="cal-weekdays">
        {WEEKDAYS.map((w) => <div key={w} className="cal-weekday">{w}</div>)}
      </div>
      <div className="cal-grid">
        {data.days.map((d) => {
          const isHoliday = d.occasions.some((o) => o.is_holiday);
          return (
            <div
              key={d.day}
              className={`cal-day${d.isToday ? ' today' : ''}${isHoliday ? ' holiday' : ''}`}
              onClick={() => setSelectedDay(d)}
            >
              <div className="day-num">{faNum(d.day)}</div>
              <div className="day-events">
                {d.occasions.slice(0, 2).map((o, i) => (
                  <div key={i} className={`cal-ev ${o.is_holiday ? 'holiday-ev' : 'occasion-ev'}`}>{o.title}</div>
                ))}
                {d.birthdays.length > 0 && (
                  <div className="cal-ev birthday-ev"><IconCake size={12} aria-hidden="true" /> {faNum(d.birthdays.length)} تولد</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {monthBirthdays.length > 0 && (
        <div className="card cal-birthdays-card">
          <div className="card-head">
            <div>
              <div className="card-title"><IconCake size={17} /> تولدهای این ماه</div>
              <div className="card-sub">برای تبریک زدن روی نام فرد بزنید</div>
            </div>
            <Badge color="red">{faNum(monthBirthdays.length)} نفر</Badge>
          </div>
          {monthBirthdays.map((b) => (
            <div key={b.id} className="list-row clickable" onClick={() => navigate(`/people/${b.id}`)}>
              <div className="avatar-sm" style={{ background: 'var(--primary-soft)', color: '#ff8a97' }}>
                <IconCake size={16} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{b.full_name}</div>
                <div className="dim text-sm">{b.category_name || 'بدون دسته'}</div>
              </div>
              <Badge color={b.day === today.jd ? 'green' : 'gray'}>{faNum(b.day)} {data.monthName}</Badge>
              <IconChevronLeft size={16} className="row-chevron" />
            </div>
          ))}
        </div>
      )}

      <Modal open={!!selectedDay} onClose={() => setSelectedDay(null)} title={selectedDay ? `${data.monthName} ${faNum(selectedDay.day)} ${faNum(data.year)}` : ''}>
        {selectedDay && (
          <div>
            <div className="card-title" style={{ marginBottom: 12 }}>مناسبت‌ها</div>
            {selectedDay.occasions.length === 0 ? (
              <p className="muted">مناسبتی ثبت نشده است.</p>
            ) : (
              selectedDay.occasions.map((o) => (
                <div key={o.id} className="list-row">
                  <Badge color={o.is_holiday ? 'red' : 'blue'}>{o.type === 'official' ? 'رسمی' : 'مناسبت'}</Badge>
                  <span style={{ fontWeight: 600 }}>{o.title}</span>
                  {o.description && <span className="dim text-sm">{o.description}</span>}
                </div>
              ))
            )}
            <div className="card-title" style={{ margin: '16px 0 12px' }}>تولدها</div>
            {selectedDay.birthdays.length === 0 ? (
              <p className="muted">تولدی در این روز نیست.</p>
            ) : (
              selectedDay.birthdays.map((b) => (
                <div key={b.id} className="list-row clickable" onClick={() => navigate(`/people/${b.id}`)}>
                  <div className="avatar-sm" style={{ background: 'var(--success-soft)', color: '#5eead4' }}><IconCake size={16} /></div>
                  <span style={{ fontWeight: 600 }}>{b.full_name}</span>
                  <span className="dim text-sm">{b.category_name}</span>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>

      <AddOccasion open={addOpen} onClose={() => setAddOpen(false)} onDone={() => { setAddOpen(false); load(); }} defaultDate={view} />
    </div>
  );
}

function AddOccasion({ open, onClose, onDone, defaultDate }) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    title: '',
    type: 'custom',
    is_holiday: false,
    description: '',
    date: { year: defaultDate.year, month: defaultDate.month, day: 1 },
  });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!form.title.trim()) { toast('عنوان الزامی است', 'error'); return; }
    setBusy(true);
    try {
      await api('/occasions', {
        method: 'POST',
        body: {
          title: form.title,
          type: form.type,
          is_holiday: form.is_holiday,
          description: form.description,
          jalali_month: form.date.month,
          jalali_day: form.date.day,
        },
      });
      toast('مناسبت ثبت شد', 'success');
      onDone();
    } catch (e) { toast(e.message, 'error'); }
    finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title="مناسبت جدید">
      <form onSubmit={submit}>
        <div className="field">
          <label className="label required">عنوان</label>
          <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
        <div className="form-row">
          <div className="field">
            <label className="label">نوع</label>
            <select className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="custom">مناسبت (سفارشی)</option>
              <option value="official">رسمی</option>
            </select>
          </div>
          <div className="field">
            <label className="label">تعطیل رسمی</label>
            <select className="select" value={form.is_holiday ? '1' : '0'} onChange={(e) => setForm({ ...form, is_holiday: e.target.value === '1' })}>
              <option value="0">خیر</option>
              <option value="1">بله</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label className="label required">تاریخ (شمسی) — به‌صورت سالانه تکرار می‌شود</label>
          <DatePicker value={form.date} onChange={(d) => setForm({ ...form, date: d })} />
        </div>
        <div className="field">
          <label className="label">توضیحات</label>
          <textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="flex gap-12">
          <button className="btn btn-primary" type="submit" disabled={busy}>ثبت</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>انصراف</button>
        </div>
      </form>
    </Modal>
  );
}
