import { useEffect, useState } from 'react';
import { IconBell, IconCheck, IconTrash, IconChecklist } from '@tabler/icons-react';
import { api } from '../api.js';
import { navigate } from '../lib/router.js';
import { useToast } from '../components/Toast.jsx';
import { LoadingCenter, EmptyState } from '../components/ui.jsx';
import { faNum, fmtDateTime } from '../lib/format.js';

export default function Notifications() {
  const { toast } = useToast();
  const [filter, setFilter] = useState('all');
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);

  const load = () => api(`/notifications?filter=${filter}&page=${page}`).then(setData).catch((e) => toast(e.message, 'error'));
  useEffect(() => { setPage(1); }, [filter]);
  useEffect(() => { load(); }, [filter, page]);

  async function markRead(id) {
    await api(`/notifications/${id}/read`, { method: 'POST' });
    load();
  }
  async function markAll() {
    await api('/notifications/read-all', { method: 'POST' });
    toast('همه خوانده شدند', 'success');
    load();
  }
  async function remove(id) {
    await api(`/notifications/${id}`, { method: 'DELETE' });
    load();
  }

  if (!data) return <LoadingCenter />;

  return (
    <div>
      <div className="toolbar">
        {[['all', 'همه'], ['unread', 'خوانده‌نشده'], ['read', 'خوانده‌شده']].map(([k, label]) => (
          <button key={k} className={`chip${filter === k ? ' active' : ''}`} onClick={() => setFilter(k)}>{label}</button>
        ))}
        <div className="spacer" />
        <button className="btn btn-outline btn-sm" onClick={markAll}><IconChecklist size={16} /> خواندن همه</button>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {data.notifications.length === 0 ? (
          <EmptyState icon={IconBell} title="اعلانی وجود ندارد" />
        ) : (
          data.notifications.map((n) => (
            <div key={n.id} className={`notif-item${n.read_at ? '' : ' unread'}`}>
              <div className="avatar-sm" style={{ background: 'var(--primary-soft)', color: '#ff8a97' }}><IconBell size={17} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{n.title}</div>
                <div className="muted text-sm">{n.body}</div>
                <div className="dim text-sm">{fmtDateTime(n.created_at)}</div>
              </div>
              <div className="flex gap-8">
                {n.person_id && (
                  <button className="btn btn-outline btn-sm" onClick={() => navigate(`/people/${n.person_id}`)}>مشاهده</button>
                )}
                {!n.read_at && (
                  <button className="icon-btn" title="خواندن" onClick={() => markRead(n.id)}><IconCheck size={17} /></button>
                )}
                <button className="icon-btn" title="حذف" onClick={() => remove(n.id)}><IconTrash size={17} /></button>
              </div>
            </div>
          ))
        )}
      </div>

      {data.pages > 1 && (
        <div className="pagination">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>قبلی</button>
          <span className="muted text-sm">صفحه {faNum(page)} از {faNum(data.pages)}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>بعدی</button>
        </div>
      )}
    </div>
  );
}
