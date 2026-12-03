import { useEffect, useState } from 'react';
import {
  IconLayoutDashboard, IconUsers, IconCategory, IconCalendar, IconBell,
  IconChartBar, IconSettings, IconHistory, IconLogout, IconMenu2, IconX,
} from '@tabler/icons-react';
import { useAuth } from '../auth.jsx';
import { useRoute, navigate } from '../lib/router.js';
import { api } from '../api.js';
import { faNum } from '../lib/format.js';

const NAV = [
  { key: 'dashboard', label: 'داشبورد', icon: IconLayoutDashboard },
  { key: 'people', label: 'افراد', icon: IconUsers },
  { key: 'categories', label: 'دسته‌بندی‌ها', icon: IconCategory },
  { key: 'calendar', label: 'تقویم', icon: IconCalendar },
  { key: 'notifications', label: 'اعلان‌ها', icon: IconBell },
  { key: 'reports', label: 'گزارش‌ها', icon: IconChartBar },
  { key: 'settings', label: 'تنظیمات', icon: IconSettings },
  { key: 'activity', label: 'فعالیت‌ها', icon: IconHistory },
];

const TITLES = Object.fromEntries(NAV.map((n) => [n.key, n.label]));

export default function Layout({ active, children }) {
  const { user, logout } = useAuth();
  const { parts } = useRoute();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () => api('/notifications/unread-count').then((d) => alive && setUnread(d.count)).catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  useEffect(() => { setOpen(false); }, [parts[0]]);

  let title = TITLES[active] || 'داشبورد';
  if (active === 'people' && parts[1]) title = 'پروفایل فرد';

  return (
    <div className="app-shell">
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar${open ? ' open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/fitmax-logo.png" alt="FITMAX" />
          <span className="brand-text">FITMAX HUB<small>مدیریت مشتریان و تولدها</small></span>
        </div>
        <nav className="sidebar-nav">
          {NAV.map((n) => {
            const Icon = n.icon;
            const isActive = active === n.key;
            return (
              <button key={n.key} className={`nav-item${isActive ? ' active' : ''}`} onClick={() => navigate(`/${n.key}`)}>
                <Icon size={19} stroke={1.6} />
                <span>{n.label}</span>
                {n.key === 'notifications' && unread > 0 && (
                  <span className="badge badge-red nav-badge">{faNum(unread)}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="sidebar-user">
            <div className="avatar">{user?.username?.[0]?.toUpperCase() || 'A'}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{user?.username}</div>
              <div className="dim" style={{ fontSize: 11 }}>مدیر سیستم</div>
            </div>
            <button className="icon-btn" onClick={logout} title="خروج" aria-label="خروج">
              <IconLogout size={19} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="flex items-center gap-8">
            <button className="icon-btn hamburger" onClick={() => setOpen(true)} aria-label="منو">
              <IconMenu2 size={22} />
            </button>
            <h1 className="topbar-title">{title}</h1>
          </div>
          <div className="topbar-left">
            <button className="icon-btn" onClick={() => navigate('/notifications')} title="اعلان‌ها" aria-label="اعلان‌ها">
              <IconBell size={21} />
              {unread > 0 && (
                <span style={{ position: 'absolute', top: 6, left: 6, width: 8, height: 8, borderRadius: '50%', background: 'var(--primary)' }} />
              )}
            </button>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
