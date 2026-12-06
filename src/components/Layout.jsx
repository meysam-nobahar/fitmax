import { useEffect, useMemo, useState } from 'react';
import {
  IconLayoutDashboard, IconUsers, IconCategory, IconCalendar, IconBell,
  IconChartBar, IconSettings, IconHistory, IconLogout, IconMenu2, IconSearch,
  IconCommand, IconArrowLeft, IconArrowRight, IconPlus, IconDots,
  IconUserPlus, IconChevronLeft,
} from '@tabler/icons-react';
import { useAuth } from '../auth.jsx';
import { useRoute, navigate } from '../lib/router.js';
import { api } from '../api.js';
import { faNum } from '../lib/format.js';
import { Modal } from './ui.jsx';
import InstallBanner from './InstallBanner.jsx';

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

const BOTTOM_NAV = [
  { key: 'dashboard', label: 'خانه', icon: IconLayoutDashboard },
  { key: 'people', label: 'افراد', icon: IconUsers },
  { key: 'calendar', label: 'تقویم', icon: IconCalendar },
  { key: 'notifications', label: 'اعلان‌ها', icon: IconBell },
  { key: 'more', label: 'بیشتر', icon: IconDots },
];

const MORE_KEYS = ['categories', 'reports', 'settings', 'activity'];
const MORE_NAV = NAV.filter((n) => MORE_KEYS.includes(n.key));

export default function Layout({ active, children }) {
  const { user, logout } = useAuth();
  const { parts } = useRoute();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [peopleResults, setPeopleResults] = useState([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const isProfile = active === 'people' && Boolean(parts[1]);
  const commandItems = useMemo(
    () => NAV.filter((n) => n.label.includes(commandQuery.trim())),
    [commandQuery]
  );

  useEffect(() => {
    let alive = true;
    const load = () => api('/notifications/unread-count').then((d) => alive && setUnread(d.count)).catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  useEffect(() => { setOpen(false); setMoreOpen(false); }, [parts[0]]);

  // Every app-like navigation starts at the top of the new screen.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [parts[0], parts[1]]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(true);
      }
      if (event.key === 'Escape') setCommandOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Live people search inside the quick-search sheet.
  useEffect(() => {
    const q = commandQuery.trim();
    if (!commandOpen || q.length < 2) { setPeopleResults([]); setSearchBusy(false); return undefined; }
    let alive = true;
    setSearchBusy(true);
    const timer = setTimeout(() => {
      api(`/people?search=${encodeURIComponent(q)}&perPage=6`)
        .then((d) => { if (alive) setPeopleResults(d.people || []); })
        .catch(() => { if (alive) setPeopleResults([]); })
        .finally(() => { if (alive) setSearchBusy(false); });
    }, 300);
    return () => { alive = false; clearTimeout(timer); };
  }, [commandQuery, commandOpen]);

  function closeSearch() {
    setCommandOpen(false);
    setCommandQuery('');
    setPeopleResults([]);
  }

  function requestAddPerson() {
    closeSearch();
    setMoreOpen(false);
    if (active === 'people' || active === 'dashboard') {
      window.dispatchEvent(new CustomEvent('fitmax:add-person'));
      return;
    }
    try { sessionStorage.setItem('fitmax:add-person', '1'); } catch { /* private mode */ }
    navigate('/people');
  }

  function go(key) {
    closeSearch();
    setMoreOpen(false);
    navigate(`/${key}`);
  }

  let title = TITLES[active] || 'داشبورد';
  if (isProfile) title = 'پرونده فرد';

  const unreadBadge = unread > 0 && (
    <span className="nav-badge badge badge-red">{faNum(unread)}</span>
  );

  return (
    <div className="app-shell">
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar${open ? ' open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/fitmax-logo.png" alt="FITMAX" />
          <span className="brand-text">FITMAX HUB<small>Relationship workspace</small></span>
          <button className="icon-btn sidebar-close" onClick={() => setOpen(false)} aria-label="بستن منو">
            <IconArrowRight size={20} />
          </button>
        </div>
        <nav className="sidebar-nav">
          {NAV.map((n) => {
            const Icon = n.icon;
            const isActive = active === n.key;
            return (
              <button key={n.key} className={`nav-item${isActive ? ' active' : ''}`} onClick={() => navigate(`/${n.key}`)}>
                <Icon size={19} stroke={1.6} />
                <span>{n.label}</span>
                {n.key === 'notifications' && unreadBadge}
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
            {isProfile ? (
              <button className="icon-btn back-btn" onClick={() => navigate('/people')} aria-label="بازگشت به افراد">
                <IconArrowRight size={22} />
              </button>
            ) : (
              <button className="icon-btn hamburger" onClick={() => setOpen(true)} aria-label="منو">
                <IconMenu2 size={22} />
              </button>
            )}
            <div className="topbar-heading">
              <span className="topbar-kicker">FITMAX HUB</span>
              <h1 className="topbar-title">{title}</h1>
            </div>
          </div>
          <div className="topbar-left">
            <button className="icon-btn search-btn" onClick={() => setCommandOpen(true)} aria-label="جست‌وجو در افراد و بخش‌ها">
              <IconSearch size={21} />
            </button>
            <button className="command-trigger" onClick={() => setCommandOpen(true)} aria-label="جست‌وجو در فضای کاری">
              <IconSearch size={17} />
              <span>جست‌وجوی سریع…</span>
              <kbd>⌘ K</kbd>
            </button>
            <button className="icon-btn bell-btn" onClick={() => navigate('/notifications')} title="اعلان‌ها" aria-label="اعلان‌ها">
              <IconBell size={21} />
              {unread > 0 && <span className="bell-dot" />}
            </button>
          </div>
        </header>
        <main className="content">
          <InstallBanner />
          {children}
        </main>
      </div>

      <nav className="bottom-nav" aria-label="ناوبری اصلی">
        {BOTTOM_NAV.map((n) => {
          const Icon = n.icon;
          const isActive = n.key === 'more'
            ? MORE_KEYS.includes(active) || moreOpen
            : active === n.key;
          return (
            <button
              key={n.key}
              className={`bottom-nav-item${isActive ? ' active' : ''}`}
              onClick={() => (n.key === 'more' ? setMoreOpen(true) : go(n.key))}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="bottom-nav-icon">
                <Icon size={22} stroke={isActive ? 2 : 1.6} />
                {n.key === 'notifications' && unread > 0 && <span className="bottom-nav-dot" />}
              </span>
              <span className="bottom-nav-label">{n.label}</span>
            </button>
          );
        })}
      </nav>

      {['dashboard', 'people', 'calendar'].includes(active) && !isProfile && (
        <button className="fab" onClick={requestAddPerson} aria-label="افزودن فرد جدید">
          <IconPlus size={27} />
        </button>
      )}

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="منوی بیشتر">
        <div className="more-grid">
          {MORE_NAV.map((n) => {
            const Icon = n.icon;
            return (
              <button key={n.key} className={`more-tile${active === n.key ? ' active' : ''}`} onClick={() => go(n.key)}>
                <span className="more-tile-icon"><Icon size={21} stroke={1.7} /></span>
                <span>{n.label}</span>
                <IconChevronLeft size={16} className="more-tile-arrow" />
              </button>
            );
          })}
          <button className="more-tile" onClick={requestAddPerson}>
            <span className="more-tile-icon accent"><IconUserPlus size={21} stroke={1.7} /></span>
            <span>افزودن فرد</span>
            <IconChevronLeft size={16} className="more-tile-arrow" />
          </button>
        </div>

        <div className="more-user">
          <div className="avatar">{user?.username?.[0]?.toUpperCase() || 'A'}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700 }}>{user?.username}</div>
            <div className="dim text-sm">مدیر سیستم · FITMAX GROUP</div>
          </div>
          <button className="btn btn-outline btn-sm" onClick={logout}>
            <IconLogout size={16} /> خروج
          </button>
        </div>
      </Modal>

      {commandOpen && (
        <div className="command-backdrop" onMouseDown={closeSearch}>
          <section className="command-panel" role="dialog" aria-modal="true" aria-label="جست‌وجوی سریع" onMouseDown={(e) => e.stopPropagation()}>
            <div className="command-input-wrap">
              <IconCommand size={19} />
              <input
                autoFocus
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                placeholder="نام فرد یا یک بخش را بنویسید…"
                inputMode="search"
              />
              <button className="command-close" onClick={closeSearch} aria-label="بستن جست‌وجو">Esc</button>
            </div>
            <div className="command-list">
              {peopleResults.length > 0 && (
                <>
                  <div className="command-label">افراد</div>
                  {peopleResults.map((p) => (
                    <button key={p.id} className="command-item" onClick={() => { navigate(`/people/${p.id}`); closeSearch(); }}>
                      <span className="command-avatar" style={{ background: p.category_color ? `${p.category_color}22` : undefined, color: p.category_color || undefined }}>
                        {p.full_name[0]}
                      </span>
                      <span className="command-text">
                        <b>{p.full_name}</b>
                        <small>{p.category_name || 'بدون دسته'}{p.birthday_jalali ? ` · ${p.birthday_jalali}` : ''}</small>
                      </span>
                      <IconArrowLeft size={16} className="command-arrow" />
                    </button>
                  ))}
                </>
              )}

              {commandItems.length > 0 && (
                <>
                  <div className="command-label">بخش‌ها</div>
                  {commandItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button key={item.key} className="command-item" onClick={() => { navigate(`/${item.key}`); closeSearch(); }}>
                        <span className="command-icon"><Icon size={18} /></span>
                        <span>{item.label}</span>
                        <IconArrowLeft size={16} className="command-arrow" />
                      </button>
                    );
                  })}
                </>
              )}

              {commandQuery.trim().length >= 2 && !searchBusy && peopleResults.length === 0 && commandItems.length === 0 && (
                <p className="command-empty">نتیجه‌ای پیدا نشد.</p>
              )}
              {searchBusy && <p className="command-empty">در حال جست‌وجو…</p>}
              {commandQuery.trim().length < 2 && (
                <button className="command-item" onClick={requestAddPerson}>
                  <span className="command-icon accent"><IconUserPlus size={18} /></span>
                  <span>افزودن فرد جدید</span>
                  <IconArrowLeft size={16} className="command-arrow" />
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
