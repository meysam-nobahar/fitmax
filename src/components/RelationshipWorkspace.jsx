import { useEffect, useState } from 'react';
import { IconCalendarPlus, IconCheck, IconMessageCircle2, IconNotes, IconPhone, IconRefresh, IconUsersGroup } from '@tabler/icons-react';
import { api } from '../api.js';
import { useToast } from './Toast.jsx';
import { Badge, LoadingCenter } from './ui.jsx';
import { fmtDateTime } from '../lib/format.js';

const stageLabels = { lead: 'مخاطب بالقوه', member: 'عضو گروه', client: 'مشتری', partner: 'همکار', athlete: 'ورزشکار' };
const priorityLabels = { low: 'کم', normal: 'عادی', high: 'بالا' };
const types = [
  { key: 'note', label: 'یادداشت', icon: IconNotes },
  { key: 'call', label: 'تماس', icon: IconPhone },
  { key: 'meeting', label: 'جلسه', icon: IconUsersGroup },
  { key: 'message', label: 'پیام', icon: IconMessageCircle2 },
];

export default function RelationshipWorkspace({ personId }) {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState(false);
  const [interaction, setInteraction] = useState({ type: 'note', body: '' });
  const [followup, setFollowup] = useState({ title: '', due_at: '' });
  const [relationship, setRelationship] = useState({ stage: 'member', priority: 'normal', next_followup_at: '' });

  const load = () => api(`/crm/people/${personId}`).then((next) => {
    setData(next);
    if (next.relationship) setRelationship({
      stage: next.relationship.stage,
      priority: next.relationship.priority,
      next_followup_at: next.relationship.next_followup_at ? next.relationship.next_followup_at.slice(0, 16) : '',
    });
  }).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, [personId]);

  async function saveRelationship() {
    setSaving(true);
    try {
      await api(`/crm/people/${personId}/relationship`, { method: 'PUT', body: { ...relationship, next_followup_at: relationship.next_followup_at || null } });
      toast('وضعیت رابطه به‌روزرسانی شد', 'success');
      load();
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }
  async function addInteraction(e) {
    e.preventDefault();
    try {
      await api(`/crm/people/${personId}/interactions`, { method: 'POST', body: interaction });
      setInteraction((v) => ({ ...v, body: '' }));
      toast('تعامل ثبت شد', 'success');
      load();
    } catch (err) { toast(err.message, 'error'); }
  }
  async function addFollowup(e) {
    e.preventDefault();
    try {
      await api(`/crm/people/${personId}/followups`, { method: 'POST', body: followup });
      setFollowup({ title: '', due_at: '' });
      toast('پیگیری زمان‌بندی شد', 'success');
      load();
    } catch (err) { toast(err.message, 'error'); }
  }
  async function complete(id) {
    try { await api(`/crm/followups/${id}/complete`, { method: 'POST' }); toast('پیگیری انجام شد', 'success'); load(); }
    catch (e) { toast(e.message, 'error'); }
  }

  if (!data) return <div className="card relationship-loading"><LoadingCenter /></div>;
  return (
    <section className="relationship-workspace">
      <div className="relationship-head">
        <div><div className="eyebrow"><span /> CRM workspace</div><h3>رابطه و پیگیری</h3><p>هر تعامل را ثبت کنید تا هیچ رابطه‌ای از قلم نیفتد.</p></div>
        <Badge color={relationship.priority === 'high' ? 'red' : relationship.priority === 'low' ? 'gray' : 'blue'}>اولویت {priorityLabels[relationship.priority]}</Badge>
      </div>

      <div className="relationship-grid">
        <div className="relationship-settings">
          <label className="label">جایگاه در رابطه</label>
          <select className="select" value={relationship.stage} onChange={(e) => setRelationship({ ...relationship, stage: e.target.value })}>
            {Object.entries(stageLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <label className="label">اولویت ارتباط</label>
          <select className="select" value={relationship.priority} onChange={(e) => setRelationship({ ...relationship, priority: e.target.value })}>
            {Object.entries(priorityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <label className="label">زمان پیشنهادی ارتباط بعدی</label>
          <input className="input" type="datetime-local" value={relationship.next_followup_at} onChange={(e) => setRelationship({ ...relationship, next_followup_at: e.target.value })} />
          <button className="btn btn-outline btn-sm" disabled={saving} onClick={saveRelationship}><IconRefresh size={15} /> ذخیره وضعیت</button>
        </div>

        <div className="relationship-compose">
          <form onSubmit={addInteraction}>
            <div className="interaction-types" role="group" aria-label="نوع تعامل">
              {types.map(({ key, label, icon: Icon }) => <button type="button" key={key} className={`interaction-type${interaction.type === key ? ' active' : ''}`} onClick={() => setInteraction({ ...interaction, type: key })}><Icon size={15} /> {label}</button>)}
            </div>
            <textarea className="textarea" value={interaction.body} onChange={(e) => setInteraction({ ...interaction, body: e.target.value })} placeholder="خلاصه تماس، جلسه یا نکته مهم را ثبت کنید…" />
            <button className="btn btn-primary btn-sm" type="submit">ثبت تعامل</button>
          </form>
          <form className="followup-form" onSubmit={addFollowup}>
            <div className="followup-title"><IconCalendarPlus size={17} /> پیگیری بعدی</div>
            <input className="input" value={followup.title} onChange={(e) => setFollowup({ ...followup, title: e.target.value })} placeholder="مثلاً تماس برای هماهنگی جلسه" />
            <input className="input" type="datetime-local" value={followup.due_at} onChange={(e) => setFollowup({ ...followup, due_at: e.target.value })} />
            <button className="btn btn-outline btn-sm" type="submit">زمان‌بندی پیگیری</button>
          </form>
        </div>
      </div>

      <div className="relationship-history">
        <div className="history-column"><div className="history-title">پیگیری‌های باز <Badge color="blue">{data.followups.filter((item) => item.status === 'open').length}</Badge></div>
          {data.followups.length === 0 ? <p className="history-empty">هنوز پیگیری‌ای ثبت نشده است.</p> : data.followups.slice(0, 5).map((item) => <div className={`followup-row${item.status === 'done' ? ' done' : ''}`} key={item.id}><span><b>{item.title}</b><small>{item.status === 'done' ? 'انجام‌شده' : fmtDateTime(item.due_at)}</small></span>{item.status === 'open' && <button className="icon-btn" onClick={() => complete(item.id)} aria-label="انجام شد" title="انجام شد"><IconCheck size={16} /></button>}</div>)}
        </div>
        <div className="history-column"><div className="history-title">آخرین تعامل‌ها</div>
          {data.interactions.length === 0 ? <p className="history-empty">اولین تعامل این رابطه را ثبت کنید.</p> : data.interactions.slice(0, 5).map((item) => { const TypeIcon = types.find((t) => t.key === item.type)?.icon || IconNotes; return <div className="interaction-row" key={item.id}><span className="interaction-dot"><TypeIcon size={14} /></span><span><b>{types.find((t) => t.key === item.type)?.label}</b><p>{item.body}</p><small>{fmtDateTime(item.created_at)}</small></span></div>; })}
        </div>
      </div>
    </section>
  );
}
