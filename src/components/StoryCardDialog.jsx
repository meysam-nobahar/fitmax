import { useState } from 'react';
import { IconDownload, IconBrandTelegram, IconSparkles } from '@tabler/icons-react';
import { api } from '../api.js';
import { useToast } from './Toast.jsx';
import { Modal, Spinner } from './ui.jsx';

export default function StoryCardDialog({ open, onClose, template, person, onGenerated }) {
  const { toast } = useToast();
  const [percent, setPercent] = useState('30');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [sending, setSending] = useState(false);

  if (!open) return null;

  const needsPercent = !!template.fields?.percent;
  const needsCode = !!template.fields?.code;

  async function generate() {
    setBusy(true);
    try {
      const data = await api('/storycards/generate', {
        method: 'POST',
        body: {
          person_id: Number(person.id),
          template_id: template.id,
          percent: needsPercent ? percent : undefined,
          code: needsCode ? code : undefined,
        },
      });
      setResult(data.card);
      toast('کارت استوری ساخته شد', 'success');
      onGenerated?.();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function sendTelegram() {
    setSending(true);
    try {
      await api(`/storycards/${result.id}/telegram`, { method: 'POST' });
      toast('کارت به تلگرام ارسال شد', 'success');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSending(false);
    }
  }

  function reset() {
    setResult(null);
    setCode('');
    setPercent('30');
  }

  return (
    <Modal open onClose={onClose} title={`کارت استوری — ${template.title}`} wide>
      <div className="story-dialog">
        <div className="story-preview">
          {result ? (
            <img src={result.image_path} alt="کارت تولید شده" />
          ) : (
            <img src={template.image} alt={template.title} />
          )}
        </div>

        <div>
          {result ? (
            <div className="field">
              <div className="label">کارت ساخته شد ✅</div>
              <div className="story-actions">
                <a className="btn btn-primary" href={result.image_path} download="fitmax-story-card.png">
                  <IconDownload size={17} /> دانلود کارت
                </a>
                <button className="btn btn-outline" onClick={sendTelegram} disabled={sending}>
                  {sending ? <Spinner /> : <IconBrandTelegram size={17} />} ارسال به تلگرام
                </button>
                <button className="btn btn-outline" onClick={reset}>ساخت دوباره</button>
              </div>
              {(result.discount_code || result.discount_percent) && (
                <div className="dim text-sm" style={{ marginTop: 8 }}>
                  کد: <b dir="ltr">{result.discount_code}</b> · تخفیف: <b>{result.discount_percent}٪</b>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="field">
                <label className="label">نام (به‌صورت خودکار از پروفایل)</label>
                <input className="input" value={person.full_name} disabled />
              </div>
              {needsPercent && (
                <div className="field">
                  <label className="label required">درصد تخفیف</label>
                  <input
                    className="input" type="number" min="0" max="100" dir="ltr"
                    value={percent} onChange={(e) => setPercent(e.target.value)}
                  />
                </div>
              )}
              {needsCode && (
                <div className="field">
                  <label className="label required">کد تخفیف</label>
                  <input
                    className="input" dir="ltr" placeholder="مثلاً FITMAX30"
                    value={code} onChange={(e) => setCode(e.target.value)}
                  />
                </div>
              )}
              <button
                className="btn btn-primary w-full"
                onClick={generate}
                disabled={busy || (needsCode && !code.trim())}
              >
                {busy ? <Spinner /> : <IconSparkles size={18} />} تولید کارت
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
