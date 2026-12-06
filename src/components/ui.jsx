import { useEffect, useState } from 'react';
import { IconX, IconAlertTriangle, IconEye, IconEyeOff } from '@tabler/icons-react';

export function PasswordInput({ value, onChange, placeholder, dir = 'rtl', autoComplete = 'off', ariaLabel }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw-field">
      <input
        className="input"
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        dir={dir}
        autoComplete={autoComplete}
        aria-label={ariaLabel}
      />
      <button
        type="button"
        className="pw-toggle"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setShow((v) => !v)}
        aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}
        aria-pressed={show}
        title={show ? 'پنهان کردن رمز' : 'نمایش رمز'}
      >
        {show ? <IconEyeOff size={18} /> : <IconEye size={18} />}
      </button>
    </div>
  );
}

export function Spinner({ size }) {
  return <div className="spinner" style={size ? { width: size, height: size } : undefined} />;
}

export function LoadingCenter() {
  return <div className="loading-center"><div className="spinner spinner-lg" /></div>;
}

export function EmptyState({ icon: Icon, title, hint, children }) {
  return (
    <div className="empty">
      {Icon && <Icon size={42} stroke={1.3} />}
      <div className="empty-title">{title}</div>
      {hint && <div>{hint}</div>}
      {children}
    </div>
  );
}

export function Badge({ color = 'gray', children }) {
  return <span className={`badge badge-${color}`}>{children}</span>;
}

export function Modal({ open, onClose, title, children, footer, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') onClose?.(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={`modal${wide ? ' modal-wide' : ''}`}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="بستن">
            <IconX size={20} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'تأیید', danger }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-8">
          <IconAlertTriangle size={20} color={danger ? '#ef4444' : '#f59e0b'} />
          {title}
        </span>
      }
      footer={
        <>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>{confirmLabel}</button>
          <button className="btn btn-outline" onClick={onClose}>انصراف</button>
        </>
      }
    >
      <p className="muted" style={{ margin: 0 }}>{message}</p>
    </Modal>
  );
}
