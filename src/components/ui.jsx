import { IconX, IconAlertTriangle } from '@tabler/icons-react';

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
