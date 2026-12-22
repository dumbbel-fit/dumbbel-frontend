// Member check-in by scanning the GYM's QR (API v1.3).
// - /checkin?g=…&t=… or &k=…  → opened by the phone camera; logs in if needed, then checks in.
// - <ScanGymQr/>               → in-app scanner (member app home).
// Location is optional (off by default). It's sent only when the phone already allows it; a gym that switched the
// location check on gets asked for it, and the scan is sent again.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { createClient, loadSession, saveSession } from '../../lib/api';
import { cameraProblem } from '../../lib/camera';
import { getLocation, locationPermission, locationProblem } from '../../lib/location';
import { fmtDate, fmtTime } from '../../lib/format';
import DS from '../../ds';
import { MemberLogin } from '../site/Auth';
import { WorkoutPromo } from './Workout';

const { Alert, Button, Icon, Spinner, Modal, BottomSheet, Wordmark } = DS;

export { getLocation };

/** While mounted, give <body> the member app's iPhone look (styles.css: body.m-ios). Also reaches sheets and pop-ups. */
export function useIosLook() {
  useEffect(() => { document.body.classList.add('m-ios'); return () => document.body.classList.remove('m-ios'); }, []);
}

const LOC_CODES = ['location_required', 'too_far', 'LOCATION_REQUIRED', 'TOO_FAR'];
const Steps = ({ steps }) => <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, font: 'var(--type-body-s)', color: 'var(--grey-700)', textAlign: 'left' }}>{steps.map((x) => <li key={x}>{x}</li>)}</ol>;

/** Location off / blocked / too far: what's wrong for this phone, the exact taps, and a button that asks again. */
export function LocationFix({ error, code, onRetry }) {
  const [err, setErr] = useState(error);
  const [busy, setBusy] = useState(false);
  const p = locationProblem(err, err ? undefined : code);
  const ask = async () => {
    setBusy(true);
    const loc = await getLocation();
    setBusy(false);
    if (loc.error) setErr(loc.error); else onRetry?.();
  };
  return <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 16, background: 'var(--amber-50, #FFF8E6)', border: '1px solid var(--amber-200, #F5D98B)', textAlign: 'left' }}>
    <b style={{ display: 'flex', alignItems: 'center', gap: 8, font: '600 15px/1.3 var(--font-sans)', color: 'var(--grey-900)' }}><Icon name="map-pin" size={18} />{p.title}</b>
    <span style={{ font: 'var(--type-caption)', color: 'var(--grey-600)' }}>The gym checks your location so the QR only works at the gym.</span>
    <Steps steps={p.steps} />
    {onRetry ? <Button fullWidth icon={p.kind === 'far' ? 'refresh-cw' : 'map-pin'} loading={busy} onClick={p.kind === 'far' ? onRetry : ask}>{p.kind === 'far' ? 'Try again' : 'Allow location & try again'}</Button> : null}
  </div>;
}

/** They once tapped “This isn't mine”: one tap to undo it, then check in again. */
export function DisputeFix({ memberId, onRetry }) {
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const yes = async () => { setBusy(true); setErr(null); try { await api.post(`/v1/me/claims/${memberId}/confirm`); onRetry?.(); } catch (e) { setErr(e.message || 'Couldn’t save. Try again.'); } finally { setBusy(false); } };
  return <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 16, background: 'var(--grey-50)', border: '1px solid var(--border-default)', textAlign: 'left' }}>
    <b style={{ font: '600 15px/1.3 var(--font-sans)' }}>Is this your membership?</b>
    <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Earlier you tapped “This isn’t mine” in the app, so check-in was stopped. If it is yours, tap below.</span>
    {err ? <Alert tone="danger">{err}</Alert> : null}
    <Button fullWidth icon="check" loading={busy} onClick={yes}>Yes, this is me — check me in</Button>
  </div>;
}

const NEEDS_LOC = ['location_required', 'LOCATION_REQUIRED'];
const withLoc = (body, loc) => (loc.lat !== undefined ? { ...body, lat: loc.lat, lng: loc.lng, accuracy_m: loc.accuracy_m } : body);
/** Send a scan. Location goes along only if the phone already allows it (quick, no prompt). If this gym requires
 * location and we had none, ask for it now and send once more. -> { r } or { error }, plus loc. */
async function sendScan(post, body) {
  let loc = (await locationPermission()) === 'granted' ? await getLocation({ quick: true }) : { error: 'skipped' };
  const once = async () => { try { return { r: await post(withLoc(body, loc)) }; } catch (e) { return { error: e }; } };
  let res = await once();
  const refused = NEEDS_LOC.includes(res.r?.result) || NEEDS_LOC.includes(res.r?.staff_error) || NEEDS_LOC.includes(res.error?.code);
  if (refused && loc.lat === undefined) {
    loc = await getLocation();
    if (loc.lat !== undefined) res = await once();
  }
  return { ...res, loc };
}

/** POST /v1/me/checkin with the scanned code. Returns { r } or { error }. */
export function checkInWithCode(api, code, { asMember = false, end = true } = {}) { // end: a staff scan while on shift checks them out
  return sendScan((b) => api.post('/v1/me/checkin', b), { code, ...(asMember ? { as_member: true } : {}), ...(end ? { end: true } : {}) });
}

const hm = (mins) => { if (!mins) return '0m'; const h = Math.floor(mins / 60); const m = mins % 60; return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`; };
const time = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—');
const SCAN_HELP = {
  LOCATION_REQUIRED: 'Turn on location for this site: tap the lock / “aA” icon next to the address → Location → Allow. Then scan again.',
  TOO_FAR: 'Scan from inside the gym. If you are inside, wait a few seconds for GPS to settle and scan again.',
  WRONG_QR: 'Scan the check-in QR poster at this branch’s entrance.',
};

/** Scan the gym QR with location → starts or ends my shift. Used in the dashboard and by /checkin opened from the camera app. */
/** After a staff scan: open their dashboard (Overview) for that gym. Signed in to the member side only? The server gives
 * the dashboard its own sign-in for the same person, so no second OTP and the member app stays signed in. */
export async function openStaffDashboard(api, gymId) {
  try {
    const mine = loadSession('member')?.user?.id;
    const dash = loadSession('admin');
    if (!dash || (mine && dash.user?.id && dash.user.id !== mine)) saveSession('admin', await api.post('/v1/auth/staff-session', {}));
    if (gymId) localStorage.setItem('dumbbel.admin.gym', gymId);
  } catch { /* the dashboard will ask them to sign in */ }
  window.location.replace('/admin'); // replace: Back must not reopen the check-in link and scan again
}

// Remember that this exact check-in link was just used, so reopening it (Back, tab restore, camera app opening it twice)
// doesn't scan again on its own.
const SCANNED = 'dumbbel.scanned';
export const markScanned = () => { try { sessionStorage.setItem(SCANNED, JSON.stringify({ q: window.location.search, at: Date.now() })); } catch { /* */ } };
export const recentlyScanned = () => { try { const v = JSON.parse(sessionStorage.getItem(SCANNED) || 'null'); return !!v && v.q === window.location.search && Date.now() - v.at < 15 * 60000; } catch { return false; } };

export function staffScan(api, gymId, code, { end = true } = {}) { // scan again = check out
  return sendScan((b) => api.post(`/v1/gyms/${gymId}/staff/me/scan`, b), { code, ...(end ? { end: true } : {}) });
}

export function StaffScanResult({ res, onAgain, onRetry, onClose, onDashboard, onEnd }) {
  if (res.error?.code === 'CONFIRM_END') {
    const sh = res.error.details?.shift || res.shift;
    return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', padding: '8px 0' }}>
      <span style={{ width: 72, height: 72, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--green-600, #1E8E52)', color: '#fff' }}><Icon name="clock" size={34} /></span>
      <b style={{ font: 'var(--type-h2)' }}>You’re on shift</b>
      {sh ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Since {time(sh.in_at)} · {hm(sh.minutes)}</span> : null}
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Leaving now? End your shift. Otherwise just go to your dashboard.</span>
      {onEnd ? <Button fullWidth variant="outline" icon="log-out" onClick={onEnd}>End shift now</Button> : null}
      {onDashboard ? <Button fullWidth icon="layout-grid" onClick={onDashboard}>Go to my dashboard</Button> : onClose ? <Button fullWidth onClick={onClose}>Done</Button> : null}
    </div>;
  }
  const ok = !!res.r;
  const s = res.r?.shift;
  return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', padding: '8px 0' }}>
    <span style={{ width: 72, height: 72, borderRadius: '50%', display: 'grid', placeItems: 'center', background: ok ? 'var(--green-600, #1E8E52)' : res.error?.code === 'JUST_STARTED' ? 'var(--grey-900)' : 'var(--red-600, #DC2626)', color: '#fff' }}><Icon name={ok ? 'check' : res.error?.code === 'JUST_STARTED' ? 'clock' : 'x'} size={34} /></span>
    <b style={{ font: 'var(--type-h2)' }}>{ok ? (res.r.action === 'in' ? 'Shift started' : 'Shift ended') : res.error?.code === 'JUST_STARTED' ? 'Already on shift' : 'Not marked'}</b>
    {ok ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{res.r.gym?.name} · {res.r.action === 'in' ? `in at ${time(s.in_at)}` : `${time(s.in_at)} – ${time(s.out_at)} · ${hm(s.minutes)}`}</span>
      : LOC_CODES.includes(res.error?.code) ? <LocationFix error={res.loc?.error} code={res.error.code} onRetry={onRetry || onAgain} />
        : <Alert tone={res.error?.code === 'JUST_STARTED' ? 'info' : 'danger'} style={{ textAlign: 'left', width: '100%' }}>{res.error?.message || 'Couldn’t mark attendance. Check your internet and try again.'}{SCAN_HELP[res.error?.code] ? <><br />{SCAN_HELP[res.error.code]}</> : null}</Alert>}
    {onDashboard ? <Button fullWidth icon="layout-grid" onClick={onDashboard}>{ok ? 'Go to my dashboard' : 'Open my dashboard'}</Button> : null}
    {ok && onDashboard ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Opening your dashboard…</span> : null}
    <div style={{ display: 'flex', gap: 8, width: '100%', marginTop: 6 }}>
      {!ok && onAgain && res.error?.code !== 'JUST_STARTED' ? <Button fullWidth icon="qr-code" onClick={onAgain}>Scan again</Button> : null}
      {onClose && !(ok && onDashboard) ? <Button fullWidth variant={ok && !onDashboard ? 'primary' : 'secondary'} onClick={onClose}>Done</Button> : null}
    </div>
  </div>;
}

/** Camera viewfinder for scanning the gym QR: full-bleed camera, corner brackets, moving scan line. */
export function ScanViewfinder({ id, camErr, onRetry, onAlt, altLabel, dark = true }) {
  const corner = (pos) => ({ position: 'absolute', width: 38, height: 38, borderColor: '#fff', borderStyle: 'solid', borderWidth: 0, ...pos });
  const muted = dark ? 'rgba(255,255,255,.65)' : 'var(--grey-600)';
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div className="dbf-scan" style={{ position: 'relative', width: '100%', aspectRatio: '1/1', maxHeight: '62dvh', margin: '0 auto', borderRadius: 28, overflow: 'hidden', background: '#0b0b0b', isolation: 'isolate' }}>
      <div id={id} className="dbf-scan-video" style={{ position: 'absolute', inset: 0 }} />
      {camErr ? <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28, textAlign: 'center', color: '#fff', background: '#0b0b0b', zIndex: 3 }}>
        <span style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(255,255,255,.08)', display: 'grid', placeItems: 'center' }}><Icon name="camera-off" size={24} /></span>
        <span style={{ font: 'var(--type-body-s)', color: 'rgba(255,255,255,.8)', maxWidth: 280 }}>{camErr}</span>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>{onRetry ? <Button size="sm" variant="inverse" shape="pill" icon="rotate-ccw" onClick={onRetry}>Try again</Button> : null}{onAlt ? <Button size="sm" variant="inverse-outline" shape="pill" onClick={onAlt}>{altLabel}</Button> : null}</span>
      </div> : <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', inset: '13%', borderRadius: 22, boxShadow: '0 0 0 999px rgba(0,0,0,.45)' }} />
        <div style={{ position: 'absolute', inset: '13%' }}>
          <span style={corner({ top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 22 })} />
          <span style={corner({ top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 22 })} />
          <span style={corner({ bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 22 })} />
          <span style={corner({ bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 22 })} />
          <span className="dbf-scanline" />
        </div>
        <span style={{ position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '7px 12px', borderRadius: 99, background: 'rgba(0,0,0,.55)', color: '#fff', font: '500 12px/1 var(--font-sans)', whiteSpace: 'nowrap', backdropFilter: 'blur(6px)' }}><span className="dbf-pulse" />Looking for the gym QR</span>
      </div>}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {[['qr-code', 'Point at the QR poster at your gym’s entrance'], ['scan-line', 'Hold steady — it scans by itself']].map(([ic, t]) => <span key={ic} style={{ display: 'flex', alignItems: 'center', gap: 12, font: 'var(--type-body-s)', color: muted }}><span style={{ width: 32, height: 32, flex: 'none', borderRadius: 10, background: dark ? 'rgba(255,255,255,.08)' : 'var(--grey-100)', color: dark ? '#fff' : 'var(--grey-900)', display: 'grid', placeItems: 'center' }}><Icon name={ic} size={16} /></span>{t}</span>)}
    </div>
    {onAlt && !camErr ? <button type="button" onClick={onAlt} style={{ alignSelf: 'center', border: 'none', background: 'none', color: muted, font: '500 13px/1 var(--font-sans)', textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer', padding: 6 }}>{altLabel}</button> : null}
  </div>;
}

/** Start the camera scanner inside element `id`; resolves to the running Html5Qrcode instance.
 *  Back camera first; if the phone rejects that constraint, fall back to an explicit camera id. */
export async function startScanner(id, onText) {
  if (typeof window !== 'undefined' && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)) throw new Error('INSECURE');
  const { Html5Qrcode } = await import('html5-qrcode');
  const cfg = { fps: 10, disableFlip: true };
  const s = new Html5Qrcode(id, { verbose: false });
  try {
    await s.start({ facingMode: 'environment' }, cfg, (t) => onText(t), () => {});
    return s;
  } catch (e) {
    if (/Permission|NotAllowed/i.test(String(e?.name || '') + String(e?.message || e))) throw e;
    const cams = await Html5Qrcode.getCameras().catch(() => []);
    if (!cams.length) throw e;
    const back = cams.find((c) => /back|rear|environment/i.test(c.label)) || cams[cams.length - 1];
    try { s.clear(); } catch { /* */ }
    await s.start(back.id, cfg, (t) => onText(t), () => {});
    return s;
  }
}
export const stopScanner = (s) => { if (!s) return Promise.resolve(); return Promise.resolve().then(() => (s.isScanning ? s.stop() : null)).then(() => { try { s.clear(); } catch { /* */ } }).catch(() => {}); };
export const camMessage = (e) => { const p = cameraProblem(e); return `${p.title}. ${p.steps.join(' ')}`; };

const OK = ['success', 'duplicate'];
const HELP = {
  location_required: 'Turn on location for this site: tap the lock / “aA” icon next to the address → Location → Allow. Then scan again.',
  too_far: 'Check in from inside the gym. If you are inside, wait a few seconds for GPS to settle and scan again.',
  invalid_token: 'This QR is old. Scan the QR currently shown at the gym entrance.',
  not_member: 'This phone number isn’t a member of this gym. Ask the front desk to add you.',
  gym_inactive: 'QR check-in starts once the gym is approved. Please check in at the front desk.',
  expired: 'Renew your membership from Home → Renew, or at the front desk.',
};

/** Staff scanning the gym QR from the member side (POST /me/checkin answers staff_shift / staff_not_marked). */
export function StaffShiftOutcome({ r, loc, onAgain, onRetry, onClose, onAsMember, onEnd }) {
  const { api } = useAuth();
  const res = r.result === 'staff_shift' ? { r: { action: r.staff_shift.action, shift: r.staff_shift.shift, gym: r.gym } } : { loc, error: { code: r.staff_error, message: r.message, details: { shift: r.staff_shift?.shift } } };
  const toDash = () => openStaffDashboard(api, r.gym?.id);
  useEffect(() => { if (r.result !== 'staff_shift') return undefined; const t = setTimeout(toDash, 2500); return () => clearTimeout(t); }, [r]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
    <span style={{ alignSelf: 'center', padding: '5px 10px', borderRadius: 99, background: 'var(--grey-100)', font: '500 12px/1 var(--font-sans)', color: 'var(--grey-600)' }}>Staff attendance · {r.gym?.name}</span>
    <StaffScanResult res={res} onAgain={onAgain} onRetry={onRetry} onClose={onClose} onDashboard={toDash} onEnd={onEnd} />
    {r.can_check_in_as_member && onAsMember ? <button type="button" onClick={onAsMember} style={{ border: 'none', background: 'none', color: 'var(--grey-500)', font: '500 13px/1 var(--font-sans)', textDecoration: 'underline', cursor: 'pointer', padding: 6 }}>I’m here to work out — check in as a member</button> : null}
  </div>;
}

export function CheckinResult({ r, loc, onAgain, onRetry, onClose, onAsMember, onEnd }) {
  if (r.result === 'staff_shift' || r.result === 'staff_not_marked') return <StaffShiftOutcome r={r} loc={loc} onAgain={onAgain} onRetry={onRetry} onClose={onClose} onAsMember={onAsMember} onEnd={onEnd} />;
  const locIssue = LOC_CODES.includes(r.result);
  const ok = OK.includes(r.result);
  const ms = r.membership || {};
  return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', padding: '8px 0' }}>
    <span style={{ width: 76, height: 76, borderRadius: '50%', display: 'grid', placeItems: 'center', background: ok ? 'var(--green-600)' : 'var(--red-600)', color: '#fff', animation: 'dbf-rise var(--dur-slow) var(--ease-spring)' }}><Icon name={ok ? 'check' : 'x'} size={36} /></span>
    <b style={{ font: 'var(--type-h2)', letterSpacing: 'var(--tracking-h2)' }}>{r.result === 'success' ? 'You’re checked in' : r.result === 'duplicate' ? 'Already checked in' : 'Check-in failed'}</b>
    <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{r.gym?.name}{r.result === 'duplicate' && r.previous_at ? ` · at ${fmtTime(r.previous_at)}` : r.at ? ` · ${fmtTime(r.at)}` : ''}</span>
    {r.result === 'success' && r.streak ? <span style={{ font: '600 18px/1.3 var(--font-display)' }}>Day {r.streak} streak</span> : null}
    {ms.plan_name ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{ms.plan_name}{ms.end_date ? ` · valid till ${fmtDate(ms.end_date)}` : ''}{ms.days_left !== undefined && ok ? ` · ${ms.days_left} days left` : ''}</span> : null}
    {!ok && locIssue ? <LocationFix error={loc?.error} code={r.result} onRetry={onRetry || onAgain} />
      : !ok && r.disputed ? <DisputeFix memberId={r.disputed_member_id} onRetry={onRetry || onAgain} />
        : !ok ? <Alert tone="danger" style={{ textAlign: 'left', width: '100%' }}>{r.message}{HELP[r.result] && !r.archived ? <><br />{HELP[r.result]}</> : r.archived ? <><br />Please talk to the front desk.</> : null}</Alert> : null}
    {r.due_paise > 0 ? <Alert tone="warning" style={{ textAlign: 'left', width: '100%' }}>You have ₹{(r.due_paise / 100).toLocaleString('en-IN')} due. Pay from the Payments tab.</Alert> : null}
    <div style={{ display: 'flex', gap: 8, width: '100%', marginTop: 6 }}>
      {onAgain && !ok && !locIssue && !r.disputed ? <Button fullWidth icon="qr-code" onClick={onAgain}>Scan again</Button> : null}
      {onClose ? <Button fullWidth variant={ok ? 'primary' : 'secondary'} onClick={onClose}>Done</Button> : ok ? null : <Link to="/member" style={{ flex: 1, textDecoration: 'none' }}><Button fullWidth variant="secondary">Open my pass</Button></Link>}
    </div>
  </div>;
}

/** Page opened by the phone camera: https://dumbbel.fit/checkin?g=…&t=…
 * Staff of this gym (signed in to the dashboard on this phone) get their shift marked instead of a member check-in. */
export function SelfCheckinPage() {
  useIosLook();
  const g = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('g') : null;
  const [staffApi, setStaffApi] = useState(undefined); // undefined = checking, null = not staff here
  const [asMember, setAsMember] = useState(false);
  useEffect(() => {
    if (!g || !loadSession('admin')) { setStaffApi(null); return; }
    const c = createClient('admin');
    c.get(`/v1/gyms/${g}/staff/me/shift`).then(() => setStaffApi(c)).catch(() => setStaffApi(null));
  }, [g]);
  if (staffApi === undefined) return <CheckinShell><div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}><Spinner size={28} /></div></CheckinShell>;
  if (staffApi && !asMember) return <StaffCheckinPage api={staffApi} gymId={g} onMember={() => setAsMember(true)} />;
  return <MemberCheckinPage />;
}

const CheckinShell = ({ children }) => <div style={{ minHeight: '100dvh', background: '#F2F2F7', display: 'flex', flexDirection: 'column' }}>
  <header style={{ height: 60, display: 'flex', alignItems: 'center', padding: '0 16px', background: '#fff', borderBottom: '1px solid var(--border-subtle)' }}><Wordmark size={17} /></header>
  <main style={{ flex: 1, display: 'grid', placeItems: 'center', padding: 16 }}><div style={{ width: '100%', maxWidth: 420, background: '#fff', borderRadius: 22, padding: 24 }}>{children}</div></main>
</div>;

/** Camera sheet used by "Scan again" on the /checkin page: opens the camera and hands back the QR text it reads. */
function ScanSheet({ onText, onClose }) {
  const [camErr, setCamErr] = useState(null);
  const [retry, setRetry] = useState(0);
  const done = useRef(false);
  const cb = useRef(onText); cb.current = onText;
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;
  useEffect(() => {
    let stopped = false; let sc = null;
    setCamErr(null);
    (async () => {
      try {
        sc = await startScanner('dbf-page-reader', (t) => { if (done.current) return; done.current = true; stopScanner(sc).then(() => cb.current(t)); });
        if (stopped) stopScanner(sc);
      } catch (e) { if (!stopped) setCamErr(camMessage(e)); }
    })();
    return () => { stopped = true; stopScanner(sc); };
  }, [retry]);
  const body = <ScanViewfinder id="dbf-page-reader" dark={false} camErr={camErr} onRetry={() => setRetry((n) => n + 1)} />;
  return mobile ? <BottomSheet open onClose={onClose} title="Scan the gym QR">{body}</BottomSheet> : <Modal open onClose={onClose} title="Scan the gym QR">{body}</Modal>;
}

function AlreadyScanned({ onDashboard, onScan }) {
  return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', padding: '8px 0' }}>
    <span style={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--grey-100)' }}><Icon name="check" size={30} /></span>
    <b style={{ font: 'var(--type-h3)' }}>Already scanned</b>
    <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>You scanned this QR a few minutes ago, so nothing was changed.</span>
    {onDashboard ? <Button fullWidth icon="layout-grid" onClick={onDashboard}>Go to my dashboard</Button> : null}
    <Button fullWidth variant="secondary" icon="qr-code" onClick={onScan}>Scan again</Button>
  </div>;
}

function StaffCheckinPage({ api, gymId, onMember }) {
  const [st, setSt] = useState({ phase: 'working' });
  const [scanning, setScanning] = useState(false);
  const code = useRef(typeof window !== 'undefined' ? window.location.href : '');
  const ran = useRef(false);
  const toDash = useCallback(() => { localStorage.setItem('dumbbel.admin.gym', gymId); window.location.replace('/admin'); }, [gymId]);
  const run = useCallback(async (end = true) => { setSt({ phase: 'working' }); const res = await staffScan(api, gymId, code.current, { end }); markScanned(); setSt({ phase: 'done', res }); }, [api, gymId]);
  const scanned = (t) => { setScanning(false); code.current = t; run(); };
  useEffect(() => { if (!ran.current) { ran.current = true; if (recentlyScanned()) setSt({ phase: 'again' }); else run(); } }, [run]);
  useEffect(() => { if (!st.res?.r) return undefined; const t = setTimeout(toDash, 2500); return () => clearTimeout(t); }, [st.res, toDash]);
  return <CheckinShell>
    {st.phase === 'again' ? <AlreadyScanned onDashboard={toDash} onScan={() => setScanning(true)} />
      : st.phase !== 'done' ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 24 }}><Spinner size={28} /><b>Marking your attendance…</b></div>
      : <StaffScanResult res={st.res} onAgain={() => setScanning(true)} onRetry={() => run()} onDashboard={toDash} onEnd={() => run(true)} />}
    {scanning ? <ScanSheet onText={scanned} onClose={() => setScanning(false)} /> : null}
    <button type="button" onClick={onMember} style={{ display: 'block', margin: '14px auto 0', border: 'none', background: 'none', color: 'var(--grey-500)', font: '500 13px/1 var(--font-sans)', textDecoration: 'underline', cursor: 'pointer' }}>I’m here to work out — check in as a member</button>
  </CheckinShell>;
}

/** After a good check-in from the camera link: the workout banner, then Home by itself. */
function GoHome({ badges }) {
  const [left, setLeft] = useState(badges ? 9 : 7);
  useEffect(() => {
    const t = setInterval(() => setLeft((n) => { if (n <= 1) { clearInterval(t); window.location.replace('/member'); return 0; } return n - 1; }), 1000);
    return () => clearInterval(t);
  }, []);
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
    <WorkoutPromo compact onOpen={() => window.location.replace('/member/workout')} />
    <Button fullWidth size="lg" onClick={() => window.location.replace('/member')}>Go to Home</Button>
    {left > 0 ? <span style={{ textAlign: 'center', font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Taking you to Home in {left}s</span> : null}
  </div>;
}

function MemberCheckinPage() {
  const { isAuthed, api } = useAuth();
  const [st, setSt] = useState({ phase: 'idle' });
  const [scanning, setScanning] = useState(false);
  const ran = useRef(false);
  const code = useRef(typeof window !== 'undefined' ? window.location.href : '');
  const run = useCallback(async (asMember = false, end = true) => {
    setSt({ phase: 'working' });
    const res = await checkInWithCode(api, code.current, { asMember, end });
    if (res.r?.result?.startsWith('staff')) markScanned();
    setSt({ phase: 'done', ...res });
  }, [api]);
  const scanned = (t) => { setScanning(false); code.current = t; run(); };
  useEffect(() => { if (isAuthed && !ran.current) { ran.current = true; if (recentlyScanned()) setSt({ phase: 'again' }); else run(); } }, [isAuthed, run]);

  if (!isAuthed) return <MemberLogin heading="Check in" sub="Log in with your phone number. Members are checked in; staff get their shift marked." />;
  return <div style={{ minHeight: '100dvh', background: '#F2F2F7', display: 'flex', flexDirection: 'column' }}>
    <header style={{ height: 60, display: 'flex', alignItems: 'center', padding: '0 16px', background: '#fff', borderBottom: '1px solid var(--border-subtle)' }}><Link to="/member" style={{ textDecoration: 'none' }}><Wordmark size={17} /></Link></header>
    <main style={{ flex: 1, display: 'grid', placeItems: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 420, background: '#fff', borderRadius: 22, padding: 24 }}>
        {st.phase === 'again' ? <AlreadyScanned onDashboard={() => openStaffDashboard(api)} onScan={() => setScanning(true)} />
          : st.phase !== 'done' ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 24 }}><Spinner size={28} /><b>Checking you in…</b></div>
          : st.error ? <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}><Alert tone="danger">{st.error.code === 'INVALID_QR' ? 'This isn’t a DUMBBEL gym QR.' : st.error.message || 'Couldn’t check in. Check your internet and try again.'}</Alert><div style={{ display: 'flex', gap: 8 }}><Button fullWidth onClick={() => run()}>Try again</Button><Button fullWidth variant="secondary" icon="qr-code" onClick={() => setScanning(true)}>Scan again</Button></div></div>
            : <CheckinResult r={st.r} loc={st.loc} onAgain={() => setScanning(true)} onRetry={() => run()} onAsMember={() => run(true)} onEnd={() => run(false, true)} onClose={st.r?.result?.startsWith('staff') ? () => { window.location.replace('/member'); } : undefined} />}
        {st.phase === 'done' && !st.error && OK.includes(st.r?.result) ? <GoHome badges={st.r.new_badges?.length} /> : null}
      </div>
    </main>
    {scanning ? <ScanSheet onText={scanned} onClose={() => setScanning(false)} /> : null}
  </div>;
}

/** In-app scanner for the gym QR. */
export function ScanGymQr({ onClose, onDone }) {
  const { api } = useAuth();
  const [st, setSt] = useState({ phase: 'scan' });
  const [camErr, setCamErr] = useState(null);
  const scanner = useRef(null);
  const busy = useRef(false);
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;

  const handle = useCallback(async (text) => {
    if (busy.current) return;
    busy.current = true;
    const s = scanner.current; scanner.current = null;
    await stopScanner(s);
    setSt({ phase: 'working' });
    const res = await checkInWithCode(api, text);
    setSt({ phase: 'done', code: text, ...res });
  }, [api]);

  const [retry, setRetry] = useState(0);
  const handleRef = useRef(handle); handleRef.current = handle;
  useEffect(() => {
    if (st.phase !== 'scan') return undefined;
    let stopped = false;
    busy.current = false; setCamErr(null);
    (async () => {
      try { const s = await startScanner('dbf-gym-reader', (t) => handleRef.current(t)); if (stopped) { stopScanner(s); return; } scanner.current = s; }
      catch (e) { if (!stopped) setCamErr(camMessage(e)); }
    })();
    return () => { stopped = true; const s = scanner.current; scanner.current = null; stopScanner(s); };
  }, [st.phase, retry]);

  const finish = () => { if (st.r && OK.includes(st.r.result)) onDone?.(); else onClose(); };
  const body = st.phase === 'scan' ? <ScanViewfinder id="dbf-gym-reader" dark={false} camErr={camErr} onRetry={() => setRetry((n) => n + 1)} />
    : st.phase === 'working' ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 32 }}><Spinner size={28} /><b>Checking you in…</b></div>
    : st.error ? <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}><Alert tone="danger">{st.error.code === 'INVALID_QR' ? 'That isn’t a DUMBBEL gym QR. Scan the one at your gym’s entrance.' : st.error.message}</Alert><Button fullWidth onClick={() => setSt({ phase: 'scan' })}>Scan again</Button></div>
      : <CheckinResult r={st.r} loc={st.loc} onAgain={() => setSt({ phase: 'scan' })} onClose={finish}
        onRetry={st.code ? async () => { setSt({ phase: 'working' }); const res = await checkInWithCode(api, st.code); setSt({ phase: 'done', code: st.code, ...res }); } : undefined}
        onAsMember={st.code ? async () => { setSt({ phase: 'working' }); const res = await checkInWithCode(api, st.code, { asMember: true }); setSt({ phase: 'done', code: st.code, ...res }); } : undefined} />;
  return mobile ? <BottomSheet open onClose={finish} title="Scan the gym QR">{body}</BottomSheet> : <Modal open onClose={finish} title="Scan the gym QR">{body}</Modal>;
}
