import { useEffect, useState } from 'react';
import { IconSend, IconPlugConnected, IconKey, IconBell, IconBrandTelegram } from '@tabler/icons-react';
import { api } from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { LoadingCenter, Badge, Spinner, PasswordInput } from '../components/ui.jsx';
import { faNum, fmtDateTime } from '../lib/format.js';

function Toggle({ checked, onChange, label, desc }) {
  return (
    <label className="toggle-row">
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600 }}>{label}</div>
        {desc && <div className="dim text-sm">{desc}</div>}
      </div>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle" />
    </label>
  );
}

export default function Settings() {
  const { toast } = useToast();
  const [general, setGeneral] = useState(null);
  const [tg, setTg] = useState(null);
  const [tgForm, setTgForm] = useState({ enabled: false, bot_token: '', chat_id: '' });
  const [tgBusy, setTgBusy] = useState(false);
  const [logs, setLogs] = useState([]);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);

  const loadGeneral = () => api('/settings').then((d) => setGeneral(d.settings)).catch((e) => toast(e.message, 'error'));
  const loadTg = () => api('/telegram/status').then((d) => { setTg(d); setTgForm((f) => ({ ...f, enabled: d.enabled, chat_id: d.chatId })); }).catch((e) => toast(e.message, 'error'));
  const loadLogs = () => api('/telegram/logs').then((d) => setLogs(d.logs)).catch(() => {});

  useEffect(() => { loadGeneral(); loadTg(); loadLogs(); }, []);

  async function saveGeneral() {
    try {
      await api('/settings', { method: 'PUT', body: general });
      toast('تنظیمات ذخیره شد', 'success');
      loadGeneral();
    } catch (e) { toast(e.message, 'error'); }
  }

  async function saveTg() {
    setTgBusy(true);
    try {
      const body = { enabled: tgForm.enabled, chat_id: tgForm.chat_id };
      if (tgForm.bot_token) body.bot_token = tgForm.bot_token;
      await api('/telegram/settings', { method: 'POST', body });
      toast('تنظیمات تلگرام ذخیره شد', 'success');
      setTgForm((f) => ({ ...f, bot_token: '' }));
      loadTg();
    } catch (e) { toast(e.message, 'error'); }
    finally { setTgBusy(false); }
  }

  async function testConn() {
    try { const r = await api('/telegram/test-connection', { method: 'POST' }); toast(`اتصال برقرار است — @${r.bot.username}`, 'success'); }
    catch (e) { toast(e.message, 'error'); }
  }
  async function testMsg() {
    try { await api('/telegram/test-message', { method: 'POST' }); toast('پیام تست ارسال شد', 'success'); }
    catch (e) { toast(e.message, 'error'); }
  }

  async function changePw() {
    if (pw.next !== pw.confirm) { toast('تکرار رمز مطابقت ندارد', 'error'); return; }
    if (pw.next.length < 8) { toast('رمز جدید باید حداقل ۸ کاراکتر باشد', 'error'); return; }
    setPwBusy(true);
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword: pw.current, newPassword: pw.next } });
      toast('رمز عبور تغییر کرد', 'success');
      setPw({ current: '', next: '', confirm: '' });
    } catch (e) { toast(e.message, 'error'); }
    finally { setPwBusy(false); }
  }

  if (!general || !tg) return <LoadingCenter />;

  return (
    <div className="grid grid-2">
      <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
        <div className="card">
          <div className="card-head"><div className="card-title"><IconBell size={17} style={{ verticalAlign: -3 }} /> یادآوری‌ها</div></div>
          <Toggle checked={general.reminders_enabled} onChange={(v) => setGeneral({ ...general, reminders_enabled: v })} label="فعال بودن یادآوری‌ها" desc="ایجاد و ارسال خودکار یادآوری‌های تولد" />
          <Toggle checked={general.reminder_10_day_enabled} onChange={(v) => setGeneral({ ...general, reminder_10_day_enabled: v })} label="یادآوری ۱۰ روز قبل" />
          <Toggle checked={general.reminder_48_hour_enabled} onChange={(v) => setGeneral({ ...general, reminder_48_hour_enabled: v })} label="یادآوری ۴۸ ساعت قبل" />
          <div className="field" style={{ marginTop: 16 }}>
            <label className="label">ساعت ارسال اعلان (به وقت تهران)</label>
            <input className="input" type="time" value={general.birthday_notify_time} onChange={(e) => setGeneral({ ...general, birthday_notify_time: e.target.value })} />
          </div>
          <button className="btn btn-primary" onClick={saveGeneral}>ذخیره تنظیمات</button>
        </div>

        <div className="card">
          <div className="card-head"><div className="card-title"><IconKey size={17} style={{ verticalAlign: -3 }} /> تغییر رمز عبور</div></div>
          <div className="field"><label className="label">رمز فعلی</label><PasswordInput value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" ariaLabel="رمز فعلی" /></div>
          <div className="field"><label className="label">رمز جدید</label><PasswordInput value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" ariaLabel="رمز جدید" /></div>
          <div className="field"><label className="label">تکرار رمز جدید</label><PasswordInput value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" ariaLabel="تکرار رمز جدید" /></div>
          <button className="btn btn-primary" onClick={changePw} disabled={pwBusy}>{pwBusy && <Spinner />} تغییر رمز</button>
        </div>
      </div>

      <div className="flex" style={{ flexDirection: 'column', gap: 16 }}>
        <div className="card">
          <div className="card-head">
            <div className="card-title"><IconBrandTelegram size={18} style={{ verticalAlign: -3 }} /> تلگرام</div>
            <Badge color={tg.hasToken ? 'green' : 'gray'}>{tg.hasToken ? 'پیکربندی شده' : 'پیکربندی نشده'}</Badge>
          </div>
          <Toggle checked={tgForm.enabled} onChange={(v) => setTgForm({ ...tgForm, enabled: v })} label="فعال بودن تلگرام" />
          <div className="field">
            <label className="label">توکن ربات {tg.tokenMasked && <span className="dim">(فعلی: {tg.tokenMasked})</span>}</label>
            <PasswordInput dir="ltr" placeholder={tg.hasToken ? 'برای تغییر، توکن جدید وارد کنید' : 'Bot token'} value={tgForm.bot_token} onChange={(e) => setTgForm({ ...tgForm, bot_token: e.target.value })} ariaLabel="توکن ربات تلگرام" />
          </div>
          <div className="field">
            <label className="label">شناسه چت (Chat ID)</label>
            <input className="input" dir="ltr" placeholder="123456789" value={tgForm.chat_id} onChange={(e) => setTgForm({ ...tgForm, chat_id: e.target.value })} />
          </div>
          <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={saveTg} disabled={tgBusy}>{tgBusy && <Spinner />} ذخیره</button>
            <button className="btn btn-outline" onClick={testConn}><IconPlugConnected size={16} /> تست اتصال</button>
            <button className="btn btn-outline" onClick={testMsg}><IconSend size={16} /> پیام تست</button>
          </div>
        </div>

        <div className="card" style={{ padding: 0 }}>
          <div className="card-title" style={{ padding: '16px 20px 10px' }}>آخرین ارسال‌ها</div>
          {logs.length === 0 ? (
            <p className="muted" style={{ padding: '0 20px 18px' }}>هنوز ارسالی ثبت نشده است.</p>
          ) : (
            logs.slice(0, 6).map((l) => (
              <div key={l.id} className="notif-item">
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{l.full_name || '—'}</div>
                  <div className="dim text-sm">{fmtDateTime(l.created_at)}</div>
                  {l.error && <div className="dim text-sm" style={{ color: 'var(--danger)' }}>{l.error}</div>}
                </div>
                <Badge color={l.status === 'success' ? 'green' : 'red'}>{l.status === 'success' ? 'موفق' : 'ناموفق'}</Badge>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
