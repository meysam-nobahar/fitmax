import { useEffect, useState } from 'react';
import {
  IconUsers, IconUsersGroup, IconDumbbell, IconBriefcase, IconUserPlus,
  IconCake, IconPlus, IconCalendar, IconArrowLeft, IconSparkles, IconBell,
  IconPhone, IconChecklist, IconChevronLeft,
} from '@tabler/icons-react';
import { api } from '../api.js';
import { navigate } from '../lib/router.js';
import { faNum, genderFa, fmtDateTime } from '../lib/format.js';
import { LoadingCenter, EmptyState, Modal, Badge } from '../components/ui.jsx';
import PersonForm from '../components/PersonForm.jsx';

function StatCard({ icon: Icon, value, label, color }) {
  return (
    <div className="stat-card">
      <div className="stat-icon" style={{ background: `${color}22`, color }}><Icon size={22} stroke={1.7} /></div>
      <div className="stat-value">{faNum(value)}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function Donut({ data }) {
  const total = data.reduce((s, c) => s + c.count, 0);
  let acc = 0;
  const stops = total === 0
    ? '#303036 0deg 360deg'
    : data.map((c) => {
        const start = (acc / total) * 360;
        acc += c.count;
        const end = (acc / total) * 360;
        return `${c.color} ${start.toFixed(2)}deg ${end.toFixed(2)}deg`;
      }).join(', ');
  return (
    <div className="donut" style={{ background: `conic-gradient(${stops})` }}>
      <div className="donut-hole">
        <div className="donut-value">{faNum(total)}</div>
        <div className="donut-label">نفر</div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [quickAdd, setQuickAdd] = useState(false);
  const [crm, setCrm] = useState(null);

  const load = () => api('/dashboard').then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => { api('/crm/overview').then(setCrm).catch(() => {}); }, []);

  useEffect(() => {
    const open = () => setQuickAdd(true);
    window.addEventListener('fitmax:add-person', open);
    return () => window.removeEventListener('fitmax:add-person', open);
  }, []);

  if (error) return <div className="form-error">{error}</div>;
  if (!data) return <LoadingCenter />;

  return (
    <div className="dashboard-page">
      <section className="workspace-hero">
        <div>
          <div className="eyebrow"><span /> فضای کار امروز</div>
          <h2>هر ارتباط، فرصتی برای ساختن رابطه‌ای بهتر است.</h2>
          <p>مرور سریع افراد، مناسبت‌های نزدیک و آخرین تغییرات FITMAX GROUP.</p>
        </div>
        <div className="hero-actions">
          <button className="btn btn-outline" onClick={() => navigate('/calendar')}><IconCalendar size={17} /> تقویم مناسبت‌ها</button>
          <button className="btn btn-primary" onClick={() => setQuickAdd(true)}><IconPlus size={18} /> افزودن فرد</button>
        </div>
      </section>

      <section className="focus-strip" aria-label="خلاصه تمرکز امروز">
        <div className="focus-item"><span className="focus-icon rose"><IconCake size={18} /></span><div><b>{faNum(data.todayBirthdays.length)}</b><span>تولد امروز</span></div></div>
        <div className="focus-item"><span className="focus-icon violet"><IconBell size={18} /></span><div><b>{faNum(data.upcomingBirthdays.length)}</b><span>مناسبت نزدیک</span></div></div>
        <div className="focus-item"><span className="focus-icon aqua"><IconUserPlus size={18} /></span><div><b>{faNum(data.newThisMonth)}</b><span>ثبت جدید این ماه</span></div></div>
        <button className="focus-link" onClick={() => navigate('/people')}>مشاهده همه افراد <IconArrowLeft size={16} /></button>
      </section>

      <div className="grid grid-stats">
        <StatCard icon={IconUsers} value={data.totalPeople} label="کل افراد" color="#e31b32" />
        <StatCard icon={IconUsersGroup} value={data.namedStats.customers} label="مشتریان" color="#f59e0b" />
        <StatCard icon={IconDumbbell} value={data.namedStats.athletes} label="ورزشکاران" color="#10b981" />
        <StatCard icon={IconBriefcase} value={data.namedStats.employees} label="کارمندان" color="#8b5cf6" />
        <StatCard icon={IconUserPlus} value={data.newThisMonth} label="ثبت جدید این ماه" color="#3b82f6" />
        <StatCard icon={IconCake} value={data.birthdaysThisMonth} label="تولد این ماه" color="#ec4899" />
      </div>

      <div className="grid grid-dash" style={{ marginTop: 16 }}>
        <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title"><IconSparkles size={17} /> اولویت امروز</div>
                <div className="card-sub">افرادی که امروز مناسبت دارند</div>
              </div>
              <Badge color="red">{faNum(data.todayBirthdays.length)}</Badge>
            </div>
            {data.todayBirthdays.length === 0 ? (
              <EmptyState icon={IconCake} title="امروز تولدی نیست" />
            ) : (
              data.todayBirthdays.map((b) => (
                <div key={b.id} className="list-row clickable birthday-row" onClick={() => navigate(`/people/${b.id}`)}>
                  <div className="avatar-sm" style={{ background: 'var(--primary-soft)', color: '#ff8a97' }}><IconCake size={17} /></div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{b.full_name}</div>
                    <div className="dim text-sm">{b.category_name || 'بدون دسته'} · {genderFa(b.gender)}</div>
                  </div>
                  <span className="badge badge-green age-badge">{faNum(b.age_next)} سال</span>
                  {b.phone && (
                    <a
                      className="icon-btn call-mini"
                      href={`tel:${b.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`تماس با ${b.full_name}`}
                    >
                      <IconPhone size={16} />
                    </a>
                  )}
                  <IconChevronLeft size={17} className="row-chevron" />
                </div>
              ))
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">تولدهای پیش‌رو</div>
                <div className="card-sub">برای برنامه‌ریزی ارتباط بعدی در ۳۰ روز آینده</div>
              </div>
            </div>
            {data.upcomingBirthdays.length === 0 ? (
              <EmptyState icon={IconCalendar} title="تولد پیش‌رویی ثبت نشده" />
            ) : (
              data.upcomingBirthdays.slice(0, 8).map((b) => (
                <div key={b.id} className="list-row clickable" onClick={() => navigate(`/people/${b.id}`)}>
                  <div className="avatar-sm">{b.full_name[0]}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{b.full_name}</div>
                    <div className="dim text-sm">{b.category_name || '—'} · {b.birthday_jalali}</div>
                  </div>
                  <span className="badge badge-blue">{b.days_until === 0 ? 'امروز' : `${faNum(b.days_until)} روز دیگر`}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
          {crm && crm.openCount > 0 && (
            <div className="card crm-followups-card">
              <div className="card-head">
                <div>
                  <div className="card-title"><IconChecklist size={17} /> پیگیری‌های باز</div>
                  <div className="card-sub">کارهایی که منتظر شما هستند</div>
                </div>
                <Badge color={crm.dueCount > 0 ? 'red' : 'blue'}>
                  {crm.dueCount > 0 ? `${faNum(crm.dueCount)} سررسید` : `${faNum(crm.openCount)} باز`}
                </Badge>
              </div>
              {crm.followups.slice(0, 4).map((f) => (
                <div key={f.id} className="list-row clickable" onClick={() => navigate(`/people/${f.person_id}`)}>
                  <span className={`followup-dot${f.due_at <= new Date().toISOString() ? ' due' : ''}`} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{f.title}</div>
                    <div className="dim text-sm">{f.full_name} · {fmtDateTime(f.due_at)}</div>
                  </div>
                  <IconChevronLeft size={16} className="row-chevron" />
                </div>
              ))}
            </div>
          )}

          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">توزیع دسته‌بندی</div>
                <div className="card-sub">افراد به تفکیک دسته</div>
              </div>
            </div>
            <div className="donut-wrap">
              <Donut data={data.categoryDistribution} />
              <div className="donut-legend">
                {data.categoryDistribution.map((c) => (
                  <div key={c.id} className="legend-row">
                    <span className="swatch" style={{ background: c.color }} />
                    <span style={{ flex: 1 }}>{c.name}</span>
                    <span className="dim">{faNum(c.count)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">آخرین ثبت‌ها</div>
                <div className="card-sub">جدیدترین افراد</div>
              </div>
            </div>
            {data.latestPeople.length === 0 ? (
              <EmptyState icon={IconUsers} title="هنوز فردی ثبت نشده" />
            ) : (
              data.latestPeople.map((p) => (
                <div key={p.id} className="list-row clickable" onClick={() => navigate(`/people/${p.id}`)}>
                  <div className="avatar-sm">{p.full_name[0]}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.full_name}</div>
                    <div className="dim text-sm">{p.category_name || '—'}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Modal open={quickAdd} onClose={() => setQuickAdd(false)} title="افزودن سریع فرد">
        <PersonForm onDone={() => { setQuickAdd(false); load(); }} onCancel={() => setQuickAdd(false)} />
      </Modal>
    </div>
  );
}
