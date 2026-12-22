// Member app (web) — phone-first, built on the DUMBBEL.fit design system.
// Home (steps, calories, BMI) · check in (scan gym QR / my QR) · renew · pay dues · pay in advance · visits · gyms · profile.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items } from '../../lib/api';
import { useApi, useInterval } from '../../lib/hooks';
import { fmtDate, fmtTime, monthISO, todayISO } from '../../lib/format';
import { MemberLogin } from '../site/Auth';
import { BottomNav, ToastHost, useIsMobile, useNotify, useStableViewport } from '../admin/kit';
import PhotoPicker from '../../components/PhotoPicker';
import Workout, { WorkoutPromo } from './Workout';
import PingMe, { PingMeCheckinPromo, PingMeFloatingBanner, usePingMeLive } from './PingMe';
import { BMI_COLORS, BmiCard, BodyFigure, BodySheet, HealthBlock, StepProvider, bmiLabel, bmiOf } from './Health';
import { DisputeFix, LocationFix, ScanGymQr, ScanViewfinder, StaffShiftOutcome, camMessage, checkInWithCode, startScanner, stopScanner, useIosLook } from './SelfCheckin';

const { StreakCard, MacroRow, ChatBubble, NavBar, ListRow, MembershipCard, BarChart, FilterChip, Switch, Button, Badge, Icon, Avatar, Alert, StatCard, ProgressRing, ProgressBar, AttendanceCalendar, PaymentCard, EmptyState, Spinner, Input, Select, SegmentedControl, Modal, BottomSheet, TabBar, Wordmark, IconButton, Menu, Textarea, FileUpload, DatePicker, ConfirmDialog } = DS;

const SEL = 'dumbbel.member.selected';

// Feature switches — the member app currently ships only check-in, membership/renew and activity.
// The rest is parked (code kept). Flip a flag to true to bring that feature back.
const FEATURES = {
  explore: false, // Explore gyms map + gym pages + visit booking
  nutrition: false, // Nutrition, food log, AI nutrition chat, fitness goal / diet profile
  coach: false, // "Coach insight" card on Home
  crowd: false, // Live crowd card on Home
};
const Explore = lazy(() => import('./Explore'));
const mid = (g) => g.member_id || g.member?.id || g.id;
const gname = (g) => g.gym?.name || g.gym_name || g.name || 'Your gym';
const cur = (g) => g.current || g.current_membership || g.membership || {};
const inr = (p) => '₹' + ((Number(p) || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: (Number(p) || 0) % 100 ? 2 : 0 });
const card = { background: '#FFFFFF', borderRadius: 16, border: '1px solid #E2E4EA' }; // iPhone grouped card: white on the grey page, no border
const STATUS = { active: ['success', 'Active'], expiring: ['warning', 'Expiring soon'], expired: ['danger', 'Expired'], frozen: ['info', 'Frozen'], suspended: ['warning', 'Suspended'], cancelled: ['neutral', 'Cancelled'], upcoming: ['neutral', 'Starts soon'] };
const st = (s) => STATUS[s] || ['neutral', s ? s[0].toUpperCase() + s.slice(1) : 'No plan'];

/** How the member pays.
 *  On a phone: one tap opens Google Pay / PhonePe / Paytm with the gym's UPI ID and the amount filled in.
 *  If the app refuses (some apps block "tap to pay" to personal UPI IDs), the backup is right below: save the QR and
 *  scan it from the gallery, or pay to the UPI ID. On a computer: scan the QR with your phone. Then paste the UTR. */
const APP_STYLE = { gpay: ['#fff', '#1F1F1F', '1px solid var(--border-default)'], phonepe: ['#5F259F', '#fff', 'none'], paytm: ['#00BAF2', '#fff', 'none'], bhim: ['#fff', '#1F1F1F', '1px solid var(--border-default)'], generic: ['#fff', '#C9A23F', '1px solid var(--border-default)'] };
export function PayOptions({ req, links, mobile }) {
  const notify = useNotify();
  const [backup, setBackup] = useState(!mobile || !Object.keys(links || {}).length);
  const canvasId = `upi-qr-${req.id}`;
  const amount = (req.amount_paise / 100).toFixed(2).replace(/\.00$/, '');
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); notify({ title: `${what} copied`, message: text }); } catch { notify({ title: what, message: text }); } };
  const saveQr = () => {
    const c = document.getElementById(canvasId);
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `pay-${String(req.payee_name || 'gym').replace(/\W+/g, '-')}-${amount}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    notify({ title: 'QR saved', message: 'Open your UPI app → Scan → gallery icon → pick this QR.' });
  };
  const opened = () => { try { sessionStorage.setItem('dumbbel.upi.opened', req.id); } catch { /* */ } };
  const apps = APPS.filter(([k]) => links?.[k] && k !== 'bhim');
  const step = { font: 'var(--type-body-s)', color: 'var(--grey-700)', lineHeight: 1.55 };
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    {mobile && apps.length ? <>
      <span style={{ font: '600 13px/1.2 var(--font-sans)', color: 'var(--grey-600)' }}>1. Pay with your UPI app</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {apps.map(([k, l]) => { const [bg, fg, bd] = APP_STYLE[k] || APP_STYLE.generic; return <a key={k} href={links[k]} onClick={opened}
          style={{ gridColumn: k === 'generic' ? '1 / -1' : undefined, display: 'flex', alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: 14, background: bg, color: fg, border: bd, font: '600 15px/1 var(--font-sans)', textDecoration: 'none' }}>{k === 'generic' ? 'Other UPI app' : l === 'Google Pay' ? 'GPay' : l}</a>; })}
      </div>
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Opens the app with <b>{req.payee_name}</b> and <b>{inr(req.amount_paise)}</b> filled in. Pay, then come back here.</span>
      <button type="button" onClick={() => setBackup((v) => !v)} style={{ alignSelf: 'flex-start', border: 'none', background: 'none', padding: 0, color: '#C9A23F', font: '500 14px/1.3 var(--font-sans)', cursor: 'pointer' }}>{backup ? 'Hide other ways to pay' : 'App said it can’t pay? Other ways to pay'}</button>
    </> : null}
    {backup ? <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {req.upi_uri ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{mobile ? 'Scan this QR in your UPI app' : 'Scan with any UPI app on your phone'}</span>
        <div style={{ padding: 12, border: '1px solid var(--border-default)', borderRadius: 16, background: '#fff' }}><QRCodeCanvas id={canvasId} value={req.upi_uri} size={mobile ? 170 : 200} level="M" includeMargin={false} /></div>
      </div> : null}
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {mobile ? <Button size="sm" icon="download" style={{ gridColumn: 'span 2' }} onClick={saveQr}>Save QR to gallery</Button> : <Button size="sm" variant="secondary" icon="download" onClick={saveQr}>Save QR</Button>}
        <Button size="sm" variant="secondary" icon="copy" onClick={() => copy(req.vpa, 'UPI ID')}>Copy UPI ID</Button>
        <Button size="sm" variant="secondary" icon="copy" onClick={() => copy(amount, 'Amount')}>Copy ₹{amount}</Button>
      </div>
      {mobile ? <div style={{ ...card, padding: 12, background: 'var(--grey-50)' }}>
        <ol style={{ ...step, margin: 0, paddingLeft: 18 }}>
          <li>Tap <b>Save QR to gallery</b>, open your UPI app → <b>Scan</b> → <b>gallery</b> icon → pick the QR.</li>
          <li>Or in your app choose <b>Pay to UPI ID</b>, paste <span style={{ fontFamily: 'var(--font-mono)' }}>{req.vpa}</span> and enter ₹{amount}.</li>
        </ol>
      </div> : null}
    </div> : null}
  </div>;
}

/** The 12-digit UTR: where to find it, with a Paste button. */
function UtrInput({ value, onChange, error }) {
  const [pasteErr, setPasteErr] = useState(null);
  const paste = async () => {
    setPasteErr(null);
    try { const t = await navigator.clipboard.readText(); const d = (t.match(/\d{12}/) || [String(t).replace(/\D/g, '')])[0].slice(0, 12); if (d) onChange(d); else setPasteErr('No 12-digit number copied yet.'); }
    catch { setPasteErr('Long-press the box and choose Paste.'); }
  };
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    <span style={{ font: '600 13px/1.2 var(--font-sans)', color: 'var(--grey-600)' }}>2. Paste the UTR from your UPI app</span>
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, minWidth: 0 }}><Input value={value} onChange={(v) => onChange(v.replace(/\D/g, '').slice(0, 12))} inputMode="numeric" placeholder="12-digit UTR" error={error || pasteErr || undefined} size="lg" aria-label="UTR" /></div>
      <Button size="lg" variant="secondary" icon="copy" onClick={paste}>Paste</Button>
    </div>
    <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', lineHeight: 1.5 }}>In the app open the payment you just made and copy the <b>UPI Ref No. / UTR</b> (12 digits). Google Pay: “UPI transaction ID”. PhonePe: “UTR”. Paytm: “UPI Ref No.”</span>
  </div>;
}

/** Bottom sheet on phones, centred modal on larger screens. */
function Sheet({ title, description, onClose, children, footer, width = 480 }) {
  const mobile = useIsMobile();
  if (mobile) return <BottomSheet open onClose={onClose} title={title} description={description} footer={footer}>{children}</BottomSheet>;
  return <Modal open onClose={onClose} title={title} description={description} footer={footer} width={width}>{children}</Modal>;
}
const Section = ({ title, action, children, style }) => <section style={{ display: 'flex', flexDirection: 'column', gap: 12, ...style }}>
  {title ? <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><h2 style={{ margin: 0, font: 'var(--type-h3)', letterSpacing: 'var(--tracking-h3)' }}>{title}</h2>{action}</div> : null}
  {children}
</section>;
const Loading = () => <div style={{ display: 'grid', placeItems: 'center', padding: 40 }}><Spinner size={22} label="Loading" /></div>;

// ================================================================ My QR (front-desk fallback) — real, scannable QR
function MyQr({ memberId, g }) {
  const { api } = useAuth();
  const [q, setQ] = useState(null);
  const [err, setErr] = useState(null);
  const [left, setLeft] = useState(30);
  const load = async () => {
    try { const r = await api.get('/v1/me/qr', { member_id: memberId }); setQ(r); setErr(null); setLeft(Math.min(60, r.expires_at ? Math.max(5, Math.round((new Date(r.expires_at) - Date.now()) / 1000)) : r.refresh_in_sec || 30)); } catch (e) { setErr(e); setLeft(15); }
  };
  useEffect(() => { load(); }, [memberId]); // eslint-disable-line react-hooks/exhaustive-deps
  useInterval(() => setLeft((l) => { if (l <= 1) { load(); return 30; } return l - 1; }), 1000, !document.hidden);
  const c = cur(g);
  return <div style={{ background: 'linear-gradient(160deg, #2C2C2E 0%, #000 70%)', color: '#fff', borderRadius: 22, padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
    <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Wordmark size={14} tone="light" />{c.status ? <span style={{ display: 'flex', alignItems: 'center', gap: 6, font: '500 12px/1 var(--font-sans)' }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: q?.token ? 'var(--green-600)' : 'var(--red-600)' }} />{q?.token ? 'Valid' : 'Not valid'}</span> : null}</div>
    {err ? <Alert tone="danger">{err.message}</Alert> : !q ? <div style={{ height: 240, display: 'grid', placeItems: 'center' }}><Spinner color="#fff" /></div> : q.token ? <>
      <div style={{ background: '#fff', borderRadius: 18, padding: 14 }}><QRCodeSVG value={q.token} size={216} level="M" /></div>
      <div style={{ width: '100%' }}><ProgressBar value={left} max={30} height={4} /><p style={{ margin: '8px 0 0', textAlign: 'center', font: 'var(--type-caption)', color: 'rgba(255,255,255,.6)' }}>Show at the front desk · refreshes in {left}s</p></div>
    </> : <div style={{ textAlign: 'center', padding: '24px 8px', display: 'flex', flexDirection: 'column', gap: 8 }}><Icon name="ban" size={30} color="#fff" style={{ margin: '0 auto' }} /><b>Entry not allowed</b><span style={{ font: 'var(--type-body-s)', color: 'rgba(255,255,255,.65)' }}>{q.message || 'Your membership doesn’t allow entry right now.'}</span></div>}
    <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,.12)', paddingTop: 12, font: 'var(--type-body-s)' }}><span>{c.plan_name || 'No plan'}</span><span style={{ fontFamily: 'var(--font-mono)', opacity: 0.7 }}>{g.member_code || g.code || ''}</span></div>
  </div>;
}

function CheckinSheet({ g, onClose, onDone }) {
  const [mode, setMode] = useState('choose');
  if (mode === 'scan') return <ScanGymQr onClose={onClose} onDone={onDone} />;
  return <Sheet title={mode === 'qr' ? 'My QR' : 'Check in'} onClose={onClose}>
    {mode === 'qr' ? <MyQr memberId={mid(g)} g={g} /> : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <BigOption icon="scan-line" title="Scan the gym QR" sub="Point your camera at the QR at the entrance" primary onClick={() => setMode('scan')} />
      <BigOption icon="qr-code" title="Show my QR" sub="If the front desk asks to scan you" onClick={() => setMode('qr')} />
    </div>}
  </Sheet>;
}
const BigOption = ({ icon, title, sub, onClick, primary }) => <button type="button" onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 16, borderRadius: 16, border: 'none', background: primary ? '#C9A23F' : '#fff', color: primary ? '#fff' : 'inherit', cursor: 'pointer', textAlign: 'left', width: '100%' }}>
  <span style={{ width: 44, height: 44, borderRadius: 12, display: 'grid', placeItems: 'center', background: primary ? 'rgba(255,255,255,.12)' : 'var(--grey-100)', flex: 'none' }}><Icon name={icon} size={20} /></span>
  <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}><b style={{ font: '600 15px/1.2 var(--font-sans)' }}>{title}</b><span style={{ font: 'var(--type-body-s)', opacity: 0.7 }}>{sub}</span></span>
  <Icon name="chevron-right" size={18} style={{ opacity: 0.6 }} />
</button>;

// ================================================================ UPI payment (dues · advance · renewal)
const APPS = [['gpay', 'Google Pay'], ['phonepe', 'PhonePe'], ['paytm', 'Paytm'], ['bhim', 'BHIM'], ['generic', 'Other UPI app']];
function UpiSheet({ memberId, mode = 'dues', initial, onClose, onDone }) {
  const { api } = useAuth();
  const mobile = useIsMobile();
  const info = useApi(() => api.get('/v1/me/upi', { member_id: memberId }), [memberId]);
  const [req, setReq] = useState(initial || null);
  const [amt, setAmt] = useState('');
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const d = info.data;
  useEffect(() => {
    if (!d) return;
    if (!initial && mode === 'dues' && d.open_request && ['pending', 'claimed'].includes(d.open_request.status)) setReq(d.open_request);
    if (!amt && mode === 'dues' && d.due_paise) setAmt(String(d.due_paise / 100));
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  useInterval(async () => { try { setReq(await api.get(`/v1/me/upi-requests/${req.id}`)); } catch { /* */ } }, 6000, !!req && ['claimed', 'pending'].includes(req.status));
  const start = async () => { setBusy(true); setErr(null); try { setReq(await api.post('/v1/me/upi-requests', { member_id: memberId, amount_paise: amt ? Math.round(Number(amt) * 100) : null })); } catch (e) { setErr(e); } finally { setBusy(false); } };
  const claim = async () => { setBusy(true); setErr(null); try { setReq(await api.post(`/v1/me/upi-requests/${req.id}/claim`, { utr })); } catch (e) { setErr(e.code === 'DUPLICATE_REFERENCE' ? { message: 'This UTR was already used. Check the 12-digit number in your UPI app.' } : e); } finally { setBusy(false); } };
  const cancel = async () => { try { await api.post(`/v1/me/upi-requests/${req.id}/cancel`); } catch { /* */ } setReq(null); };
  const heading = req?.purpose === 'renewal' ? 'Renew by UPI' : mode === 'advance' ? 'Pay in advance' : 'Pay dues';
  const due = d?.due_paise || 0;
  const amtP = Math.round(Number(amt || 0) * 100);

  let body; let footer;
  if (info.loading && !d) body = <Loading />;
  else if (info.error) body = <Alert tone="danger">{info.error.message}</Alert>;
  else if (!d?.upi_enabled && !req) body = <Alert tone="info" title="Online payment isn’t set up yet">Your gym hasn’t added a UPI ID. Please pay at the front desk.</Alert>;
  else if (req?.status === 'verified') {
    body = <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', padding: '12px 0' }}><span style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--green-600)', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name="check" size={30} /></span><b style={{ font: 'var(--type-h2)' }}>{req.purpose === 'renewal' ? 'Membership renewed' : 'Payment confirmed'}</b><span style={{ color: 'var(--grey-600)' }}>{inr(req.amount_paise)}{req.plan_name ? ` · ${req.plan_name}` : ''}{req.receipt_no ? ` · receipt ${req.receipt_no}` : ''}</span></div>;
    footer = <Button fullWidth onClick={onDone}>Done</Button>;
  } else if (req?.status === 'claimed') {
    body = <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center', padding: '12px 0' }}><Spinner size={26} /><b style={{ font: 'var(--type-h3)' }}>Waiting for the gym to confirm</b><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{inr(req.amount_paise)} · UTR <span style={{ fontFamily: 'var(--font-mono)' }}>{req.utr}</span><br />The gym checks their bank and confirms — usually within a few hours. You can close this; we’ll keep it here.</span></div>;
    footer = <Button fullWidth variant="secondary" onClick={onClose}>Close</Button>;
  } else if (req?.status === 'rejected') {
    body = <Alert tone="danger" title="The gym couldn’t find this payment">{req.reject_reason || 'Please talk to the front desk.'}</Alert>;
    footer = <Button fullWidth onClick={() => setReq(null)}>Try again</Button>;
  } else if (req && ['pending', 'expired'].includes(req.status)) {
    const links = req.app_links || {};
    body = <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {req.purpose === 'renewal' ? <Alert tone="info">Renewing to <b>{req.plan_name}</b>. The new membership starts once the gym confirms this payment.</Alert> : null}
      <div style={{ textAlign: 'center' }}><div style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Pay</div><div style={{ font: 'var(--type-metric-xl)', fontSize: 44, letterSpacing: 'var(--tracking-metric)' }}>{inr(req.amount_paise)}</div><div style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>to {req.payee_name} · <span style={{ fontFamily: 'var(--font-mono)' }}>{req.vpa}</span></div></div>
      <PayOptions req={req} links={links} mobile={mobile} />
      <div style={{ height: 1, background: 'var(--border-subtle)' }} />
      <UtrInput value={utr} onChange={setUtr} error={err?.message} />
    </div>;
    footer = <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}><Button fullWidth size="lg" loading={busy} disabled={utr.length !== 12} onClick={claim}>I’ve paid — submit UTR</Button><Button fullWidth variant="ghost" onClick={cancel}>Cancel payment</Button></div>;
  } else {
    body = <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <div style={{ ...card, padding: 14 }}><div style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Due now</div><div style={{ font: '600 20px/1.2 var(--font-display)', color: due ? 'var(--amber-700)' : undefined }}>{inr(due)}</div></div>
        <div style={{ ...card, padding: 14 }}><div style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Pay to</div><div style={{ font: '600 14px/1.3 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.payee_name}</div></div>
      </div>
      <Input label="Amount" icon="indian-rupee" value={amt} onChange={(v) => setAmt(v.replace(/[^\d.]/g, ''))} inputMode="decimal" autoFocus placeholder={mode === 'advance' ? '2,000' : ''} size="lg" />
      {mode === 'advance' ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{[500, 1000, 2000, 5000].map((v) => <button key={v} type="button" onClick={() => setAmt(String(v + (due ? due / 100 : 0)))} style={{ padding: '8px 12px', borderRadius: 999, border: '1px solid var(--border-default)', background: '#fff', font: '500 13px/1 var(--font-sans)', cursor: 'pointer' }}>+₹{v.toLocaleString('en-IN')}</button>)}</div> : null}
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{mode === 'advance' ? (due ? `Your ${inr(due)} due is cleared first. The rest is saved and used automatically when you renew.` : 'Saved with your gym and used automatically when you renew.') : amtP > due && due ? `${inr(amtP - due)} extra will be saved for your next renewal.` : 'Paid straight to your gym’s UPI. No fees.'}</span>
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
    </div>;
    footer = <Button fullWidth size="lg" iconRight="arrow-right" loading={busy} disabled={!(amtP > 0)} onClick={start}>Pay {amtP > 0 ? inr(amtP) : ''} by UPI</Button>;
  }
  return <Sheet title={heading} onClose={req?.status === 'verified' ? onDone : onClose} footer={footer}>{body}</Sheet>;
}

// ================================================================ Renew / change plan
function RenewSheet({ memberId, onClose, onDone }) {
  const { api } = useAuth();
  const notify = useNotify();
  const q = useApi(() => api.get('/v1/me/plans', { member_id: memberId }), [memberId]);
  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [upiReq, setUpiReq] = useState(null);
  const d = q.data || {};
  const plans = items(d);
  useEffect(() => { if (!sel && plans[0]) setSel(plans[0].id); }, [plans, sel]);
  const p = plans.find((x) => x.id === sel);
  const go = async () => {
    setBusy(true); setErr(null);
    try { const r = await api.post('/v1/me/renew', { member_id: memberId, plan_id: sel }); if (r.mode === 'credit') { notify({ title: 'Membership renewed', message: 'Paid with the money you paid in advance' }); onDone(); } else setUpiReq(r.request); }
    catch (e) { setErr(e.code === 'UPI_NOT_SET_UP' ? { message: 'Your gym hasn’t set up UPI yet. Please renew at the front desk.' } : e); } finally { setBusy(false); }
  };
  if (upiReq) return <UpiSheet memberId={memberId} initial={upiReq} onClose={onClose} onDone={onDone} />;
  const free = p && p.to_pay_paise === 0;
  return <Sheet title="Renew or change plan" description="Pick a plan. Money you paid in advance is used first." onClose={onClose} width={540}
    footer={plans.length ? <Button fullWidth size="lg" loading={busy} disabled={!p || (!d.upi_enabled && !free)} onClick={go}>{!p ? 'Choose a plan' : free ? 'Renew (already paid)' : `Continue · ${inr(p.to_pay_paise)}`}</Button> : null}>
    {q.loading && !q.data ? <Loading /> : q.error ? <Alert tone="danger">{q.error.message}</Alert> : !plans.length ? <EmptyState compact icon="layers" title="No plans available" description="Please ask the front desk." /> : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {d.credit_paise > 0 ? <Alert tone="success">You paid {inr(d.credit_paise)} in advance. It’s taken off the price automatically.</Alert> : null}
      {!d.upi_enabled ? <Alert tone="info">Online payment isn’t set up at this gym yet. You can see prices here and pay at the desk.</Alert> : null}
      {plans.map((x) => { const on = x.id === sel; const pr = x.price || {}; return <button key={x.id} type="button" onClick={() => setSel(x.id)} style={{ textAlign: 'left', cursor: 'pointer', padding: 16, borderRadius: 16, background: on ? '#FBF5E4' : '#FFFFFF', border: '1.5px solid ' + (on ? '#C9A23F' : '#E2E4EA'), boxShadow: on ? '0 0 0 1px #C9A23F' : 'none', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span style={{ width: 20, height: 20, borderRadius: '50%', border: on ? '6px solid #C9A23F' : '1.5px solid var(--grey-300)', flex: 'none', marginTop: 2 }} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ font: '600 16px/1.25 var(--font-sans)' }}>{x.name}</b><b style={{ font: '600 16px/1.25 var(--font-display)' }}>{inr(x.to_pay_paise)}</b></span>
          <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{x.duration_days} days · {fmtDate(x.start_date)} → {fmtDate(x.end_date)}</span>
          {pr.joining_fee_paise || pr.gst_paise || (x.to_pay_paise !== pr.total_paise && pr.total_paise) ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{[pr.total_paise && pr.total_paise !== x.to_pay_paise ? `Price ${inr(pr.total_paise)} − paid in advance` : null, pr.joining_fee_paise ? `incl. joining ${inr(pr.joining_fee_paise)}` : null, pr.gst_paise ? `incl. GST ${inr(pr.gst_paise)}` : null].filter(Boolean).join(' · ')}</span> : null}
          {x.facilities?.length ? <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>{x.facilities.slice(0, 5).map((f) => <span key={f} style={{ padding: '3px 8px', borderRadius: 99, background: 'var(--grey-100)', font: '500 11px/1.2 var(--font-sans)' }}>{f}</span>)}</span> : null}
        </span>
      </button>; })}
      {err ? <Alert tone="danger">{err.message}</Alert> : null}
    </div>}
  </Sheet>;
}

// ================================================================ Shared bits (design: member-app UI kit)
const tile = { border: '1px solid #E2E4EA', borderRadius: 16, padding: 16, background: '#FFFFFF' };
const greet = () => { const h = Number(new Date().toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' })); return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'; };
const todayLabel = () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const CROWD = { quiet: ['var(--green-600)', 1], moderate: ['var(--amber-600)', 2], busy: ['var(--ember-500)', 3], packed: ['var(--red-600)', 4], closed: ['var(--grey-400)', 0], unknown: ['var(--grey-400)', 0] };

/** “How crowded is the gym now?” — live estimate + today’s usual pattern + quietest times. */
function CrowdCard({ memberId, onOpen }) {
  const { api } = useAuth();
  const q = useApi(() => api.get('/v1/me/crowd', { member_id: memberId }), [memberId]);
  useInterval(() => q.reload(true), 60000, !document.hidden);
  const d = q.data && q.data.level ? { ...q.data, now_count: q.data.now_count ?? 0 } : null;
  if (!d && q.data) return null;
  if (!d) return <div style={{ ...tile, minHeight: 120, display: 'grid', placeItems: 'center' }}>{q.error ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>Crowd info unavailable</span> : <Spinner />}</div>;
  const [color, bars] = CROWD[d.level] || CROWD.unknown;
  const slots = (d.today || []).filter((s) => s.typical !== null);
  const max = Math.max(1, ...slots.map((s) => s.typical), d.now_count || 0);
  return <button type="button" onClick={onOpen} style={{ ...tile, display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'left', cursor: onOpen ? 'pointer' : 'default', width: '100%' }}>
    <span style={{ display: 'flex', alignItems: 'center', gap: 8, font: '500 13px/1 var(--font-sans)', color: 'var(--grey-500)' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: d.is_open ? 'var(--green-600)' : 'var(--grey-400)', boxShadow: d.is_open ? '0 0 0 4px var(--green-50)' : 'none' }} />How crowded is it now?</span>
    <span style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ font: '600 26px/1.1 var(--font-display)', letterSpacing: '-0.015em', color }}>{d.label}</span>
        <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{d.level === 'closed' ? d.hint : d.level === 'unknown' ? `${d.now_count} checked in recently` : `~${d.now_count} ${d.now_count === 1 ? 'person' : 'people'} inside${d.trend ? ` · ${d.trend === 'usual' ? 'about usual' : d.trend + ' than usual'}` : ''}`}</span>
      </span>
      <span style={{ display: 'flex', gap: 4, alignItems: 'flex-end' }}>{[1, 2, 3, 4].map((i) => <span key={i} style={{ width: 9, height: 8 + i * 7, borderRadius: 3, background: i <= bars ? color : 'var(--grey-100)' }} />)}</span>
    </span>
    {slots.length ? <span style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 46 }}>{slots.map((s) => <span key={s.time} title={`${s.time} · usually ~${Math.round(s.typical)}`} style={{ flex: 1, height: `${Math.max(6, (s.typical / max) * 100)}%`, borderRadius: 3, background: s.is_now ? color : 'var(--grey-200)' }} />)}</span> : null}
    {slots.length ? <span style={{ display: 'flex', justifyContent: 'space-between', font: 'var(--type-caption)', color: 'var(--grey-400)', marginTop: -8 }}><span>{d.open_from}</span><span>Usual crowd today</span><span>{d.open_until}</span></span> : null}
    {d.best_times?.length && d.is_open ? <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', font: 'var(--type-caption)', color: 'var(--grey-600)' }}><Icon name="clock" size={13} />Quietest later:{d.best_times.map((b) => <span key={b.time} style={{ padding: '3px 8px', borderRadius: 99, background: 'var(--green-50)', color: 'var(--green-700)', font: '500 12px/1.2 var(--font-sans)' }}>{b.label}</span>)}</span> : null}
  </button>;
}

function LevelCard({ p, onOpen }) {
  if (!p || p.level == null) return null;
  const earned = (p.badges || []).filter((b) => b.earned);
  return <button type="button" onClick={onOpen} style={{ ...tile, display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'left', cursor: 'pointer', width: '100%' }}>
    <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ width: 46, height: 46, borderRadius: 14, background: '#C9A23F', color: '#fff', display: 'grid', placeItems: 'center', font: '700 18px/1 var(--font-display)' }}>{p.level}</span>
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}><span style={{ font: '600 17px/1.2 var(--font-sans)' }}>Level {p.level} · {p.name}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{p.next_level_xp ? `${p.next_level_xp - p.xp} XP to ${p.next_name}` : 'Top level reached'}{p.rank ? ` · #${p.rank.rank} this month` : ''}</span></span>
      <Icon name="chevron-right" size={18} color="var(--grey-400)" />
    </span>
    <ProgressBar value={Math.round((p.progress || 0) * 100)} max={100} height={6} />
    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{earned.slice(-6).map((b) => <span key={b.key} title={b.name} style={{ width: 30, height: 30, borderRadius: 10, background: 'var(--ember-50)', color: 'var(--ember-700)', display: 'grid', placeItems: 'center' }}><Icon name={b.icon} size={15} /></span>)}<span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', marginLeft: 4 }}>{p.earned_count}/{p.badge_total} badges</span></span>
  </button>;
}

// ================================================================ Plan card (home) — plan, days left, renew / advance
const DAY = 86400000;
const dayStart = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
function PlanCard({ g, act }) {
  const c = cur(g);
  const has = !!c.plan_name && c.status !== 'no_plan';
  const [tone, label] = st(c.status);
  const today = dayStart(new Date());
  const start = c.start_date ? dayStart(c.start_date) : null;
  const end = c.end_date ? dayStart(c.end_date) : null;
  const left = c.days_left ?? (end ? Math.max(0, Math.round((end - today) / DAY)) : null);
  const total = start && end ? Math.max(1, Math.round((end - start) / DAY) + 1) : null;
  const used = total && left != null ? Math.min(1, Math.max(0, (total - left) / total)) : 0;
  const warn = c.status === 'expired' || (left != null && left <= 7);
  if (!has) return <div style={{ ...tile, display: 'flex', flexDirection: 'column', gap: 14 }}>
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><span style={{ font: 'var(--type-overline)', letterSpacing: 'var(--tracking-overline)', textTransform: 'uppercase', color: 'var(--grey-500)' }}>Your plan</span><Badge size="sm" tone="neutral">No plan</Badge></span>
    <span style={{ font: '600 20px/1.25 var(--font-display)', letterSpacing: '-0.02em' }}>No active membership</span>
    <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Pick a plan and pay by UPI — it starts as soon as the gym confirms.</span>
    <Button size="lg" shape="pill" fullWidth icon="refresh-cw" onClick={() => act('renew')}>Choose a plan</Button>
  </div>;
  return <div style={{ ...tile, display: 'flex', flexDirection: 'column', gap: 16 }}>
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ font: 'var(--type-overline)', letterSpacing: 'var(--tracking-overline)', textTransform: 'uppercase', color: 'var(--grey-500)' }}>Your plan</span>
      <Badge size="sm" dot tone={tone}>{label}</Badge>
    </span>
    <span style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ font: '600 22px/1.2 var(--font-display)', letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>{c.plan_name}</span>
        <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>{gname(g)}</span>
      </span>
      {left != null ? <span style={{ flex: 'none', textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ font: '700 40px/1 var(--font-display)', letterSpacing: '-0.015em', color: warn ? 'var(--red-600)' : 'var(--grey-950)' }}>{left}</span>
        <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{left === 1 ? 'day left' : 'days left'}</span>
      </span> : null}
    </span>
    {total ? <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ height: 8, borderRadius: 99, background: 'var(--grey-100)', overflow: 'hidden' }}><div style={{ width: `${Math.round(used * 100)}%`, height: '100%', borderRadius: 99, background: warn ? 'var(--red-500, #EF4444)' : '#C9A23F', transition: 'width var(--dur-slow) var(--ease-out)' }} /></div>
      <span style={{ display: 'flex', justifyContent: 'space-between', font: 'var(--type-caption)', color: 'var(--grey-500)' }}><span>{fmtDate(c.start_date)}</span><span>{c.status === 'expired' ? 'Ended' : 'Valid till'} {fmtDate(c.end_date)}</span></span>
    </div> : null}
    {warn ? <span style={{ font: 'var(--type-body-s)', color: 'var(--red-600)' }}>{c.status === 'expired' ? 'Your membership has ended. Renew to keep checking in.' : left === 0 ? 'Ends today — renew now so you don’t miss a day.' : `Ends in ${left} day${left === 1 ? '' : 's'}. Renew now — the new plan starts right after.`}</span> : null}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
      <Button shape="pill" icon="refresh-cw" onClick={() => act('renew')}>Renew</Button>
      <Button shape="pill" variant="secondary" icon="wallet" onClick={() => act('advance')}>Pay in advance</Button>
    </div>
  </div>;
}

// ================================================================ Home
function StylishBmiCard({ health, onEdit }) {
  const b = health?.body || {};
  const bmi = b.bmi;
  const cat = b.category || 'healthy';
  const meta = {
    underweight: { label: 'Underweight', color: '#94A3B8', bg: '#F4F5F7' },
    healthy: { label: 'Healthy', color: '#C9A23F', bg: '#FBF5E4' },
    overweight: { label: 'Overweight', color: '#D97706', bg: '#FFFBEB' },
    obese: { label: 'High BMI', color: '#FF1E6E', bg: '#FFF1F5' },
  }[cat] || { label: 'Healthy', color: '#C9A23F', bg: '#FBF5E4' };
  const pct = bmi ? Math.max(4, Math.min(96, ((bmi - 14) / (34 - 14)) * 100)) : 50;

  return <section className="m-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ font: '700 11.5px/1 var(--font-sans)', letterSpacing: '0.09em', textTransform: 'uppercase', color: '#555862' }}>BMI</span>
        <strong style={{ font: '800 22px/1 var(--font-display)', letterSpacing: '-0.03em', color: '#131313' }}>{bmi ? bmi.toFixed(1) : '—'}</strong>
        {bmi ? <span style={{ padding: '3px 9px', borderRadius: 99, background: meta.bg, color: meta.color, font: '700 11px/1.2 var(--font-sans)' }}>{meta.label}</span> : null}
      </div>
      <button type="button" className="m-tap" onClick={onEdit} style={{ height: 28, padding: '0 11px', borderRadius: 99, border: '1px solid #E2E4EA', background: '#FFFFFF', color: '#131313', font: '700 11.5px/1 var(--font-sans)', cursor: 'pointer' }}>
        {bmi ? 'Edit' : 'Add'}
      </button>
    </div>

    {bmi ? <>
      <div style={{ position: 'relative', height: 8, borderRadius: 99, background: 'linear-gradient(90deg, #94A3B8 0%, #C9A23F 36%, #F59E0B 68%, #FF1E6E 100%)' }}>
        <span style={{
          position: 'absolute', top: '50%', left: `${pct}%`, transform: 'translate(-50%, -50%)',
          width: 14, height: 14, borderRadius: '50%', background: '#131313',
          border: '2.5px solid #FFFFFF', boxShadow: '0 2px 6px rgba(0,0,0,.28)',
          transition: 'left .35s cubic-bezier(.2,.8,.2,1)',
        }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', font: '500 12px/1 var(--font-sans)', color: '#555862' }}>
        <span>{b.height_cm} cm · {b.weight_kg} kg</span>
        <span>{b.kg_to_healthy ? `${b.kg_to_healthy} kg to ideal` : 'In healthy range'}</span>
      </div>
    </> : (
      <div style={{ font: '500 12.5px/1.35 var(--font-sans)', color: '#555862' }}>
        Add your height & weight to see your live BMI scale.
      </div>
    )}
  </section>;
}

function Home({ g, me, act, go, pingmeBadge = 0 }) {
  const { api } = useAuth();
  const id = mid(g);
  const c = cur(g);
  const prog = useApi(() => api.get('/v1/me/progress', { member_id: id }), [id]);
  const pays = useApi(() => api.get('/v1/me/payments', { member_id: id }), [id]);
  const wq = useApi(() => api.get('/v1/me/workout'), []);
  const hq = useApi(() => api.get('/v1/me/health'), []);
  const [editBody, setEditBody] = useState(false);

  const p = prog.data;
  const due = pays.data?.due_paise ?? g.due_paise ?? 0;
  const fullName = me?.user?.name || me?.name || 'Member';
  const first = fullName.split(' ')[0];
  const lastAt = g.stats?.last_checkin_at;
  const inToday = lastAt && new Date(lastAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) === new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
  const live = ['active', 'expiring'].includes(c.status);
  const wk = p?.week || { visits: 0, goal: me?.weekly_goal || 6, days: [0, 0, 0, 0, 0, 0, 0] };
  const daysLeft = c.days_left ?? c.days_remaining;
  const goalCount = Math.max(1, wk.goal || 6);
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const todayIdx = (new Date().getDay() + 6) % 7;
  const locText = [g.gym?.area, g.gym?.city].filter(Boolean).join(', ');
  const wPlan = wq.data?.plan && !wq.data?.plan?.blocked ? wq.data.plan : null;
  const todaySession = wPlan ? wPlan.days?.find((d) => d.is_today) : null;
  const dateText = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 14 }}>
    {/* Compact Greeting */}
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingTop: 2 }}>
      <h1 style={{ margin: 0, font: '800 24px/1.1 var(--font-display)', letterSpacing: '-0.035em', color: '#131313' }}>
        {greet()}, {first}.
      </h1>
      <span style={{ font: '600 12px/1 var(--font-sans)', color: '#555862', flexShrink: 0 }}>{dateText}</span>
    </div>

    {/* Compact, Realistic, Animated Digital Ticket Membership Pass */}
    <section className="m-ticket-sheen" style={{ borderRadius: 20, overflow: 'hidden', background: '#141519', color: '#FFFFFF', boxShadow: '0 10px 26px rgba(17,18,20,.16)' }}>
      <div style={{ display: 'flex', alignItems: 'stretch', justifyContent: 'space-between', gap: 10, padding: '14px 16px 12px' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: live ? '#E3C567' : '#FF1E6E' }} />
            <span style={{ font: '700 10.5px/1 var(--font-sans)', letterSpacing: '0.10em', textTransform: 'uppercase', color: '#A1A5B0' }}>
              {locText || 'Gym pass'}
            </span>
          </div>
          <h2 style={{ margin: 0, font: '800 20px/1.15 var(--font-display)', letterSpacing: '-0.03em', color: '#FFFFFF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {gname(g)}
          </h2>
          <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: '4px 14px', font: '500 11.5px/1.2 var(--font-sans)', color: '#B5B9C4' }}>
            <span><b style={{ color: '#FFFFFF' }}>{c.plan_name || 'No plan'}</b></span>
            <span>Valid {c.end_date ? fmtDate(c.end_date) : '—'}</span>
          </div>
        </div>
        {/* Realistic vertical ticket barcode */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, paddingLeft: 10, borderLeft: '1px solid rgba(255,255,255,.08)', flexShrink: 0 }}>
          <svg width="26" height="44" viewBox="0 0 26 44" aria-hidden="true" style={{ opacity: 0.85 }}>
            {[0, 4, 6, 10, 13, 15, 19, 22, 26, 28, 32, 35, 39, 41].map((y, idx) => (
              <rect key={y} x="0" y={y} width="26" height={idx % 3 === 0 ? 2.6 : 1.4} rx="0.6" fill="#FFFFFF" />
            ))}
          </svg>
          <span style={{ font: '600 9px/1 var(--font-mono)', color: '#8E929E' }}>{(g.member_code || 'PASS').slice(-6)}</span>
        </div>
      </div>

      {/* Perforated tear-line + Compact bottom stub with vibrant mint CTA */}
      <div style={{
        position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
        background: '#1C1D22', padding: '10px 14px 11px 16px',
        borderTop: '1px dashed rgba(255,255,255,.22)',
      }}>
        <span aria-hidden="true" style={{ position: 'absolute', top: -8, left: -8, width: 16, height: 16, borderRadius: '50%', background: '#F7F8FA' }} />
        <span aria-hidden="true" style={{ position: 'absolute', top: -8, right: -8, width: 16, height: 16, borderRadius: '50%', background: '#F7F8FA' }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ font: '800 13px/1.15 var(--font-display)', letterSpacing: '0.02em', color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>{inToday ? 'CHECKED IN' : live ? 'DIGITAL PASS' : 'PLAN ENDED'}</span>
            {live && daysLeft != null ? <span style={{ font: '700 11px/1 var(--font-sans)', color: '#EBD07A' }}>· {daysLeft}d left</span> : null}
          </div>
          <div style={{ marginTop: 2, font: '500 11.5px/1.1 var(--font-sans)', color: '#9EA2AE' }}>
            {first} · {inToday ? 'Have a great workout' : 'Tap to scan at entrance'}
          </div>
        </div>
        {live ? (
          <button type="button" className="m-tap" onClick={() => act('checkin')} style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 14px',
            borderRadius: 12, border: 0, background: 'linear-gradient(135deg, #EBD07A 0%, #D4AF37 100%)', color: '#131313',
            font: '800 12.5px/1 var(--font-sans)', cursor: 'pointer', flexShrink: 0,
          }}>
            <Icon name="scan-line" size={14} color="#131313" /> Scan QR
          </button>
        ) : (
          <button type="button" className="m-tap" onClick={() => act('renew')} style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 14px',
            borderRadius: 12, border: 0, background: '#FF1E6E', color: '#FFFFFF',
            font: '800 12.5px/1 var(--font-sans)', cursor: 'pointer', flexShrink: 0,
          }}>
            Renew
          </button>
        )}
      </div>
    </section>

    {due > 0 ? <Alert tone="warning" title={`${inr(due)} due`} action={<Button size="sm" onClick={() => act('dues')}>Pay</Button>}>Pay via UPI in a few taps.</Alert> : null}

    {/* 2-per-row Square Bento Grid: Row 1 = Activity + BMI · Row 2 = Imagitic Workout + PingMe */}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
      {/* Row 1, Left: Activity */}
      <button type="button" className="m-card m-tap" onClick={() => go('activity')} style={{ padding: 14, textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 164 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
          <span style={{ font: '700 10.5px/1 var(--font-sans)', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#555862' }}>Activity</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '3px 7px', borderRadius: 99, background: '#FBF5E4', font: '700 11px/1 var(--font-sans)', color: '#8A661A' }}>
            <Icon name="flame" size={11} color="#C9A23F" /> {p?.streak ?? 0}d
          </span>
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
            <strong style={{ font: '800 28px/1 var(--font-display)', letterSpacing: '-0.04em', color: '#131313' }}>{wk.visits}</strong>
            <span style={{ font: '700 15px/1 var(--font-display)', color: '#8E929E' }}>/{goalCount}</span>
            <span style={{ font: '500 11px/1 var(--font-sans)', color: '#555862' }}>wk</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 3, marginTop: 10 }}>
            {weekdays.map((day, i) => {
              const done = Boolean(wk.days?.[i]);
              const isToday = i === todayIdx;
              return <span key={day} style={{
                height: 22, borderRadius: 6, display: 'grid', placeItems: 'center',
                font: '700 9.5px/1 var(--font-sans)',
                background: done ? '#C9A23F' : isToday ? '#131313' : '#F2F3F6',
                color: done || isToday ? '#FFFFFF' : '#8E929E',
              }}>{day[0]}</span>;
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid #ECEEF2', font: '600 11px/1 var(--font-sans)', color: '#555862' }}>
          <span><b style={{ color: '#131313' }}>{p?.month_visits ?? 0}</b> mo · <b style={{ color: '#131313' }}>{p?.visits ?? 0}</b> all</span>
          <Icon name="arrow-up-right" size={13} color="#555862" />
        </div>
      </button>

      {/* Row 1, Right: BMI */}
      {(() => {
        const b = hq.data?.body || {};
        const bmi = b.bmi;
        const cat = b.category || 'healthy';
        const meta = {
          underweight: { label: 'Low', color: '#64748B', bg: '#F1F5F9' },
          healthy: { label: 'Healthy', color: '#8A661A', bg: '#FBF5E4' },
          overweight: { label: 'High', color: '#B45309', bg: '#FFFBEB' },
          obese: { label: 'Obese', color: '#BE123C', bg: '#FFF1F2' },
        }[cat] || { label: 'Healthy', color: '#8A661A', bg: '#FBF5E4' };
        const pct = bmi ? Math.max(6, Math.min(94, ((bmi - 14) / (34 - 14)) * 100)) : 50;
        return <button type="button" className="m-card m-tap" onClick={() => setEditBody(true)} style={{ padding: 14, textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 164 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
            <span style={{ font: '700 10.5px/1 var(--font-sans)', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#555862' }}>BMI</span>
            {bmi ? <span style={{ padding: '3px 8px', borderRadius: 99, background: meta.bg, color: meta.color, font: '700 10.5px/1.1 var(--font-sans)' }}>{meta.label}</span> : <span style={{ font: '700 11px/1 var(--font-sans)', color: '#8A661A' }}>+ Add</span>}
          </div>

          <div>
            <div style={{ font: '800 28px/1 var(--font-display)', letterSpacing: '-0.04em', color: '#131313' }}>{bmi ? bmi.toFixed(1) : '—'}</div>
            <div style={{ position: 'relative', height: 7, borderRadius: 99, marginTop: 10, background: 'linear-gradient(90deg, #CBD5E1 0%, #E3C567 42%, #F59E0B 72%, #E11D48 100%)' }}>
              {bmi ? <span style={{ position: 'absolute', top: '50%', left: `${pct}%`, transform: 'translate(-50%, -50%)', width: 12, height: 12, borderRadius: '50%', background: '#131313', border: '2px solid #FFFFFF', boxShadow: '0 1px 4px rgba(0,0,0,.3)' }} /> : null}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid #ECEEF2', font: '500 11px/1 var(--font-sans)', color: '#555862' }}>
            <span>{bmi ? `${b.height_cm}cm · ${b.weight_kg}kg` : 'Tap to set'}</span>
            <span style={{ fontWeight: 700, color: '#131313' }}>{bmi ? 'Edit' : 'Set'}</span>
          </div>
        </button>;
      })()}

      {/* Row 2, Left: Stylish Full-Bleed Imagitic Workout Tile */}
      <button type="button" className="m-tap" onClick={() => go('workout')} style={{
        position: 'relative', overflow: 'hidden', borderRadius: 16, border: '1px solid #1C1D22',
        padding: 14, textAlign: 'left', cursor: 'pointer', minHeight: 168,
        background: '#111214', color: '#FFFFFF',
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        boxShadow: '0 8px 22px rgba(17, 18, 20, 0.14)',
      }}>
        <img
          src="/gym-hero.webp"
          alt=""
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', filter: 'grayscale(1) contrast(1.08)', opacity: 0.72, pointerEvents: 'none' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(14,15,18,0.28) 0%, rgba(14,15,18,0.62) 52%, rgba(14,15,18,0.95) 100%)', pointerEvents: 'none' }} />

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span style={{ padding: '4px 8px', borderRadius: 99, background: 'rgba(17,18,20,0.65)', backdropFilter: 'blur(8px)', border: '1px solid rgba(235,208,122,0.35)', font: '700 9.5px/1 var(--font-sans)', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#EBD07A' }}>
            {todaySession?.rest ? 'Recovery' : 'Today'}
          </span>
          <span style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg, #EBD07A 0%, #D4AF37 100%)', display: 'grid', placeItems: 'center', flexShrink: 0, boxShadow: '0 3px 10px rgba(212,175,55,0.35)' }}>
            <Icon name="arrow-right" size={14} color="#131313" />
          </span>
        </div>

        <div style={{ position: 'relative' }}>
          <div style={{ font: '800 18px/1.12 var(--font-display)', letterSpacing: '-0.025em', color: '#FFFFFF', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {todaySession ? (todaySession.rest ? 'Rest & mobility' : todaySession.title) : 'Workout plan'}
          </div>
          <div style={{ marginTop: 5, font: '600 11px/1.2 var(--font-sans)', color: 'rgba(255,255,255,0.75)' }}>
            {todaySession && !todaySession.rest ? `${todaySession.minutes || 35} min · ${todaySession.exercises?.length || 4} exercises` : 'Open weekly plan'}
          </div>
        </div>
      </button>

      {/* Row 2, Right: PingMe Gym Chat */}
      <button type="button" className="m-card m-tap" onClick={() => go('pingme')} style={{ padding: 14, textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 168, position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span style={{ width: 38, height: 38, borderRadius: 10, background: '#131313', display: 'grid', placeItems: 'center', padding: 7 }}>
            <img src="/pingme/icon.svg" alt="PingMe" style={{ width: '100%', height: '100%', filter: 'invert(1)' }} />
          </span>
          {pingmeBadge > 0 ? (
            <span style={{ minWidth: 22, height: 22, padding: '0 6px', borderRadius: 99, background: '#D4AF37', color: '#131313', font: '800 11px/22px var(--font-sans)', textAlign: 'center' }}>{pingmeBadge}</span>
          ) : (
            <Icon name="arrow-up-right" size={16} color="#555862" />
          )}
        </div>

        <div>
          <div style={{ font: '800 17px/1.15 var(--font-display)', letterSpacing: '-0.02em', color: '#131313' }}>PingMe</div>
          <div style={{ marginTop: 3, font: '500 12px/1.25 var(--font-sans)', color: '#555862' }}>Gym 1-to-1 chat</div>
        </div>

        <div style={{ paddingTop: 8, borderTop: '1px solid #ECEEF2', font: '600 11px/1 var(--font-sans)', color: '#8A661A' }}>
          No phone numbers
        </div>
      </button>
    </div>

    {editBody ? <BodySheet health={hq.data} onClose={() => setEditBody(false)} onSaved={() => { setEditBody(false); hq.reload(true); }} /> : null}

    {/* Animated 3D Black & Gold Dumbbell floating over faded DUMBBEL watermark */}
    <footer style={{ padding: '24px 0 8px', textAlign: 'center', userSelect: 'none', overflow: 'hidden' }}>
      <div style={{ font: '600 11.5px/1.2 var(--font-sans)', letterSpacing: '0.05em', color: '#8E929E', marginBottom: 4 }}>
        Made with <span className="m-hyd-heart">♥</span> in Hyderabad
      </div>
      <div className="m-footer-stage">
        <div className="m-ghost-wordmark" aria-hidden="true">
          DUMBBE<span>L</span>
        </div>
        <img src="/dumbbell-3d.jpg" alt="" className="m-db-3d" aria-hidden="true" />
        <span className="m-db-shadow" aria-hidden="true" />
      </div>
    </footer>
  </div>;
}

// ================================================================ Activity
function Activity({ g }) {
  const { api, me, reloadMe } = useAuth();
  const notify = useNotify();
  const id = mid(g);
  const [r, setR] = useState('Month');
  const [month, setMonth] = useState(monthISO());
  const [lbp, setLbp] = useState('month');
  const prog = useApi(() => api.get('/v1/me/progress', { member_id: id }), [id]);
  const cal = useApi(() => api.get('/v1/me/checkins', { member_id: id, month }), [id, month]);
  const lb = useApi(() => api.get('/v1/me/leaderboard', { member_id: id, period: lbp }), [id, lbp]);
  const p = prog.data && prog.data.week ? prog.data : null;
  const [Y, M] = month.split('-').map(Number);
  const shift = (k) => { const d = new Date(Date.UTC(Y, M - 1 + k, 1)); setMonth(d.toISOString().slice(0, 7)); };
  const goalMonth = Math.round((p?.week?.goal || 4) * 4.3);
  const dayOfMonth = Number(todayISO().slice(8, 10));
  const weeks = p?.weeks || [];
  const avg = weeks.length ? (weeks.slice(0, -1).reduce((a, w) => a + w.visits, 0) / Math.max(1, weeks.length - 1)).toFixed(1) : '0';
  const stats = !p ? [] : r === 'Week' ? [['Visits', String(p.week.visits)], ['Goal', String(p.week.goal)], ['Streak', `${p.streak}d`]] : r === 'Month' ? [['Visits', String(p.month_visits)], ['Goal', String(goalMonth)], ['Consistency', `${Math.min(100, Math.round((p.month_visits / Math.max(1, Math.round((p.week.goal * dayOfMonth) / 7))) * 100))}%`]] : [['Visits', String(p.visits)], ['Best streak', `${p.best_streak}d`], ['Since', p.first_visit ? new Date(p.first_visit).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }).replace(' ', ' ’') : '—']];
  const hideMe = async (v) => { try { await api.patch('/v1/me', { show_on_leaderboard: v }); await reloadMe?.(); lb.reload(true); notify({ title: v ? 'You’re on the leaderboard' : 'Hidden from the leaderboard' }); } catch (e) { notify({ tone: 'danger', title: 'Couldn’t update', message: e.message }); } };
  const shown = me?.user?.show_on_leaderboard ?? true;
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    <NavBar large transparent title="Activity" subtitle={gname(g)} style={{ padding: 0 }} />
    <SegmentedControl fullWidth value={r} onChange={setR} options={['Week', 'Month', 'All time']} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>{stats.map(([k, v]) => <div key={k} style={{ background: '#fff', borderRadius: 16, padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{k}</span><span style={{ font: '600 22px/1 var(--font-display)', letterSpacing: '-0.015em' }}>{v}</span></div>)}</div>
    <div style={tile}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}><span style={{ font: 'var(--type-h4)' }}>{new Date(Date.UTC(Y, M - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: month === monthISO() ? undefined : 'numeric', timeZone: 'UTC' })}</span><span style={{ display: 'flex', gap: 2 }}><IconButton icon="chevron-left" size="sm" label="Previous month" onClick={() => shift(-1)} /><IconButton icon="chevron-right" size="sm" label="Next month" onClick={() => shift(1)} disabled={month >= monthISO()} /></span></div>
      {cal.loading && !cal.data ? <Spinner /> : <AttendanceCalendar year={Y} month={M - 1} visits={cal.data?.days || []} today={month === monthISO() ? dayOfMonth : undefined} accent />}</div>
    {p ? <div style={{ ...tile, display: 'flex', alignItems: 'center', gap: 18 }}><ProgressRing value={Math.min(1, p.month_visits / Math.max(1, goalMonth))} size={96} stroke={9} label={String(p.month_visits)} sublabel={`of ${goalMonth}`} accent /><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ font: 'var(--type-h4)' }}>Monthly goal</span><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)', textWrap: 'pretty' }}>{p.month_visits >= goalMonth ? 'Goal smashed this month. Every extra visit is XP.' : `${p.month_visits} visit${p.month_visits === 1 ? '' : 's'} in ${dayOfMonth} days. ${goalMonth - p.month_visits} more to hit it.`}</span></div></div> : null}
    {weeks.length ? <div style={tile}><div style={{ font: 'var(--type-h4)', marginBottom: 12 }}>Visits per week</div><BarChart height={120} accent data={weeks.map((w) => ({ label: w.label.split(' ')[0], value: w.visits }))} /><p style={{ margin: '12px 0 0', font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>You averaged {avg} visits a week over the last {weeks.length - 1} weeks.</p></div> : null}
    {p ? <div style={tile}><div style={{ font: 'var(--type-h4)', marginBottom: 14 }}>Milestones</div><div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{p.milestones.map((m) => <div key={m.days} style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 40, height: 40, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', background: m.done ? 'var(--ember-500)' : 'var(--grey-100)', color: m.done ? '#fff' : 'var(--grey-400)', font: '600 14px/1 var(--font-sans)' }}>{m.done ? <Icon name="flame" size={18} /> : m.days}</span><span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 15px/1.2 var(--font-sans)', color: m.done ? 'var(--grey-900)' : 'var(--grey-600)' }}>{m.label}</span>{m.hint ? <span style={{ font: 'var(--type-caption)', color: 'var(--ember-700)' }}>{m.hint}</span> : m.done ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Earned</span> : null}</span></div>)}</div></div> : null}
    {p ? <div style={tile}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}><span style={{ font: 'var(--type-h4)' }}>Badges</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{p.earned_count} of {p.badge_total}</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12 }}>{p.badges.map((b) => <div key={b.key} title={b.description} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
        <span style={{ width: 52, height: 52, borderRadius: 16, display: 'grid', placeItems: 'center', background: b.earned ? 'var(--ember-500)' : 'var(--grey-100)', color: b.earned ? '#fff' : 'var(--grey-400)', position: 'relative' }}><Icon name={b.icon} size={22} />{!b.earned && b.progress > 0 ? <span style={{ position: 'absolute', left: 6, right: 6, bottom: 5, height: 3, borderRadius: 2, background: 'var(--grey-200)' }}><span style={{ display: 'block', height: '100%', width: `${b.progress * 100}%`, background: 'var(--ember-500)', borderRadius: 2 }} /></span> : null}</span>
        <span style={{ font: '500 11px/1.25 var(--font-sans)', color: b.earned ? 'var(--grey-900)' : 'var(--grey-500)' }}>{b.name}</span></div>)}</div>
      <p style={{ margin: '14px 0 0', font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{p.xp_rules}</p></div> : null}
    <div style={tile}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}><span style={{ font: 'var(--type-h4)' }}>Leaderboard</span><SegmentedControl size="sm" value={lbp} onChange={setLbp} options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} /></div>
      {lb.loading && !lb.data ? <Spinner /> : !items(lb.data).length ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>No check-ins yet this {lbp}. Be the first!</span> : <div style={{ display: 'flex', flexDirection: 'column' }}>
        {items(lb.data).slice(0, 10).map((x, i) => <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 8px', borderRadius: 12, background: x.is_me ? 'var(--ember-50)' : 'transparent' }}>
          <span style={{ width: 26, textAlign: 'center', font: '600 14px/1 var(--font-display)', color: x.rank <= 3 ? 'var(--ember-700)' : 'var(--grey-500)' }}>{x.rank <= 3 ? <Icon name="medal" size={16} /> : x.rank}</span>
          <span style={{ flex: 1, font: `${x.is_me ? 600 : 500} 15px/1.2 var(--font-sans)` }}>{x.is_me ? 'You' : x.name}</span>
          <span style={{ font: '600 15px/1 var(--font-display)' }}>{x.visits}<span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}> days</span></span></div>)}
        {lb.data?.me && !items(lb.data).slice(0, 10).some((x) => x.is_me) ? <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 8px', borderTop: '1px solid var(--border-subtle)', marginTop: 6 }}><span style={{ width: 26, textAlign: 'center', font: '600 14px/1 var(--font-display)' }}>{lb.data.me.rank}</span><span style={{ flex: 1, font: '600 15px/1.2 var(--font-sans)' }}>You</span><span style={{ font: '600 15px/1 var(--font-display)' }}>{lb.data.me.visits}</span></div> : null}
      </div>}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Ranked by gym days. Others see “{(me?.user?.name || 'Your N.').split(' ')[0]} {((me?.user?.name || '').split(' ')[1] || '')[0] || ''}.”</span><Switch checked={shown} onChange={hideMe} /></div>
    </div>
    <p style={{ margin: '0 8px', font: 'var(--type-caption)', color: 'var(--grey-500)', textAlign: 'center' }}>Streaks count gym days in a row, with up to 2 rest days that don’t break them.</p>
  </div>;
}

// ================================================================ Check-in (dark, full screen — design: QRScreen)
function CheckinScreen({ g, onClose, onDone, onHome, onWorkout, onPingMe }) {
  const { api } = useAuth();
  const [mode, setMode] = useState('scan');
  const [st, setSt] = useState({ phase: 'scan' });
  const [camErr, setCamErr] = useState(null);
  const scanner = useRef(null);
  const busy = useRef(false);
  // Keep the latest callbacks in refs so parent re-renders never restart the camera.
  const doneRef = useRef(onDone); doneRef.current = onDone;
  const handle = useCallback(async (text) => {
    if (busy.current) return;
    busy.current = true;
    const s = scanner.current; scanner.current = null;
    await stopScanner(s);
    setSt({ phase: 'working' });
    const res = await checkInWithCode(api, text);
    setSt({ phase: 'done', code: text, ...res });
    if (res.r && ['success', 'duplicate', 'staff_shift'].includes(res.r.result)) doneRef.current?.();
  }, [api]);
  const asMember = async () => { setSt({ phase: 'working' }); const res = await checkInWithCode(api, st.code, { asMember: true }); setSt({ phase: 'done', code: st.code, ...res }); };
  const resubmit = async () => { setSt({ phase: 'working' }); const res = await checkInWithCode(api, st.code); setSt({ phase: 'done', code: st.code, ...res }); if (res.r && ['success', 'duplicate', 'staff_shift'].includes(res.r.result)) doneRef.current?.(); };
  const endShift = async () => { setSt({ phase: 'working' }); const res = await checkInWithCode(api, st.code, { end: true }); setSt({ phase: 'done', code: st.code, ...res }); };
  const handleRef = useRef(handle); handleRef.current = handle;
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (mode !== 'scan' || st.phase !== 'scan') return undefined;
    let stopped = false; busy.current = false; setCamErr(null);
    (async () => {
      try { const s = await startScanner('dbf-member-reader', (t) => handleRef.current(t)); if (stopped) { stopScanner(s); return; } scanner.current = s; }
      catch (e) { if (!stopped) setCamErr(camMessage(e)); }
    })();
    return () => { stopped = true; const s = scanner.current; scanner.current = null; stopScanner(s); };
  }, [mode, st.phase, retry]);
  const r = st.r;
  const ok = r && ['success', 'duplicate'].includes(r.result);
  // After a good check-in, take them to Home by itself (a few seconds to enjoy the streak and see the banner).
  const [left, setLeft] = useState(null);
  const homeRef = useRef(onHome || onClose); homeRef.current = onHome || onClose;
  useEffect(() => {
    if (!(st.phase === 'done' && ok)) { setLeft(null); return undefined; }
    let n = r.new_badges?.length ? 9 : 7; setLeft(n);
    const t = setInterval(() => { n -= 1; setLeft(n); if (n <= 0) { clearInterval(t); homeRef.current?.(); } }, 1000);
    return () => clearInterval(t);
  }, [st.phase, ok]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: '#000', color: '#fff', display: 'flex', flexDirection: 'column' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 12px 4px', maxWidth: 520, width: '100%', margin: '0 auto' }}><IconButton icon="chevron-down" label="Close" variant="inverse" round onClick={onClose} /><span style={{ font: '600 16px/1 var(--font-sans)' }}>Check in</span><span style={{ width: 40 }} /></div>
    <div style={{ flex: 1, overflowY: 'auto', padding: '8px 16px 40px', display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 520, width: '100%', margin: '0 auto' }}>
      {st.phase === 'scan' && g ? <SegmentedControl fullWidth size="sm" value={mode} onChange={setMode} options={[{ value: 'scan', label: 'Scan gym QR' }, { value: 'pass', label: 'My pass' }]} style={{ background: 'rgba(255,255,255,.1)' }} /> : null}
      {st.phase === 'done' && r && r.result?.startsWith('staff') ? <div style={{ background: '#fff', color: 'var(--grey-900)', borderRadius: 28, padding: 22 }}><StaffShiftOutcome r={r} loc={st.loc} onAgain={() => setSt({ phase: 'scan' })} onRetry={resubmit} onClose={onClose} onAsMember={asMember} onEnd={endShift} /></div>
      : st.phase === 'done' && ok ? <div style={{ background: '#fff', color: 'var(--grey-900)', borderRadius: 28, padding: '32px 22px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center', animation: 'dbf-rise var(--dur-slow) var(--ease-spring)' }}>
        <span style={{ width: 76, height: 76, borderRadius: '50%', background: 'var(--green-600)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 10px var(--green-50)' }}><Icon name="check" size={36} /></span>
        <span style={{ font: '600 24px/1.2 var(--font-display)', letterSpacing: '-0.02em' }}>{r.result === 'success' ? 'Checked in' : 'Already checked in'}</span>
        <span style={{ font: 'var(--type-body)', color: 'var(--grey-600)' }}>{r.gym?.name || (g ? gname(g) : '')} · {fmtTime(r.result === 'duplicate' ? r.previous_at : r.at)}</span>
        {r.streak ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 99, background: 'var(--ember-50)', color: 'var(--ember-700)', font: '600 14px/1 var(--font-sans)' }}><Icon name="flame" size={16} />{r.streak}-day streak</span> : null}
        {r.level ? <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}><span style={{ display: 'flex', justifyContent: 'space-between', font: 'var(--type-caption)', color: 'var(--grey-500)' }}><span>Level {r.level.level} · {r.level.name}</span><span>{r.level.xp} XP{r.level.next_level_xp ? ` / ${r.level.next_level_xp}` : ''}</span></span><ProgressBar value={Math.round((r.level.progress || 0) * 100)} max={100} height={6} /></div> : null}
        {r.new_badges?.length ? <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, padding: 14, borderRadius: 18, background: 'var(--ember-50)' }}><span style={{ font: '600 14px/1.2 var(--font-sans)', color: 'var(--ember-700)' }}>New badge{r.new_badges.length > 1 ? 's' : ''} unlocked!</span>{r.new_badges.map((b) => <span key={b.key} style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}><span style={{ width: 36, height: 36, borderRadius: 12, background: 'var(--ember-500)', color: '#fff', display: 'grid', placeItems: 'center' }}><Icon name={b.icon} size={17} /></span><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ font: '600 14px/1.2 var(--font-sans)' }}>{b.name}</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-600)' }}>{b.description}</span></span></span>)}</div> : null}
        {r.due_paise > 0 ? <Alert tone="warning">You have {inr(r.due_paise)} due — pay from Profile → Payments.</Alert> : null}
        <div style={{ width: '100%', marginTop: 4 }}><PingMeCheckinPromo info={r.pingme} onOpen={() => (onPingMe || onClose)()} /></div>
        <div style={{ width: '100%', marginTop: 4 }}><WorkoutPromo compact onOpen={() => (onWorkout || onClose)()} /></div>
        <Button size="lg" shape="pill" fullWidth onClick={() => (onHome || onClose)()} style={{ marginTop: 6 }}>Go to Home</Button>
        {left > 0 ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Taking you to Home in {left}s</span> : null}
      </div>
        : st.phase === 'done' ? <div style={{ background: '#fff', color: 'var(--grey-900)', borderRadius: 28, padding: 22, display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center' }}>
          <span style={{ width: 64, height: 64, margin: '0 auto', borderRadius: '50%', background: 'var(--red-50)', color: 'var(--red-600)', display: 'grid', placeItems: 'center' }}><Icon name="x" size={30} /></span>
          <b style={{ font: '600 20px/1.2 var(--font-display)' }}>{st.error ? 'Couldn’t check in' : r.message}</b>
          {!st.error && ['location_required', 'too_far'].includes(r.result) ? <LocationFix error={st.loc?.error} code={r.result} onRetry={resubmit} />
            : !st.error && r.disputed ? <DisputeFix memberId={r.disputed_member_id} onRetry={resubmit} />
              : <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{st.error ? (st.error.code === 'INVALID_QR' ? 'That isn’t a DUMBBEL gym QR. Scan the one at your gym’s entrance.' : st.error.message) : r.archived ? 'Please talk to the front desk.' : CHECKIN_HELP[r.result] || ''}</span>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}><Button variant="secondary" onClick={onClose}>Close</Button><Button variant={!st.error && (['location_required', 'too_far'].includes(r.result) || r.disputed) ? 'secondary' : 'primary'} onClick={() => setSt({ phase: 'scan' })}>Scan again</Button></div>
        </div>
          : st.phase === 'working' ? <div style={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 300 }}><div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}><Spinner color="#fff" /><span style={{ color: 'rgba(255,255,255,.7)' }}>Checking you in…</span></div></div>
            : mode === 'scan' || !g ? <ScanViewfinder id="dbf-member-reader" camErr={camErr} onRetry={() => setRetry((n) => n + 1)} onAlt={g ? () => setMode('pass') : undefined} altLabel="Can’t scan? Show my pass at the desk" />
              : <><MyQr memberId={mid(g)} g={g} /><span style={{ textAlign: 'center', font: 'var(--type-body-s)', color: 'rgba(255,255,255,.55)' }}>Only if the front desk asks. A screenshot won’t work — the code changes every 30 seconds.</span></>}
    </div>
  </div>;
}
const CHECKIN_HELP = {
  location_required: 'Turn on location for this site (tap the lock icon by the address → Location → Allow) and try again.',
  too_far: 'You need to be inside the gym. If you are, wait a few seconds for GPS and try again.',
  invalid_token: 'That QR is old. Scan the one currently shown at the entrance.',
  not_member: 'This number isn’t a member of that gym. Ask the front desk.',
  gym_inactive: 'QR check-in starts once the gym is approved — check in at the desk.',
  expired: 'Renew from the Home screen and you’re good to go.',
  frozen: 'Your membership is frozen. Talk to the front desk to unfreeze.',
  suspended: 'Your membership is on hold. Please talk to the front desk.',
};

// ================================================================ Nutrition (design: Nutrition + NutritionChat + FitnessSetup)
const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' };
const GOALS = [['lose_fat', 'Lose fat'], ['build_strength', 'Build strength'], ['gain_muscle', 'Gain muscle'], ['stay_fit', 'Stay fit'], ['improve_stamina', 'Improve stamina']];
const ALLERGIES = ['Peanuts', 'Lactose', 'Gluten', 'Soy', 'Shellfish', 'None'];
const LIKES = ['Eggs', 'Paneer', 'Dal', 'Rice', 'Curd', 'Ragi', 'Idli', 'Dosa', 'Sweet potato', 'Fruits', 'Milk', 'Chicken', 'Fish', 'Sprouts'];
const r0 = (v) => Math.round(Number(v) || 0);
// Badge icons come from the API (/v1/me/progress); listed here so scripts/sync-icons.mjs ships them.
export const BADGE_ICONS = ['footprints', 'dumbbell', 'medal', 'trophy', 'crown', 'flame', 'sunrise', 'moon', 'calendar-heart', 'target', 'rocket', 'rotate-ccw'];

function FitnessSheet({ onClose, onDone }) {
  const { api, me } = useAuth();
  const notify = useNotify();
  const q = useApi(() => api.get('/v1/me/fitness'), []);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data && !f) { const p = q.data.profile || {}; setF({ age: p.age ?? '', height_cm: p.height_cm ?? '', weight_kg: p.weight_kg ?? '', goal: p.goal || 'stay_fit', diet: p.diet || 'egg', activity: p.activity || 'moderate', workouts_per_week: String(p.workouts_per_week || me?.weekly_goal || 4), allergies: p.allergies || [], likes: p.likes || [], typical_day: p.typical_day || 'flex' }); } }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const tog = (k, v) => setF((s) => ({ ...s, [k]: s[k].includes(v) ? s[k].filter((x) => x !== v) : v === 'None' ? [] : [...s[k], v] }));
  const save = async () => {
    setBusy(true);
    try { const r = await api.put('/v1/me/fitness', { ...f, age: f.age ? Number(f.age) : null, height_cm: f.height_cm ? Number(f.height_cm) : null, weight_kg: f.weight_kg ? Number(f.weight_kg) : null, workouts_per_week: Number(f.workouts_per_week) }); notify({ title: 'Profile updated', message: `Targets: ${r.targets.kcal} kcal · ${r.targets.protein_g} g protein` }); onDone?.(); }
    catch (e) { notify({ tone: 'danger', title: 'Couldn’t save', message: e.message }); } finally { setBusy(false); }
  };
  const lbl = { font: '500 13px/1 var(--font-sans)' };
  return <Sheet title="Fitness & diet" description="Used only for your targets and meal ideas. Change it any time." onClose={onClose} width={560} footer={f ? <Button size="lg" shape="pill" fullWidth loading={busy} onClick={save}>Save changes</Button> : null}>
    {!f ? <Spinner /> : <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}><Input label="Age" size="lg" inputMode="numeric" value={String(f.age)} onChange={(v) => setF({ ...f, age: v.replace(/\D/g, '') })} /><Input label="Height" size="lg" inputStyle={{ minWidth: 0, width: "100%" }} inputMode="decimal" suffix="cm" value={String(f.height_cm)} onChange={(v) => setF({ ...f, height_cm: v.replace(/[^\d.]/g, '') })} /><Input label="Weight" size="lg" inputStyle={{ minWidth: 0, width: "100%" }} inputMode="decimal" suffix="kg" value={String(f.weight_kg)} onChange={(v) => setF({ ...f, weight_kg: v.replace(/[^\d.]/g, '') })} /></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={lbl}>Goal</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{GOALS.map(([v, l]) => <FilterChip key={v} label={l} active={f.goal === v} onClick={() => setF({ ...f, goal: v })} />)}</div></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={lbl}>Diet</span><SegmentedControl fullWidth value={f.diet} onChange={(v) => setF({ ...f, diet: v })} options={[{ value: 'veg', label: 'Veg' }, { value: 'egg', label: 'Veg + egg' }, { value: 'nonveg', label: 'Non-veg' }, { value: 'vegan', label: 'Vegan' }]} /></div>
      <Select label="Activity outside the gym" size="lg" value={f.activity} onChange={(v) => setF({ ...f, activity: v })} options={[{ value: 'low', label: 'Mostly sitting', description: 'Desk job, little walking' }, { value: 'moderate', label: 'Moderately active', description: 'On your feet part of the day' }, { value: 'high', label: 'Very active', description: 'Physical work' }]} />
      <Select label="Workouts per week" size="lg" value={f.workouts_per_week} onChange={(v) => setF({ ...f, workouts_per_week: v })} options={['2', '3', '4', '5', '6']} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={lbl}>Allergies</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{ALLERGIES.map((a) => <FilterChip key={a} label={a} active={a === 'None' ? !f.allergies.length : f.allergies.includes(a)} onClick={() => tog('allergies', a)} />)}</div></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={lbl}>Foods you enjoy</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{LIKES.map((a) => <FilterChip key={a} label={a} active={f.likes.includes(a)} onClick={() => tog('likes', a)} />)}</div></div>
      <Select label="Typical day" size="lg" value={f.typical_day} onChange={(v) => setF({ ...f, typical_day: v })} options={[{ value: 'morning', label: 'Gym before work (6–8 am)' }, { value: 'evening', label: 'Gym after work (6–9 pm)' }, { value: 'flex', label: 'It varies' }]} />
    </div>}
  </Sheet>;
}

function LogFoodSheet({ meal: initial, onClose, onDone }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [meal, setMeal] = useState(initial || 'breakfast');
  const [text, setText] = useState('');
  const [manual, setManual] = useState(false);
  const [kcal, setKcal] = useState('');
  const [prot, setProt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const add = async () => {
    setBusy(true); setErr(null);
    try {
      const body = { meal, text: text.trim() };
      if (manual) Object.assign(body, { kcal: Number(kcal) || 0, protein_g: Number(prot) || 0 });
      const r = await api.post('/v1/me/food-logs', body);
      notify({ title: `${MEAL_LABEL[meal]} logged`, message: `${r.kcal} kcal · ${r0(r.protein_g)} g protein${r.source === 'ai' ? ' (estimated)' : ''}` });
      onDone?.();
    } catch (e) { if (e.code === 'AI_UNAVAILABLE') setManual(true); setErr(e); } finally { setBusy(false); }
  };
  return <Sheet title="Log food" description="Type it like you’d say it. We’ll estimate calories and protein." onClose={onClose}
    footer={<Button size="lg" shape="pill" fullWidth loading={busy} disabled={text.trim().length < 2 || (manual && !kcal)} onClick={add}>{manual ? 'Add' : 'Add · estimate with AI'}</Button>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SegmentedControl fullWidth value={meal} onChange={setMeal} options={Object.entries(MEAL_LABEL).map(([value, label]) => ({ value, label }))} />
      <Textarea label="What did you eat?" rows={3} value={text} onChange={setText} placeholder="2 egg dosa and a bowl of curd" autoFocus />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{['2 rotis, dal, sabzi', 'Paneer bhurji + 2 rotis', '3 idli with sambar', 'Banana + milk', 'Chicken biryani (1 plate)'].map((s) => <FilterChip key={s} label={s} onClick={() => setText(s)} />)}</div>
      {manual ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}><Input label="Calories" inputMode="numeric" suffix="kcal" value={kcal} onChange={(v) => setKcal(v.replace(/\D/g, ''))} /><Input label="Protein" inputMode="decimal" suffix="g" value={prot} onChange={(v) => setProt(v.replace(/[^\d.]/g, ''))} /></div> : <button type="button" onClick={() => setManual(true)} style={{ alignSelf: 'flex-start', border: 'none', background: 'none', padding: 0, color: 'var(--grey-600)', font: 'var(--type-body-s)', textDecoration: 'underline', cursor: 'pointer' }}>I know the calories</button>}
      {err ? <Alert tone={err.code === 'AI_UNAVAILABLE' ? 'warning' : 'danger'}>{err.message}</Alert> : null}
    </div>
  </Sheet>;
}

function Nutrition({ go }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [tick, setTick] = useState(0);
  const q = useApi(() => api.get('/v1/me/nutrition'), [tick]);
  const [sheet, setSheet] = useState(null);
  const d = q.data && q.data.targets && q.data.totals ? q.data : null;
  const reload = () => { setSheet(null); setTick((t) => t + 1); };
  const water = async (ml) => { try { await api.post('/v1/me/water', { ml }); setTick((t) => t + 1); notify({ title: `+${ml} ml water` }); } catch (e) { notify({ tone: 'danger', title: 'Couldn’t add', message: e.message }); } };
  const del = async (id) => { try { await api.del(`/v1/me/food-logs/${id}`); setTick((t) => t + 1); } catch (e) { notify({ tone: 'danger', title: 'Couldn’t remove', message: e.message }); } };
  if (!d) return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}><NavBar large transparent title="Nutrition" subtitle="Today" style={{ padding: 0 }} />{q.error ? <Alert tone="danger">{q.error.message}</Alert> : <Spinner />}</div>;
  const t = d.targets; const tot = d.totals;
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    <NavBar large transparent title="Nutrition" subtitle="Today" style={{ padding: 0 }} trailing={<IconButton icon="sliders-horizontal" label="Targets" round onClick={() => setSheet({ k: 'fit' })} />} />
    {!t.profile_complete ? <button type="button" onClick={() => setSheet({ k: 'fit' })} style={{ ...tile, display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', cursor: 'pointer', borderColor: 'var(--ember-500)' }}><span style={{ width: 44, height: 44, borderRadius: 14, background: 'var(--ember-50)', color: 'var(--ember-700)', display: 'grid', placeItems: 'center' }}><Icon name="target" size={20} /></span><span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}><b style={{ font: '600 15px/1.2 var(--font-sans)' }}>Personalise your targets</b><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Add your age, height, weight and goal — takes 30 seconds.</span></span><Icon name="chevron-right" size={18} color="var(--grey-400)" /></button> : null}
    <div style={{ ...tile, display: 'flex', alignItems: 'center', gap: 18 }}><ProgressRing value={Math.min(1, tot.kcal / Math.max(1, t.kcal))} size={108} stroke={10} label={tot.kcal.toLocaleString('en-IN')} sublabel={`of ${t.kcal.toLocaleString('en-IN')} kcal`} /><div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}><MacroRow label="Protein" value={r0(tot.protein_g)} target={t.protein_g} tone="accent" /><MacroRow label="Water" value={tot.water_l} target={t.water_l} unit="L" /><span style={{ display: 'flex', gap: 6 }}>{[250, 500].map((ml) => <Button key={ml} size="sm" variant="secondary" icon="glass-water" onClick={() => water(ml)}>+{ml} ml</Button>)}</span></div></div>
    <div style={{ ...tile, display: 'flex', flexDirection: 'column', gap: 14 }}><MacroRow label="Carbs" value={r0(tot.carbs_g)} target={t.carbs_g} /><MacroRow label="Fat" value={r0(tot.fat_g)} target={t.fat_g} note={`Targets are estimates for ${t.basis}.`} /></div>
    <button type="button" onClick={() => go('nutrition/chat')} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 18, borderRadius: 22, border: 'none', background: 'var(--grey-950)', color: '#fff', textAlign: 'left', cursor: 'pointer', width: '100%' }}><span style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(255,255,255,.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="sparkles" size={20} color="var(--ember-500)" /></span><span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ font: '600 16px/1.2 var(--font-sans)' }}>Ask about food</span><span style={{ font: 'var(--type-body-s)', color: 'rgba(255,255,255,.6)' }}>“What should I eat after today’s workout?”</span></span><Icon name="chevron-right" size={18} color="rgba(255,255,255,.5)" /></button>
    <div style={{ ...tile, padding: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 18px 6px' }}><span style={{ font: 'var(--type-h4)' }}>Food log</span><Button size="sm" variant="secondary" icon="plus" onClick={() => setSheet({ k: 'log' })}>Log food</Button></div>
      {Object.entries(MEAL_LABEL).map(([k, m]) => { const rows = d.meals[k] || []; const kc = rows.reduce((a, x) => a + x.kcal, 0); const pr = rows.reduce((a, x) => a + x.protein_g, 0); return <div key={k} style={{ borderTop: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px' }}><span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}><span style={{ font: '500 15px/1.2 var(--font-sans)' }}>{m}</span><span style={{ font: 'var(--type-body-s)', color: rows.length ? 'var(--grey-500)' : 'var(--grey-400)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rows.length ? rows.map((x) => x.text).join(', ') : 'Not logged'}</span></span>
          {rows.length ? <span style={{ textAlign: 'right', font: 'var(--type-body-s)', color: 'var(--grey-500)' }}><span style={{ display: 'block', font: '600 14px/1.2 var(--font-sans)', color: 'var(--grey-900)' }}>{kc} kcal</span>{r0(pr)} g protein</span> : null}
          <IconButton icon="plus" label={`Log ${m}`} size="sm" variant="secondary" round onClick={() => setSheet({ k: 'log', meal: k })} /></div>
        {rows.length ? <div style={{ padding: '0 18px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>{rows.map((x) => <span key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 8, font: 'var(--type-caption)', color: 'var(--grey-500)' }}><span style={{ flex: 1 }}>{x.text} · {x.kcal} kcal{x.source === 'ai' ? ' · AI est.' : ''}</span><button type="button" onClick={() => del(x.id)} aria-label="Remove" style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--grey-400)', padding: 2 }}><Icon name="x" size={13} /></button></span>)}</div> : null}
      </div>; })}
    </div>
    <div style={tile}><div style={{ font: 'var(--type-h4)', marginBottom: 12 }}>This week</div><BarChart height={100} accent data={d.week.map((w) => ({ label: w.label, value: w.protein_g }))} highlightIndex={Math.max(0, d.week.findIndex((w) => w.date === d.date))} format={(v) => `${v} g`} /><p style={{ margin: '12px 0 0', font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{d.week_summary}</p></div>
    <p style={{ margin: '0 8px', font: 'var(--type-caption)', color: 'var(--grey-500)', textAlign: 'center' }}>{d.disclaimer}</p>
    {sheet?.k === 'fit' ? <FitnessSheet onClose={() => setSheet(null)} onDone={reload} /> : null}
    {sheet?.k === 'log' ? <LogFoodSheet meal={sheet.meal} onClose={() => setSheet(null)} onDone={reload} /> : null}
  </div>;
}

const CHAT_SUGGEST = ['What should I eat after today’s workout?', 'How much protein do I need?', 'Affordable high-protein Indian meal', 'What can I eat for breakfast?', 'Am I meeting my protein goal?', 'Suggest a meal plan for my goal'];
function NutritionChat({ onBack }) {
  const { api, me } = useAuth();
  const first = (me?.user?.name || '').split(' ')[0];
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: `Hi${first ? ' ' + first : ''}. I can suggest meals that fit your targets, your diet and your gym days. What would you like to know?` }]);
  const [typing, setTyping] = useState(false);
  const [down, setDown] = useState(false);
  const [val, setVal] = useState('');
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [msgs, typing]);
  const ask = async (q) => {
    const text = q.trim(); if (!text || typing) return;
    const next = [...msgs, { role: 'user', content: text }];
    setMsgs(next); setVal(''); setTyping(true);
    try { const r = await api.post('/v1/me/coach', { messages: next.filter((m, i) => i > 0 || m.role === 'user') }); setMsgs((m) => [...m, { role: 'assistant', content: r.reply, based: (r.based_on || []).join(' · ') }]); setDown(false); }
    catch (e) { if (e.code === 'AI_UNAVAILABLE' || e.status >= 500 || e.status === 0) setDown(true); else setMsgs((m) => [...m, { role: 'assistant', content: e.message }]); } finally { setTyping(false); }
  };
  return <div style={{ position: 'fixed', inset: 0, zIndex: 55, background: '#fff', display: 'flex', flexDirection: 'column' }}>
    <div style={{ maxWidth: 560, width: '100%', margin: '0 auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <NavBar onBack={onBack} title="Nutrition assistant" subtitle={down ? 'Unavailable' : 'AI · general guidance'} />
      {down ? <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}><EmptyState tone="error" icon="sparkles" title="Assistant is taking a break" description="We can’t reach the nutrition service right now. Your targets and food log still work." action={<Button variant="secondary" onClick={() => setDown(false)}>Try again</Button>} /></div> : <>
        <div ref={ref} style={{ flex: 1, overflowY: 'auto', padding: '8px 16px 12px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {msgs.map((m, i) => <ChatBubble key={i} role={m.role} basedOn={m.based}><span style={{ whiteSpace: 'pre-wrap' }}>{m.content}</span></ChatBubble>)}
          {typing ? <ChatBubble typing /> : null}
        </div>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '6px 16px 10px' }}>{CHAT_SUGGEST.map((s) => <FilterChip key={s} label={s} onClick={() => ask(s)} />)}</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 12px 24px', borderTop: '1px solid var(--border-subtle)' }}>
          <input value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') ask(val); }} placeholder="Ask about meals, protein, timing…" style={{ flex: 1, minWidth: 0, height: 44, padding: '0 16px', borderRadius: 22, border: '1px solid var(--grey-200)', background: 'var(--grey-50)', font: '400 15px/1 var(--font-sans)', outline: 'none' }} />
          <IconButton icon="arrow-up" label="Send" variant="primary" round size="lg" disabled={!val.trim() || typing} onClick={() => ask(val)} />
        </div>
      </>}
    </div>
  </div>;
}

// ================================================================ Profile (design: MemberProfile)
function ProfileTab({ list, g, select, act, go }) {
  const { api, me, logout } = useAuth();
  const notify = useNotify();
  const nav = useNavigate();
  const u = me?.user || {};
  const [del, setDel] = useState(false);
  const c = cur(g);
  const [, statusLabel] = st(c.status);
  const totalDays = c.start_date && c.end_date ? Math.max(1, Math.round((new Date(c.end_date) - new Date(c.start_date)) / 86400000) + 1) : 30;
  const daysLeft = Math.max(0, c.days_left ?? c.days_remaining ?? 0);
  const pct = Math.max(4, Math.min(100, Math.round((daysLeft / totalDays) * 100)));
  const maskedPhone = u.phone ? `+91 ••••• ${String(u.phone).slice(-5)}` : '';
  const initial = (u.name || 'M').trim().charAt(0).toUpperCase();

  const MenuRow = ({ icon, title, onClick, danger }) => (
    <button type="button" onClick={onClick} style={{ width: '100%', padding: '14px 16px', border: 0, background: 'none', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', cursor: 'pointer', color: danger ? '#B91C1C' : '#131313' }}>
      <span style={{ width: 36, height: 36, borderRadius: 10, background: danger ? '#FEF2F2' : '#F2F3F6', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={17} color={danger ? '#B91C1C' : '#131313'} />
      </span>
      <span style={{ flex: 1, font: '700 14.5px/1.2 var(--font-sans)' }}>{title}</span>
      <Icon name="arrow-up-right" size={16} color="#555862" />
    </button>
  );

  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 16 }}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span className="m-eyebrow">Member account</span>
      <h1 style={{ margin: 0, font: '800 30px/1.08 var(--font-display)', letterSpacing: '-0.04em', color: '#131313' }}>Profile</h1>
      <p style={{ margin: 0, font: '500 14px/1.4 var(--font-sans)', color: '#555862' }}>Manage your gym membership and personal details.</p>
    </div>

    {/* User card */}
    <section className="m-card" style={{ padding: 18, display: 'flex', alignItems: 'center', gap: 14 }}>
      {u.photo_url ? <Avatar name={u.name || 'You'} src={u.photo_url} size={52} /> : (
        <span style={{ width: 52, height: 52, borderRadius: '50%', background: '#ECEEF2', display: 'grid', placeItems: 'center', font: '800 20px/1 var(--font-display)', color: '#131313', flexShrink: 0 }}>{initial}</span>
      )}
      <div style={{ minWidth: 0 }}>
        <div style={{ font: '800 20px/1.15 var(--font-display)', color: '#131313', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name || 'Add your name'}</div>
        <div style={{ marginTop: 3, font: '500 13px/1.2 var(--font-sans)', color: '#555862' }}>{maskedPhone}</div>
      </div>
    </section>

    {/* My gym card */}
    <section className="m-card" style={{ padding: 18 }}>
      <div style={{ font: '700 11.5px/1 var(--font-sans)', letterSpacing: '0.10em', textTransform: 'uppercase', color: '#555862' }}>My gym</div>
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div style={{ font: '800 21px/1.15 var(--font-display)', letterSpacing: '-0.03em', color: '#131313' }}>{gname(g)}</div>
          <div style={{ marginTop: 3, font: '500 13px/1.2 var(--font-sans)', color: '#555862' }}>{[c.plan_name || 'No plan', g.gym?.area].filter(Boolean).join(' · ')}</div>
        </div>
        <span style={{ padding: '5px 11px', borderRadius: 99, background: '#ECEEF2', color: '#131313', font: '700 12px/1 var(--font-sans)', flexShrink: 0 }}>{statusLabel}</span>
      </div>
      <div style={{ marginTop: 16, height: 7, borderRadius: 99, background: '#ECEEF2', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, borderRadius: 99, background: '#131313' }} />
      </div>
      <div style={{ marginTop: 10, font: '500 13px/1.2 var(--font-sans)', color: '#555862' }}>
        {c.end_date ? <>Ends {fmtDate(c.end_date)} · <strong style={{ color: '#131313' }}>{daysLeft} days left</strong></> : 'No active plan'}
      </div>
      <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
        <button type="button" className="m-tap" onClick={() => act('checkin')} style={{ height: 40, padding: '0 16px', borderRadius: 10, border: 0, background: '#131313', color: '#FFFFFF', font: '700 13px/1 var(--font-sans)', cursor: 'pointer' }}>Check in</button>
        <button type="button" className="m-tap" onClick={() => act('renew')} style={{ height: 40, padding: '0 16px', borderRadius: 10, border: '1px solid #E2E4EA', background: '#FFFFFF', color: '#131313', font: '700 13px/1 var(--font-sans)', cursor: 'pointer' }}>Renew</button>
      </div>
    </section>

    {/* Grouped menu list */}
    <section className="m-card" style={{ overflow: 'hidden' }}>
      <MenuRow icon="trophy" title="Activity & badges" onClick={() => go('activity')} />
      <div style={{ height: 1, background: '#E2E4EA', margin: '0 16px' }} />
      <MenuRow icon="dumbbell" title="Workout plan" onClick={() => go('workout')} />
      <div style={{ height: 1, background: '#E2E4EA', margin: '0 16px' }} />
      <MenuRow icon="credit-card" title="Payments & receipts" onClick={() => go('payments')} />
      <div style={{ height: 1, background: '#E2E4EA', margin: '0 16px' }} />
      <MenuRow icon="wallet" title="Pay in advance" onClick={() => act('advance')} />
      <div style={{ height: 1, background: '#E2E4EA', margin: '0 16px' }} />
      <MenuRow icon="pencil" title="Edit profile" onClick={() => go('edit')} />
      <div style={{ height: 1, background: '#E2E4EA', margin: '0 16px' }} />
      <MenuRow icon="map-pin" title="Manage gyms" onClick={() => go('gyms')} />
      <div style={{ height: 1, background: '#E2E4EA', margin: '0 16px' }} />
      <MenuRow icon="log-out" title="Log out" onClick={async () => { await logout(); nav('/'); }} />
      <div style={{ height: 1, background: '#E2E4EA', margin: '0 16px' }} />
      <MenuRow icon="trash-2" title="Request account deletion" danger onClick={() => setDel(true)} />
    </section>

    {del ? <ConfirmDialog tone="danger" title="Delete your account?" message="Requests are processed within 30 days. Your gym keeps its own membership and payment records." confirmLabel="Request deletion" onCancel={() => setDel(false)} onConfirm={async () => { try { await api.del('/v1/me'); await logout(); nav('/'); } catch (e) { notify({ tone: 'danger', title: 'Couldn’t request deletion', message: e.message }); setDel(false); } }} /> : null}
  </div>;
}

// ================================================================ Payments
function Payments({ g, act, tick }) {
  const { api } = useAuth();
  const notify = useNotify();
  const id = mid(g);
  const q = useApi(() => api.get('/v1/me/payments', { member_id: id }), [id, tick]);
  const reqs = useApi(() => api.get('/v1/me/upi-requests', { member_id: id }), [id, tick]);
  const d = q.data || {};
  const list = items(d);
  const open = items(reqs.data).filter((r) => ['pending', 'claimed'].includes(r.status));
  const paid = list.filter((p) => p.status !== 'voided').reduce((a, p) => a + (p.amount_paise || 0), 0);
  const receipt = (pid) => api.download(`/v1/payments/${pid}/receipt`, { format: 'pdf' }).catch((e) => notify({ tone: 'danger', title: 'Couldn’t open receipt', message: e.message }));
  return <div className="mm-grid">
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="m-eyebrow">Membership & billing</span>
        <h1 style={{ margin: 0, font: '800 28px/1.08 var(--font-display)', letterSpacing: '-0.04em', color: '#131313' }}>Payments & Renew</h1>
      </div>
      <div style={{ background: 'radial-gradient(circle at 90% 10%, rgba(212,175,55,.26) 0%, transparent 50%), #141519', color: '#fff', borderRadius: 20, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ font: 'var(--type-caption)', color: 'rgba(255,255,255,.6)' }}>Due now</div>
        <div style={{ font: 'var(--type-metric-xl)', fontSize: 44, letterSpacing: 'var(--tracking-metric)' }}>{inr(d.due_paise || 0)}</div>
        <div style={{ display: 'flex', gap: 16, font: 'var(--type-body-s)', color: 'rgba(255,255,255,.7)' }}><span>Paid in advance <b style={{ color: '#fff' }}>{inr(d.credit_paise || 0)}</b></span><span>Paid so far <b style={{ color: '#fff' }}>{inr(paid)}</b></span></div>
        <div style={{ display: 'grid', gridTemplateColumns: d.due_paise ? '1fr 1fr' : '1fr', gap: 8 }}>
          {d.due_paise ? <Button variant="inverse" shape="pill" onClick={() => act('dues')}>Pay dues</Button> : null}
          <Button variant="inverse-outline" shape="pill" icon="wallet" onClick={() => act('advance')}>Pay in advance</Button>
        </div>
      </div>
      <BigOption icon="refresh-cw" title="Renew or change plan" sub="See prices and pay by UPI" onClick={() => act('renew')} />
      {open.length ? <Section title="In progress">{open.map((r) => <button key={r.id} type="button" onClick={() => act('resume', r)} style={{ ...card, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ width: 36, height: 36, borderRadius: 10, background: r.status === 'claimed' ? 'var(--amber-50)' : 'var(--grey-100)', display: 'grid', placeItems: 'center' }}><Icon name={r.status === 'claimed' ? 'hourglass' : 'smartphone'} size={17} /></span>
        <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ font: '500 14px/1.2 var(--font-sans)' }}>{inr(r.amount_paise)}{r.purpose === 'renewal' && r.plan_name ? ` · ${r.plan_name}` : ''}</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{r.status === 'claimed' ? 'Waiting for the gym to confirm' : 'Not paid yet — tap to continue'}</span></span>
        <Icon name="chevron-right" size={16} color="var(--grey-400)" />
      </button>)}</Section> : null}
    </div>
    <Section title="Payment history">
      {q.loading && !q.data ? <Loading /> : list.length ? <div style={{ ...card, padding: '6px 0' }}>{list.map((p) => <PaymentCard key={p.id} member={p.plan_name || p.membership?.plan_name || 'Membership payment'} amount={(p.amount_paise || 0) / 100} method={p.method} date={fmtDate(p.paid_at || p.created_at)} txnId={p.receipt_no || p.reference} status={p.status === 'voided' ? 'refunded' : 'paid'} source={p.source === 'app' ? 'app' : 'manual'} onClick={() => p.status !== 'voided' && receipt(p.id)} />)}</div>
        : <div style={card}><EmptyState compact icon="receipt-indian-rupee" title="No payments yet" /></div>}
      {list.length ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Tap a payment to download its receipt.</span> : null}
    </Section>
  </div>;
}

// ================================================================ Gyms
function Gyms({ list, selected, onSelect, reload }) {
  const { api } = useAuth();
  const notify = useNotify();
  const [dispute, setDispute] = useState(null);
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 640 }}>
    <h1 style={{ margin: 0, font: '700 34px/1.12 var(--font-display)' }}>Your gyms</h1>
    {list.map((g) => { const c = cur(g); const on = mid(g) === selected; const [S, l] = st(c.status); return <div key={mid(g)} style={{ ...card, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, boxShadow: on ? 'inset 0 0 0 2px #C9A23F' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Avatar name={gname(g)} src={g.gym?.logo_url} size={44} square /><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', font: '600 16px/1.25 var(--font-sans)' }}>{gname(g)}</b><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>{c.plan_name || 'No active plan'}{c.end_date ? ` · ends ${fmtDate(c.end_date)}` : ''}</span></span>{c.status ? <Badge size="sm" dot tone={S}>{l}</Badge> : null}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Button size="sm" variant={on ? 'primary' : 'secondary'} onClick={() => onSelect(mid(g))}>{on ? 'Current' : 'Switch to this gym'}</Button><Button size="sm" variant="ghost" onClick={() => setDispute(g)}>This isn’t mine</Button></div>
    </div>; })}
    {dispute ? <ConfirmDialog tone="danger" title={`Not your membership at ${gname(dispute)}?`} message="We’ll hide this gym and let the owner and our support team know your number was added by mistake." confirmLabel="Report & hide" onCancel={() => setDispute(null)} onConfirm={async () => { try { await api.post(`/v1/me/claims/${mid(dispute)}/dispute`, {}); notify({ title: 'Reported', message: 'We’ve hidden this gym' }); setDispute(null); reload(); } catch (e) { notify({ tone: 'danger', title: 'Couldn’t report', message: e.message }); } }} /> : null}
  </div>;
}

// ================================================================ Profile
function Profile() {
  const { api, me, reloadMe, logout } = useAuth();
  const notify = useNotify();
  const nav = useNavigate();
  const u = me?.user || me || {};
  const hq = useApi(() => api.get('/v1/me/health'), []);
  const init = () => ({ name: u.name || '', email: u.email || '', dob: u.dob || '', gender: u.gender || '', goal: String(me?.weekly_goal ?? u.weekly_goal ?? 3) });
  const [f, setF] = useState(init);
  const [body, setBody] = useState({ h: '', w: '', steps: '8000' });
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);
  useEffect(() => { if (me) setF(init()); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const b = hq.data?.body; if (hq.data) setBody({ h: b?.height_cm ? String(b.height_cm) : '', w: b?.weight_kg ? String(b.weight_kg) : '', steps: String(hq.data.today?.goal || 8000) }); }, [hq.data]);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  const setB = (k) => (v) => setBody((s) => ({ ...s, [k]: k === 'steps' ? v : v.replace(/[^\d.]/g, '') }));
  const bmi = bmiOf(Number(body.h), Number(body.w));
  const lab = bmi && bmi > 8 && bmi < 80 ? bmiLabel(bmi) : null;
  const save = async () => {
    if (!f.name.trim()) { notify({ tone: 'danger', title: 'Add your name' }); return; }
    setBusy(true);
    try {
      const pb = { name: f.name.trim(), email: f.email || null, dob: f.dob || null, gender: f.gender || null, weekly_goal: Number(f.goal) };
      if (photo === 'remove') pb.photo_key = null; else if (photo instanceof File) pb.photo_key = await api.upload(photo, 'member_photo');
      await api.patch('/v1/me', pb);
      const hb = { step_goal: Number(body.steps) };
      if (Number(body.h) > 0) hb.height_cm = Number(body.h);
      if (Number(body.w) > 0) hb.weight_kg = Number(body.w);
      await api.patch('/v1/me/health', hb);
      await reloadMe(); setPhoto(null); hq.reload(true);
      notify({ title: 'Profile saved' });
    } catch (e) { notify({ tone: 'danger', title: 'Couldn’t save', message: e.fields ? 'Check the highlighted details: height 100–230 cm, weight 25–250 kg.' : e.message }); } finally { setBusy(false); }
  };
  const group = { ...card, padding: 18, display: 'flex', flexDirection: 'column', gap: 16 };
  const head = (icon, title, sub) => <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ width: 34, height: 34, borderRadius: 11, background: '#F2F2F7', display: 'grid', placeItems: 'center' }}><Icon name={icon} size={17} /></span><span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ font: '700 16px/1.2 var(--font-sans)' }}>{title}</b>{sub ? <span style={{ font: '500 12px/1.3 var(--font-sans)', color: '#8E8E93' }}>{sub}</span> : null}</span></div>;
  const chip = (on) => ({ flex: 1, minWidth: 0, height: 44, borderRadius: 12, border: on ? '2px solid #C9A23F' : '1px solid var(--border-default)', background: on ? 'rgba(0,122,255,.08)' : '#fff', color: on ? '#C9A23F' : 'var(--grey-800)', font: `${on ? 700 : 500} 15px/1 var(--font-sans)`, cursor: 'pointer' });
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560, paddingBottom: 72 }}>
    <div style={{ ...card, padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <PhotoPicker value={photo} currentUrl={u.photo_url} onChange={setPhoto} name={f.name || undefined} size={72} label="Profile photo" hint="Your gym sees this at check-in" />
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: '#F2F2F7' }}><Icon name="smartphone" size={16} color="var(--grey-600)" /><span style={{ font: '500 14px/1.3 var(--font-sans)' }}>+91 {String(u.phone || '').replace(/^\+91/, '').replace(/(\d{5})(\d{5})/, '$1 $2')}</span><span style={{ marginLeft: 'auto', font: '500 12px/1 var(--font-sans)', color: '#8E8E93' }}>Sign-in number</span></span>
    </div>
    <div style={group}>
      {head('user-round', 'About you')}
      <Input label="Full name" value={f.name} onChange={set('name')} placeholder="As your gym knows you" size="lg" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ font: '500 13px/1.3 var(--font-sans)' }}>Gender</span><SegmentedControl fullWidth value={f.gender} onChange={set('gender')} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }]} /></div>
      <DatePicker label="Date of birth" value={f.dob} onChange={set('dob')} />
      <Input label="Email (optional)" type="email" value={f.email} onChange={set('email')} placeholder="For receipts" size="lg" />
    </div>
    <div style={group}>
      {head('ruler', 'Your body', 'For your BMI and calories burned. Only you see this.')}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
        <Input label="Height" value={body.h} onChange={setB('h')} inputMode="decimal" suffix="cm" placeholder="170" size="lg" inputStyle={{ minWidth: 0, width: "100%" }} />
        <Input label="Weight" value={body.w} onChange={setB('w')} inputMode="decimal" suffix="kg" placeholder="70" size="lg" inputStyle={{ minWidth: 0, width: "100%" }} />
      </div>
      {lab ? <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, background: `${BMI_COLORS[lab[0]]}14` }}>
        <BodyFigure cat={lab[0]} size={58} />
        <span style={{ font: '500 14px/1.4 var(--font-sans)' }}>BMI <b>{bmi}</b> · <b style={{ color: BMI_COLORS[lab[0]] }}>{lab[1]}</b></span>
      </div> : null}
    </div>
    <div style={group}>
      {head('target', 'Your goals')}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 13px/1.3 var(--font-sans)' }}>Gym days a week</span>
        <div style={{ display: 'flex', gap: 6 }}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <button key={n} type="button" onClick={() => set('goal')(String(n))} style={chip(f.goal === String(n))}>{n}</button>)}</div></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ font: '500 13px/1.3 var(--font-sans)' }}>Steps a day</span>
        <div style={{ display: 'flex', gap: 6 }}>{[5000, 8000, 10000, 12000].map((n) => <button key={n} type="button" onClick={() => setB('steps')(String(n))} style={chip(body.steps === String(n))}>{n / 1000}k</button>)}</div></div>
    </div>
    <div style={{ position: 'sticky', bottom: 'calc(var(--bnav-h) + 12px)', zIndex: 5 }}><Button size="lg" fullWidth loading={busy} onClick={save} style={{ boxShadow: '0 8px 24px rgba(0,0,0,.18)' }}>Save changes</Button></div>
    <div style={{ ...card, overflow: 'hidden', padding: 0 }}>
      <ListRow icon="log-out" label="Sign out" chevron={false} onClick={async () => { await logout(); nav('/'); }} />
      <ListRow icon="trash-2" label="Delete my account" danger chevron={false} onClick={() => setDel(true)} />
    </div>
    {del ? <ConfirmDialog tone="danger" title="Delete your account?" message="Requests are processed within 30 days. Your gym keeps its own membership and payment records." confirmLabel="Request deletion" onCancel={() => setDel(false)} onConfirm={async () => { try { await api.del('/v1/me'); await logout(); nav('/'); } catch (e) { setDel(false); notify({ tone: 'danger', title: 'Couldn’t delete', message: e.message }); } }} /> : null}
  </div>;
}

// ================================================================ Shell (design: phone-first, tab bar Home · Activity · Check in · Nutrition · Profile)
const TABS = FEATURES.explore
  ? [{ id: '', label: 'Home', icon: 'house' }, { id: 'explore', label: 'Explore', icon: 'map' }, { id: 'checkin', label: 'Scan', icon: 'scan-line', primary: true }, { id: 'activity', label: 'Activity', icon: 'calendar-check' }, { id: 'profile', label: 'Profile', icon: 'user-round' }]
  : [{ id: '', label: 'Home', icon: 'house' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'checkin', label: 'Scan', icon: 'scan-line', primary: true }, { id: 'pingme', label: 'PingMe', icon: 'message-circle' }, { id: 'profile', label: 'Profile', icon: 'user-round' }];

function Shell() {
  const { api, me, session } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const q = useApi(() => api.get('/v1/me/memberships'), []);
  const list = items(q.data);
  const [sel, setSel] = useState(() => { try { return localStorage.getItem(SEL); } catch { return null; } });
  const select = (x) => { setSel(x); try { localStorage.setItem(SEL, x); } catch { /* */ } };
  const g = list.find((x) => mid(x) === sel) || list[0];
  const [sheet, setSheet] = useState(null);
  const [tick, setTick] = useState(0);
  const path = loc.pathname.replace(/^\/member\/?/, '');
  const tab = path.split('/')[0];
  const go = (to) => nav(`/member/${to}`);
  const pingmeLive = usePingMeLive({ enabled: Boolean(g), onOpenPingMe: () => go('pingme') });
  const navTabs = useMemo(() => TABS.map((t) => (t.id === 'pingme' ? { ...t, badge: pingmeLive.badgeCount > 0 } : t)), [pingmeLive.badgeCount]);
  const act = (k, extra) => setSheet({ k, extra });
  const done = () => { setSheet(null); setTick((t) => t + 1); q.reload(true); };
  const claims = session?.new_claims || [];
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  useStableViewport();
  const tabValue = TABS.some((t) => t.id === tab) ? tab : ['payments', 'edit', 'gyms', 'nutrition', 'activity'].includes(tab) ? 'profile' : '';
  const exploreGym = tab === 'explore' && path.split('/')[1];
  const isPingMe = tab === 'pingme';
  const sub = ['payments', 'edit', 'gyms'].filter((x) => !TABS.some((t) => t.id === x)).includes(tab);
  const headTitle = { payments: 'Payments', edit: 'Edit profile', gyms: 'Your gyms' }[tab];
  return <StepProvider><div className="dbf-app-frame">
    {!exploreGym && !isPingMe ? <header className="dbf-mhead">
      <div style={{ height: 56, padding: '0 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
        {sub ? <><IconButton icon="arrow-left" label="Back" onClick={() => go('profile')} style={{ marginLeft: -8 }} /><span style={{ flex: 1, font: '700 17px/1 var(--font-display)', color: '#131313', letterSpacing: '-0.01em' }}>{headTitle}</span></>
          : <><button type="button" onClick={() => go('')} aria-label="Home" style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}><Wordmark size={16} /></button><span style={{ flex: 1 }} />
            {list.length > 1 && g ? <button type="button" onClick={() => go('gyms')} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0, maxWidth: '44%', height: 34, padding: '0 11px', border: '1px solid #E2E4EA', borderRadius: 99, background: '#FFFFFF', color: '#131313', font: '600 12px/1 var(--font-sans)', cursor: 'pointer' }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{gname(g)}</span><Icon name="chevron-down" size={13} color="#131313" /></button> : null}
            <button type="button" onClick={() => go('pingme')} aria-label="Alerts" style={{ width: 36, height: 36, borderRadius: '50%', border: '1px solid #E2E4EA', background: '#FFFFFF', color: '#131313', display: 'grid', placeItems: 'center', cursor: 'pointer', position: 'relative' }}>
              <Icon name="bell" size={16} color="#131313" />
              {pingmeLive.badgeCount > 0 ? <span style={{ position: 'absolute', top: 6, right: 7, width: 7, height: 7, borderRadius: '50%', background: '#D4AF37' }} /> : null}
            </button>
            <button type="button" onClick={() => go('profile')} aria-label="Profile" style={{ border: '1px solid #E2E4EA', background: '#131313', color: '#FFFFFF', width: 36, height: 36, borderRadius: '50%', padding: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', font: '700 13.5px/1 var(--font-sans)', overflow: 'hidden', flex: 'none' }}>
              {me?.user?.photo_url ? <img src={me.user.photo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (me?.user?.name || 'M').trim().charAt(0).toUpperCase()}
            </button></>}
      </div>
    </header> : null}
    <main style={{ padding: isPingMe ? 0 : exploreGym ? 'max(12px, env(safe-area-inset-top)) 14px 104px' : '12px 14px 104px' }}>
      
      {q.error ? <Alert tone="danger" title="Couldn’t load your membership" action={<Button size="sm" variant="secondary" onClick={() => q.reload()}>Retry</Button>}>{q.error.message}</Alert> : null}
      {q.loading && !q.data ? <div style={{ paddingTop: 80, display: 'grid', placeItems: 'center' }}><Spinner /></div> : <Routes>
        <Route path="edit" element={<Profile />} />
        <Route path="workout" element={<Workout />} />
        <Route path="pingme" element={<PingMe live={pingmeLive} onBackToDumbbel={() => go('')} key={tick} />} />
        {FEATURES.nutrition ? <Route path="nutrition/*" element={<Nutrition go={go} />} /> : null}
        {FEATURES.explore ? <Route path="explore/*" element={<Suspense fallback={<div style={{ paddingTop: 80, display: 'grid', placeItems: 'center' }}><Spinner /></div>}><Explore /></Suspense>} /> : null}
        <Route path="*" element={!g ? <div style={{ ...tile, marginTop: 40 }}><EmptyState icon="dumbbell" title="No gym membership yet" description={FEATURES.explore ? 'Find a gym near you and book a free visit — or ask your gym to add you with this phone number. It appears here automatically.' : 'Ask your gym to add you with this phone number. Your membership appears here automatically.'} action={<span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>{FEATURES.explore ? <Button icon="map" onClick={() => go('explore')}>Explore gyms</Button> : null}<Button variant="secondary" onClick={() => q.reload()}>Refresh</Button></span>} /></div> : <Routes>
          <Route index element={<Home g={g} me={me} act={act} go={go} pingmeBadge={pingmeLive.badgeCount} key={tick} />} />
          <Route path="activity" element={<Activity g={g} key={tick} />} />
          <Route path="profile" element={<ProfileTab list={list} g={g} select={select} act={act} go={go} />} />
          <Route path="payments" element={<Payments g={g} act={act} tick={tick} />} />
          <Route path="gyms" element={<Gyms list={list} selected={mid(g)} onSelect={(x) => { select(x); go(''); }} reload={q.reload} />} />
          <Route path="*" element={<Home g={g} me={me} act={act} go={go} pingmeBadge={pingmeLive.badgeCount} />} />
        </Routes>} />
      </Routes>}
    </main>
    {!isPingMe ? <BottomNav items={navTabs} value={tabValue} onChange={(id) => (id === 'checkin' ? act('checkin') : go(id))} /> : null}
    <PingMeFloatingBanner banner={pingmeLive.banner} onOpen={() => go('pingme')} onDismiss={pingmeLive.clearBanner} />
    {FEATURES.nutrition && path === 'nutrition/chat' ? <NutritionChat onBack={() => go('nutrition')} /> : null}
    {sheet?.k === 'checkin' ? <CheckinScreen g={g} onClose={() => { setSheet(null); setTick((t) => t + 1); q.reload(true); }} onDone={() => q.reload(true)}
      onHome={() => { setSheet(null); setTick((t) => t + 1); q.reload(true); go(''); }} onWorkout={() => { setSheet(null); setTick((t) => t + 1); q.reload(true); go('workout'); }} onPingMe={() => { setSheet(null); setTick((t) => t + 1); q.reload(true); go('pingme'); }} /> : null}
    {g && sheet?.k === 'qr' ? <Sheet title="My QR" onClose={() => setSheet(null)}><MyQr memberId={mid(g)} g={g} /></Sheet> : null}
    {g && sheet?.k === 'renew' ? <RenewSheet memberId={mid(g)} onClose={() => setSheet(null)} onDone={done} /> : null}
    {g && (sheet?.k === 'dues' || sheet?.k === 'advance') ? <UpiSheet memberId={mid(g)} mode={sheet.k} onClose={() => setSheet(null)} onDone={done} /> : null}
    {g && sheet?.k === 'resume' ? <UpiSheet memberId={mid(g)} initial={sheet.extra} onClose={() => { setSheet(null); setTick((t) => t + 1); }} onDone={done} /> : null}
  </div></StepProvider>;
}

export default function MemberApp() {
  const { isAuthed } = useAuth();
  useIosLook();
  if (!isAuthed) return <MemberLogin />;
  return <ToastHost><Shell /></ToastHost>;
}
