import { useEffect, useState } from 'react';
import { IconDownload, IconX } from '@tabler/icons-react';

const DISMISS_KEY = 'fitmax:install-dismissed';

export default function InstallBanner() {
  const [promptEvent, setPromptEvent] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
    let dismissed = false;
    try { dismissed = localStorage.getItem(DISMISS_KEY) === '1'; } catch { /* private mode */ }
    if (standalone || dismissed) return undefined;

    const onPrompt = (event) => {
      event.preventDefault();
      setPromptEvent(event);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  function dismiss() {
    setVisible(false);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* private mode */ }
  }

  async function install() {
    if (!promptEvent) return;
    promptEvent.prompt();
    try { await promptEvent.userChoice; } catch { /* dismissed */ }
    setVisible(false);
    setPromptEvent(null);
  }

  if (!visible) return null;

  return (
    <div className="install-banner" role="region" aria-label="نصب اپلیکیشن">
      <span className="install-banner-icon"><IconDownload size={19} /></span>
      <div className="install-banner-text">
        <b>FITMAX را روی صفحه اصلی نصب کنید</b>
        <span>تمام‌صفحه و سریع، مثل یک اپلیکیشن واقعی</span>
      </div>
      <button className="btn btn-primary btn-sm" onClick={install}>نصب</button>
      <button className="icon-btn install-close" onClick={dismiss} aria-label="بستن پیشنهاد نصب">
        <IconX size={17} />
      </button>
    </div>
  );
}
