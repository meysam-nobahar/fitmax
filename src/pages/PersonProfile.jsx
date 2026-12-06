import { useEffect, useState } from 'react';
import {
  IconArrowRight, IconPencil, IconArchive, IconRotateClockwise, IconTrash,
  IconCake, IconPhone, IconMessage2, IconCalendar, IconClock, IconBell, IconTag, IconUser,
  IconPhoto, IconDownload, IconBrandTelegram, IconLayoutDashboard, IconHeartHandshake,
} from '@tabler/icons-react';
import { api } from '../api.js';
import { navigate } from '../lib/router.js';
import { useToast } from '../components/Toast.jsx';
import { LoadingCenter, Modal, Badge, ConfirmDialog, EmptyState } from '../components/ui.jsx';
import PersonForm from '../components/PersonForm.jsx';
import StoryCardDialog from '../components/StoryCardDialog.jsx';
import RelationshipWorkspace from '../components/RelationshipWorkspace.jsx';
import { faNum, genderFa, statusFa, reminderTypeFa, channelFa, fmtDateTime } from '../lib/format.js';

const TABS = [
  { key: 'overview', label: 'نمای کلی', icon: IconLayoutDashboard },
  { key: 'relationship', label: 'رابطه و پیگیری', icon: IconHeartHandshake },
  { key: 'cards', label: 'کارت استوری', icon: IconPhoto },
];

export default function PersonProfile({ id }) {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [cards, setCards] = useState([]);
  const [storyTemplate, setStoryTemplate] = useState(null);
  const [cardConfirm, setCardConfirm] = useState(null);
  const [tab, setTab] = useState('overview');

  const load = () => api(`/people/${id}`).then(setData).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); setTab('overview'); }, [id]);

  useEffect(() => {
    api('/storycards/templates').then((d) => setTemplates(d.templates)).catch(() => {});
  }, []);
  const loadCards = () => api(`/storycards/person/${id}`).then((d) => setCards(d.cards)).catch(() => {});
  useEffect(() => { loadCards(); }, [id]);

  async function sendCard(c) {
    try {
      await api(`/storycards/${c.id}/telegram`, { method: 'POST' });
      toast('کارت به تلگرام ارسال شد', 'success');
    } catch (e) { toast(e.message, 'error'); }
  }

  function openCards() {
    setTab('cards');
    requestAnimationFrame(() => {
      document.getElementById('profile-cards')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  if (!data) return <LoadingCenter />;
  const p = data.person;

  async function act(action) {
    try {
      await api(`/people/${id}/${action}`, { method: 'POST' });
      toast(action === 'archive' ? 'بایگانی شد' : 'بازیابی شد', 'success');
      load();
    } catch (e) { toast(e.message, 'error'); }
  }
  async function del() {
    try {
      await api(`/people/${id}`, { method: 'DELETE' });
      toast('حذف شد', 'success');
      navigate('/people');
    } catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="person-profile-page">
      <button className="btn btn-ghost btn-sm back-link" onClick={() => navigate('/people')} style={{ marginBottom: 14 }}>
        <IconArrowRight size={16} /> بازگشت به افراد
      </button>

      <div className="card person-hero-card" style={{ marginBottom: 14 }}>
        <div className="flex items-center gap-16 person-hero-row">
          {p.profile_image ? (
            <img src={p.profile_image} alt="" className="person-hero-avatar" />
          ) : (
            <div className="avatar person-hero-avatar">{p.full_name[0]}</div>
          )}
          <div className="person-hero-info">
            <div className="eyebrow profile-eyebrow"><span /> پرونده ارتباط</div>
            <h2>{p.full_name}</h2>
            <div className="flex gap-8 items-center badge-row">
              <Badge color="gray"><IconTag size={13} /> {p.category_name || 'بدون دسته'}</Badge>
              <Badge color="blue">{genderFa(p.gender)}</Badge>
              {p.is_archived
                ? <Badge color="yellow">بایگانی‌شده</Badge>
                : <Badge color={p.status === 'active' ? 'green' : 'gray'}>{statusFa(p.status)}</Badge>}
            </div>
          </div>
          <div className="flex gap-8 person-hero-actions">
            <button className="btn btn-outline" onClick={() => setEditOpen(true)}><IconPencil size={16} /> ویرایش</button>
            {p.is_archived ? (
              <button className="btn btn-outline" onClick={() => setConfirm('restore')}><IconRotateClockwise size={16} /> بازیابی</button>
            ) : (
              <button className="btn btn-outline" onClick={() => setConfirm('archive')}><IconArchive size={16} /> بایگانی</button>
            )}
            <button className="btn btn-danger" onClick={() => setConfirm('delete')} aria-label="حذف دائمی"><IconTrash size={16} /></button>
          </div>
        </div>

        <div className="profile-quick">
          {p.phone && (
            <a className="quick-action primary" href={`tel:${p.phone}`}>
              <IconPhone size={20} /><span>تماس</span>
            </a>
          )}
          {p.phone && (
            <a className="quick-action" href={`sms:${p.phone}`}>
              <IconMessage2 size={20} /><span>پیامک</span>
            </a>
          )}
          <button className="quick-action" onClick={openCards}>
            <IconPhoto size={20} /><span>کارت تبریک</span>
          </button>
          <button className="quick-action" onClick={() => setEditOpen(true)}>
            <IconPencil size={20} /><span>ویرایش</span>
          </button>
        </div>
      </div>

      <div className="app-segmented" role="tablist" aria-label="بخش‌های پرونده">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              className={`app-segmented-item${tab === t.key ? ' active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              <Icon size={16} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className={`profile-tabbed tab-${tab}`}>
        <div className="profile-tab-panel panel-overview">
          <div className="grid grid-profile">
            <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
              <div className="card profile-info-card">
                <div className="card-title" style={{ marginBottom: 14 }}>اطلاعات</div>
                <div className="detail-grid">
                  <div className="detail"><IconCake size={16} /><span>تاریخ تولد (شمسی)</span><b>{p.birthday_jalali}</b></div>
                  <div className="detail"><IconCalendar size={16} /><span>تاریخ تولد (میلادی)</span><b dir="ltr">{p.birth_date_gregorian}</b></div>
                  <div className="detail"><IconUser size={16} /><span>سن</span><b>{faNum(p.age)} سال</b></div>
                  <div className="detail"><IconPhone size={16} /><span>موبایل</span><b dir="ltr">{p.phone || '—'}</b></div>
                  <div className="detail"><IconClock size={16} /><span>تاریخ ثبت</span><b>{fmtDateTime(p.created_at)}</b></div>
                </div>
                {p.description && (
                  <div style={{ marginTop: 14 }}>
                    <div className="dim text-sm" style={{ marginBottom: 4 }}>توضیحات</div>
                    <p style={{ margin: 0 }}>{p.description}</p>
                  </div>
                )}
              </div>

              <div className="card profile-timeline-card">
                <div className="card-head">
                  <div className="card-title">یادآوری‌های برنامه‌ریزی‌شده</div>
                  {p.is_archived && <Badge color="yellow">بدون یادآوری جدید</Badge>}
                </div>
                {data.reminders.length === 0 ? (
                  <EmptyState icon={IconBell} title="یادآوری‌ای ثبت نشده" hint="با نزدیک شدن به تولد، یادآوری‌ها به‌صورت خودکار ایجاد می‌شوند" />
                ) : (
                  data.reminders.map((r) => (
                    <div key={r.id} className="list-row">
                      <div className="avatar-sm" style={{ background: r.channel === 'telegram' ? 'var(--info-soft)' : 'var(--success-soft)', color: r.channel === 'telegram' ? '#93c5fd' : '#5eead4' }}>
                        <IconBell size={16} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{reminderTypeFa(r.reminder_type)} · {channelFa(r.channel)}</div>
                        <div className="dim text-sm">{fmtDateTime(r.scheduled_at)}</div>
                      </div>
                      <Badge color={r.status === 'sent' ? 'green' : r.status === 'failed' ? 'red' : r.status === 'pending' ? 'gray' : 'yellow'}>
                        {r.status === 'sent' ? 'ارسال شد' : r.status === 'failed' ? 'ناموفق' : r.status === 'processing' ? 'در حال ارسال' : 'در انتظار'}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
              <div className="card profile-next-card">
                <div className="card-head">
                  <div className="card-title">تولد بعدی</div>
                </div>
                <div className="flex items-center gap-12">
                  <div className="avatar-sm" style={{ background: 'var(--primary-soft)', color: '#ff8a97' }}><IconCake size={18} /></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{p.upcoming_birthday_jalali}</div>
                    <div className="dim text-sm" dir="ltr">{p.upcoming_birthday_gregorian}</div>
                  </div>
                  <Badge color="green">{faNum(p.age + 1)} ساله می‌شود</Badge>
                </div>
              </div>

              <div className="card">
                <div className="card-title" style={{ marginBottom: 8 }}>اعلان‌های اخیر</div>
                {data.notifications.length === 0 ? (
                  <EmptyState icon={IconBell} title="اعلانی وجود ندارد" />
                ) : (
                  data.notifications.map((n) => (
                    <div key={n.id} className="list-row">
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{n.title}</div>
                        <div className="muted text-sm">{n.body}</div>
                        <div className="dim text-sm">{fmtDateTime(n.created_at)}</div>
                      </div>
                      {!n.read_at && <span className="pill-dot" style={{ background: 'var(--primary)' }} />}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="profile-tab-panel panel-relationship">
          <RelationshipWorkspace personId={id} />
        </div>

        <div className="profile-tab-panel panel-cards" id="profile-cards">
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title"><IconPhoto size={17} style={{ verticalAlign: -3 }} /> کارت استوری</div>
                <div className="card-sub">یک قالب انتخاب کنید تا نام فرد، درصد و کد تخفیف روی آن درج شود</div>
              </div>
            </div>
            {templates.length === 0 ? (
              <LoadingCenter />
            ) : (
              <div className="template-grid">
                {templates.map((t) => (
                  <button key={t.id} className="template-item" onClick={() => setStoryTemplate(t)}>
                    <img src={t.thumb} alt={t.title} loading="lazy" />
                    <span className="template-name">{t.title}</span>
                  </button>
                ))}
              </div>
            )}

            {cards.length > 0 && (
              <>
                <div className="card-title" style={{ margin: '18px 0 10px' }}>کارت‌های ساخته‌شده</div>
                <div className="template-grid">
                  {cards.map((c) => (
                    <div key={c.id} className="template-item built">
                      <img src={c.image_path} alt="" loading="lazy" />
                      <div className="built-meta">
                        <span>
                          {c.discount_percent ? `${faNum(c.discount_percent)}٪` : ''}
                          {c.discount_percent && c.discount_code ? ' · ' : ''}
                          {c.discount_code ? <span dir="ltr">{c.discount_code}</span> : ''}
                        </span>
                        <span className="dim">{fmtDateTime(c.created_at)}</span>
                      </div>
                      <div className="built-actions">
                        <a className="icon-btn" href={c.image_path} download title="دانلود"><IconDownload size={16} /></a>
                        <button className="icon-btn" title="ارسال به تلگرام" onClick={() => sendCard(c)}><IconBrandTelegram size={16} /></button>
                        <button className="icon-btn" title="حذف" onClick={() => setCardConfirm(c)}><IconTrash size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <StoryCardDialog
        open={!!storyTemplate}
        onClose={() => setStoryTemplate(null)}
        template={storyTemplate || {}}
        person={p}
        onGenerated={loadCards}
      />

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="ویرایش فرد" wide>
        <PersonForm initial={p} onDone={() => { setEditOpen(false); load(); }} onCancel={() => setEditOpen(false)} />
      </Modal>

      <ConfirmDialog
        open={!!cardConfirm}
        onClose={() => setCardConfirm(null)}
        title="حذف کارت"
        message="آیا این کارت استوری حذف شود؟"
        danger
        confirmLabel="حذف"
        onConfirm={async () => {
          const c = cardConfirm;
          setCardConfirm(null);
          if (c) {
            try {
              await api(`/storycards/${c.id}`, { method: 'DELETE' });
              toast('کارت حذف شد', 'success');
              loadCards();
            } catch (e) { toast(e.message, 'error'); }
          }
        }}
      />

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm === 'delete' ? 'حذف دائمی' : confirm === 'restore' ? 'بازیابی' : 'بایگانی'}
        message={confirm === 'delete' ? `آیا از حذف دائمی «${p.full_name}» مطمئن هستید؟` : `آیا «${p.full_name}» ${confirm === 'restore' ? 'بازیابی' : 'بایگانی'} شود؟`}
        danger={confirm === 'delete'}
        confirmLabel={confirm === 'delete' ? 'حذف دائمی' : confirm === 'restore' ? 'بازیابی' : 'بایگانی'}
        onConfirm={() => {
          const c = confirm;
          setConfirm(null);
          if (c === 'delete') del();
          else act(c);
        }}
      />
    </div>
  );
}
