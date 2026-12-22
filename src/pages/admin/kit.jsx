// Shared dashboard building blocks — ported 1:1 from the Claude Design "gym-dashboard" UI kit (Shell.jsx).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import DS from '../../ds';

const { Icon, EmptyState, Toast, Button } = DS;

export function PageHeader({ title, subtitle, actions, back }) {
  const mobile = useIsMobile();
  return <div className="dbf-pagehead" style={{ display: 'flex', alignItems: mobile ? 'stretch' : 'flex-end', flexDirection: mobile ? 'column' : 'row', justifyContent: 'space-between', gap: mobile ? 14 : 16, flexWrap: mobile ? 'nowrap' : 'wrap', marginBottom: mobile ? 18 : 24 }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: mobile ? 4 : 6, minWidth: 0 }}>
      {back ? <button type="button" onClick={back.onClick} style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', padding: '4px 0', cursor: 'pointer', font: '500 13px/1 var(--font-sans)', color: 'var(--grey-500)', marginBottom: 2 }}><Icon name="arrow-left" size={14} />{back.label}</button> : null}
      {title ? <h1 style={{ margin: 0, font: mobile ? '600 26px/1.15 var(--font-display)' : 'var(--type-h1)', letterSpacing: mobile ? '-0.03em' : 'var(--tracking-h1)', overflowWrap: 'anywhere' }}>{title}</h1> : null}
      {subtitle ? <p style={{ margin: 0, font: mobile ? 'var(--type-body-s)' : 'var(--type-body)', color: 'var(--text-secondary)' }}>{subtitle}</p> : null}
    </div>
    {actions ? <div className={mobile ? 'dbf-pagehead-actions' : undefined} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{actions}</div> : null}
  </div>;
}

export function Panel({ title, action, children, pad = 20, style }) {
  return <section data-snow="" style={{ background: 'var(--card-bg, #fff)', border: '1px solid var(--glass-edge, var(--border-default))', backdropFilter: 'var(--glass-blur, none)', WebkitBackdropFilter: 'var(--glass-blur, none)', boxShadow: 'var(--glass-shadow, none)', borderRadius: 'var(--radius-lg)', minWidth: 0, display: 'flex', flexDirection: 'column', ...style }}>
    {title ? <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '16px 20px 0' }}><h2 style={{ margin: 0, font: 'var(--type-h4)', letterSpacing: 'var(--tracking-h4)' }}>{title}</h2>{action}</div> : null}
    <div style={{ padding: pad, flex: 1, minWidth: 0 }}>{children}</div>
  </section>;
}

export function Locked({ reason }) {
  return <div style={{ maxWidth: 420, margin: '80px auto', textAlign: 'center' }}>
    <EmptyState icon="lock" title="You don’t have access to this page" description={reason || 'Your role doesn’t include this section. Ask the gym owner to update your permissions in Staff & Roles.'} />
  </div>;
}

export function Boxed({ children }) {
  return <div style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--box-r, 18px)', background: '#fff', overflow: 'hidden' }}>{children}</div>;
}

export function Loading() {
  return <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><DS.Spinner size={22} label="Loading" /></div>;
}

export function ErrorAlert({ error, onRetry, style }) {
  if (!error) return null;
  return <DS.Alert tone="danger" title="Something went wrong" style={{ marginBottom: 16, ...style }} action={onRetry ? <Button size="sm" variant="secondary" onClick={() => onRetry()}>Retry</Button> : null}>
    {error.message || String(error)}{error.requestId ? ` · ref ${error.requestId}` : ''}
  </DS.Alert>;
}

export const Muted = ({ children = '—' }) => <span style={{ color: 'var(--grey-300)' }}>{children}</span>;
export const grid = (min, gap = 12) => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit,minmax(${min},1fr))`, gap });
export const col = (gap = 16) => ({ display: 'flex', flexDirection: 'column', gap });
export const label13 = { font: '500 13px/1.3 var(--font-sans)' };
export const caption = { font: 'var(--type-caption)', color: 'var(--grey-500)' };

// Member status → Badge tone (design MS map + API statuses)
export const MS = {
  active: ['success', 'Active'], expiring: ['warning', 'Expiring'], expired: ['danger', 'Expired'], frozen: ['info', 'Frozen'],
  suspended: ['warning', 'Suspended'], pending: ['warning', 'Payment due'], upcoming: ['neutral', 'Starts soon'], cancelled: ['neutral', 'Cancelled'],
  no_plan: ['neutral', 'No plan'], archived: ['neutral', 'Archived'],
};
export const msOf = (s) => MS[s] || ['neutral', String(s || '—').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())];

// ---- Toasts (design: fixed bottom-right DS Toast) ----
const ToastCtx = createContext(() => {});
export function ToastHost({ children }) {
  const [toast, setToast] = useState(null);
  const t = useRef();
  const notify = useCallback((x) => {
    const v = typeof x === 'string' ? { title: x } : x;
    setToast({ tone: 'success', ...v });
    clearTimeout(t.current);
    t.current = setTimeout(() => setToast(null), v.action ? 10000 : 4000);
  }, []);
  return <ToastCtx.Provider value={notify}>
    {children}
    {toast ? <div className="dbf-toast-host" style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 400, maxWidth: 'calc(100vw - 48px)' }}><Toast {...toast} onClose={() => setToast(null)} /></div> : null}
  </ToastCtx.Provider>;
}
export const useNotify = () => useContext(ToastCtx);
export const notifyError = (notify, e) => notify({ tone: 'danger', title: 'Couldn’t complete that', message: e?.message || String(e) });

// ---- formatting helpers for DS components (they expect rupees, not paise) ----
export const rs = (paise) => (paise === null || paise === undefined ? null : Math.round(Number(paise)) / 100);
export const inr = (paise) => {
  if (paise === null || paise === undefined) return '—';
  const r = Math.round(Number(paise)) / 100;
  const frac = r % 1 !== 0;
  return '₹' + r.toLocaleString('en-IN', { minimumFractionDigits: frac ? 2 : 0, maximumFractionDigits: 2 });
};
export const inrShort = (paise) => {
  const r = Number(paise || 0) / 100;
  if (r >= 1e7) return '₹' + (r / 1e7).toFixed(2) + 'Cr';
  if (r >= 1e5) return '₹' + (r / 1e5).toFixed(2) + 'L';
  return '₹' + r.toLocaleString('en-IN', { maximumFractionDigits: 0 });
};
export const num = (v) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('en-IN'));

export function downloadCsv(filename, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Phone layout switch (≤ 760px)
export function useIsMobile(q = '(max-width: 760px)') {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const h = () => setM(mq.matches); mq.addEventListener('change', h); return () => mq.removeEventListener('change', h); }, [q]);
  return m;
}

/** iPhone Safari keeps fixed bottom bars where the keyboard was after it closes ("floating tab bar").
 *  - marks <html> with .dbf-kb while the on-screen keyboard is open (bars hide, like native apps)
 *  - nudges Safari to recompute the viewport when the keyboard closes
 *  - exposes --vv-bottom: the gap between the layout and visual viewport bottoms, so bars sit on the real bottom edge */
export function useStableViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    let raf = 0;
    const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable) && !['checkbox', 'radio', 'button', 'submit', 'file', 'range'].includes(a.type); };
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = vv ? vv.height : window.innerHeight;
        const kb = typing() && (window.innerHeight - h > 120 || window.matchMedia('(pointer: coarse)').matches);
        root.classList.toggle('dbf-kb', !!kb);
        const gap = vv ? Math.max(0, Math.round(window.innerHeight - (vv.offsetTop + vv.height))) : 0;
        root.style.setProperty('--vv-bottom', (kb ? 0 : gap) + 'px');
      });
    };
    const settle = () => { setTimeout(() => { if (!typing()) { window.scrollTo(window.scrollX, window.scrollY); root.classList.remove('dbf-kb'); } update(); }, 80); };
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', settle);
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('orientationchange', settle);
    update();
    return () => { cancelAnimationFrame(raf); document.removeEventListener('focusin', update); document.removeEventListener('focusout', settle); vv?.removeEventListener('resize', update); vv?.removeEventListener('scroll', update); window.removeEventListener('orientationchange', settle); root.classList.remove('dbf-kb'); };
  }, []);
}

/** Phone bottom navigation: 5 equal slots, the primary action (scan) as a raised round button dead centre. */
export function BottomNav({ items, value, onChange, label = 'Main' }) {
  return <nav className="dbf-bottom-bar dbf-bnav" aria-label={label}>
    <div className="dbf-bnav-in" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((it) => (it.primary
        ? <button key={it.id} type="button" className="dbf-bnav-fab" aria-label={it.label} onClick={() => onChange(it.id)}><span className="dbf-bnav-fab-btn"><Icon name={it.icon} size={26} /></span><span>{it.label}</span></button>
        : <button key={it.id} type="button" className={'dbf-bnav-item' + (value === it.id ? ' on' : '')} aria-current={value === it.id ? 'page' : undefined} onClick={() => onChange(it.id)}>
          <span style={{ position: 'relative', display: 'flex' }}><Icon name={it.icon} size={22} />{it.badge ? <span className="dbf-bnav-dot" /> : null}</span><span>{it.label}</span>
        </button>))}
    </div>
  </nav>;
}
