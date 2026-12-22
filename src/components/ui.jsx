import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { initials, title } from '../lib/format';

export const Spinner = ({ size = 18 }) => <span className="spinner" style={{ width: size, height: size }} />;

export function Button({ variant = 'primary', size, loading, children, className = '', icon, ...p }) {
  return (
    <button className={`btn btn-${variant} ${size ? 'btn-' + size : ''} ${className}`} disabled={loading || p.disabled} {...p}>
      {loading ? <Spinner size={14} /> : icon}
      {children && <span>{children}</span>}
    </button>
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field-label">{label}</span>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}
export const Input = (p) => <input className="input" {...p} />;
export const Textarea = (p) => <textarea className="input textarea" rows={3} {...p} />;
export function Select({ options = [], placeholder, ...p }) {
  return (
    <select className="input select" {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{title(o)}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}
export function PhoneInput({ value, onChange, autoFocus, ...p }) {
  return (
    <div className="phone-input">
      <span className="phone-cc">🇮🇳 +91</span>
      <input className="input" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={11}
        value={value} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))} {...p} />
    </div>
  );
}
export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <label className={`toggle ${disabled ? 'is-disabled' : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track"><span className="toggle-thumb" /></span>
      {label && <span>{label}</span>}
    </label>
  );
}

export function Card({ title: t, action, children, className = '', pad = true }) {
  return (
    <section className={`card ${className}`}>
      {(t || action) && <header className="card-head"><h3>{t}</h3>{action}</header>}
      <div className={pad ? 'card-body' : ''}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, sub, dark, icon }) {
  return (
    <div className={`stat ${dark ? 'stat-dark' : ''}`}>
      <div className="stat-label">{icon}{label}</div>
      <div className="stat-value">{value ?? '—'}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

const TONE = {
  active: 'green', success: 'green', recorded: 'green', approved: 'green', imported: 'green', ready: 'green', completed: 'green', committed: 'green', paid: 'green', on_app: 'green',
  expiring: 'amber', pending: 'amber', upcoming: 'blue', frozen: 'blue', invited: 'blue', processing: 'blue', previewed: 'blue', parsing: 'blue', existing: 'blue',
  expired: 'red', cancelled: 'red', voided: 'red', rejected: 'red', suspended: 'red', denied: 'red', failed: 'red', fix: 'amber', dues: 'red', deactivated: 'gray',
  archived: 'gray', skipped: 'gray', no_plan: 'gray', away: 'amber', not_on_app: 'gray',
};
export function Badge({ children, tone, status }) {
  const t = tone || TONE[String(status || children).toLowerCase()] || 'gray';
  return <span className={`badge badge-${t}`}>{status ? title(status) : children}</span>;
}

export function Avatar({ name, src, size = 36 }) {
  return src
    ? <img className="avatar" src={src} alt="" style={{ width: size, height: size }} />
    : <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name)}</span>;
}

export function Empty({ icon = '◌', title: t, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      {t && <h4>{t}</h4>}
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-error">
      <span>{error.message || String(error)}{error.requestId && <small className="muted"> · ref {error.requestId}</small>}</span>
      {onRetry && <Button variant="ghost" size="sm" onClick={() => onRetry()}>Retry</Button>}
    </div>
  );
}
export const Alert = ({ tone = 'info', children }) => <div className={`alert alert-${tone}`}>{children}</div>;

export function Loading({ label = 'Loading…' }) {
  return <div className="loading"><Spinner /> <span>{label}</span></div>;
}

export function Modal({ open, onClose, title: t, children, footer, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true">
        <header className="modal-head"><h3>{t}</h3><button className="icon-btn" onClick={onClose} aria-label="Close">✕</button></header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function Tabs({ tabs, value, onChange, counts = {} }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => {
        const v = typeof t === 'string' ? t : t.value;
        const l = typeof t === 'string' ? title(t) : t.label;
        return (
          <button key={v} role="tab" className={`tab ${value === v ? 'is-active' : ''}`} onClick={() => onChange(v)}>
            {l}{counts[v] !== undefined && counts[v] !== null && <span className="tab-count">{counts[v]}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="segmented">
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        return <button key={v} className={value === v ? 'is-active' : ''} onClick={() => onChange(v)}>{typeof o === 'string' ? title(o) : o.label}</button>;
      })}
    </div>
  );
}

export function PageHead({ title: t, sub, actions, back }) {
  return (
    <div className="page-head">
      <div>
        {back}
        <h1>{t}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function KV({ rows }) {
  return (
    <dl className="kv">
      {rows.filter(Boolean).map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v ?? '—'}</dd></div>))}
    </dl>
  );
}

// ---------- Toasts ----------
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const push = useCallback((msg, tone = 'ok') => {
    const id = Math.random();
    setList((l) => [...l, { id, msg, tone }]);
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">{list.map((t) => <div key={t.id} className={`toast toast-${t.tone}`}>{t.tone === 'error' ? '⚠' : '✓'} {t.msg}</div>)}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------- Confirm ----------
export function Confirm({ open, onClose, onConfirm, title: t, children, confirmLabel = 'Confirm', danger, loading }) {
  return (
    <Modal open={open} onClose={onClose} title={t}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      {children}
    </Modal>
  );
}

export function Bars({ data, labelKey = 'label', valueKey = 'value', height = 140, highlight }) {
  const max = Math.max(1, ...data.map((d) => Number(d[valueKey]) || 0));
  return (
    <div className="bars" style={{ height }}>
      {data.map((d, i) => {
        const v = Number(d[valueKey]) || 0;
        return (
          <div key={i} className={`bar-col ${highlight === i ? 'is-hi' : ''}`} title={`${d[labelKey]}: ${v}`}>
            <div className="bar-val">{v || ''}</div>
            <div className="bar" style={{ height: `${(v / max) * 100}%` }} />
            <div className="bar-label">{d[labelKey]}</div>
          </div>
        );
      })}
    </div>
  );
}
