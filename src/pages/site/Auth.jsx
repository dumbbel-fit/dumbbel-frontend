// Sign in, register, pending and help — ported from the Claude Design "website" UI kit (Auth.jsx), wired to the real API.
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { getConfig, sendOtp, staffGyms, useAuth, verifyOtp } from '../../lib/auth';
import { phoneIn } from '../../lib/format';
import { loadSession, saveSession } from '../../lib/api';
import { GymPhotos, MIN_PHOTOS } from '../admin/GymPhotos';
import { SiteLayout, useSiteGo } from './Home';

const { Button, Icon, PhoneInput, OTPInput, ResendTimer, Input, Select, FileUpload, Alert, Spinner, Wordmark, Checkbox, Badge } = DS;

export function AuthShell({ children, label }) {
  const go = useSiteGo();
  return <div data-screen-label={label} style={{ minHeight: 'calc(100vh - var(--nav-h))', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 'clamp(40px,8vh,96px) var(--gutter) 48px' }}>
    <div style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 28 }}>{children}</div>
    <div style={{ marginTop: 'auto', paddingTop: 48, font: 'var(--type-caption)', color: 'var(--grey-500)', textAlign: 'center' }}>Protected by OTP verification. <a href="/help" onClick={(e) => { e.preventDefault(); go('help'); }} style={{ color: 'var(--grey-700)' }}>Need help signing in?</a></div>
  </div>;
}

const authTitle = { margin: 0, font: '600 clamp(30px,4vw,40px)/1.1 var(--font-display)', letterSpacing: '-0.015em', textWrap: 'balance' };
const authSub = { margin: '10px 0 0', font: 'var(--type-body)', color: 'var(--grey-600)', textWrap: 'pretty' };
const iconTile = { width: 52, height: 52, borderRadius: 14, background: 'var(--grey-100)', display: 'flex', alignItems: 'center', justifyContent: 'center' };
const fmtPhone = (p) => (p.length > 5 ? p.slice(0, 5) + ' ' + p.slice(5) : p);

function phoneError(phone) {
  if (phone.length !== 10) return 'Enter a 10-digit mobile number.';
  if (!/^[6-9]/.test(phone)) return 'Indian mobile numbers start with 6, 7, 8 or 9.';
  return null;
}

/** Shared phone → OTP hook used by sign-in and register. */
function useOtp(app) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState(null); // string | 'invalid' | 'expired' | 'locked' | Error-like
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [checkbox, setCheckbox] = useState(false);
  const handle = useRef(null);
  const rc = useRef(null);
  const send = async () => {
    const pe = phoneError(phone);
    if (pe) { setErr(pe); return false; }
    setErr(null); setBusy(true); setCheckbox(false);
    try { handle.current = await sendOtp(app, phoneIn(phone), rc.current, () => setCheckbox(true)); setSent(true); setOtp(''); return true; } catch (e) { setErr(e.message); return false; } finally { setBusy(false); setCheckbox(false); }
  };
  const verify = async (code) => {
    setBusy(true);
    try { const r = await verifyOtp(handle.current, code); setErr(null); return r; } catch (e) {
      if (e.code === 'OTP_INVALID' || e.code === 'INVALID_OTP') { const t = tries + 1; setTries(t); setErr(t >= 5 ? 'locked' : 'invalid'); }
      else if (e.code === 'OTP_EXPIRED') setErr('expired');
      else if (e.code === 'OTP_LOCKED' || e.code === 'PHONE_LOCKED' || e.status === 429) setErr('locked');
      else throw e;
      return null;
    } finally { setBusy(false); }
  };
  const recaptcha = <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>{checkbox ? <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Quick check — tick the box to get your code.</span> : null}<div ref={rc} /></div>;
  return { phone, setPhone, otp, setOtp, err, setErr, tries, busy, sent, setSent, send, verify, recaptcha };
}

function OtpBlock({ o, onComplete }) {
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    <OTPInput value={o.otp} autoFocus disabled={o.err === 'locked'} state={o.err === 'invalid' || o.err === 'expired' ? 'error' : 'default'}
      onChange={(v) => { o.setOtp(v); if (o.err && o.err !== 'locked') o.setErr(null); if (v.length === 6) onComplete(v); }} style={{ justifyContent: 'space-between' }} />
    {o.err === 'invalid' ? <span style={{ font: 'var(--type-body-s)', color: 'var(--status-danger)' }}>That code isn’t right. Check the SMS and try again.</span> : null}
    {o.err === 'expired' ? <span style={{ font: 'var(--type-body-s)', color: 'var(--status-danger)' }}>This code has expired. Request a new one below.</span> : null}
    {o.err === 'locked' ? <Alert tone="danger" title="Too many attempts">For your security, sign-in for this number is paused for 15 minutes.</Alert> : null}
    {o.err && !['invalid', 'expired', 'locked'].includes(o.err) ? <Alert tone="danger">{String(o.err)}</Alert> : null}
    {o.busy ? <Spinner size={16} label="Verifying" /> : o.err !== 'locked' ? <ResendTimer seconds={30} onResend={() => { o.setOtp(''); o.setErr(null); o.send(); }} /> : null}
    {o.recaptcha}
  </div>;
}

// ------------------------------------------------------------------ Gym sign-in
export function GymLogin() {
  const { completeLogin } = useAuth();
  const go = useSiteGo();
  const o = useOtp('admin');
  const [step, setStep] = useState('phone');
  const [res, setRes] = useState(null);
  const [gym, setGym] = useState(null);
  const [support, setSupport] = useState('+914048552210');
  useEffect(() => { getConfig().then((c) => c?.support_phone && setSupport(c.support_phone)); }, []);
  const fmt = fmtPhone(o.phone);

  const send = async () => { if (await o.send()) setStep('otp'); };
  const verify = async (v) => {
    try {
      const r = await o.verify(v);
      if (!r) return;
      const gyms = staffGyms(null, r);
      if (gyms.length === 1 && gyms[0].status === 'suspended') { setStep('suspended'); return; }
      if (gyms.length > 1) { setRes(r); setGym(gyms[0].id); setStep('branch'); return; }
      if (gyms[0]?.id) try { localStorage.setItem('dumbbel.admin.gym', gyms[0].id); } catch { /* */ }
      completeLogin(r);
    } catch (e) {
      if (e.code === 'NOT_GYM_STAFF') { setStep('notfound'); return; }
      if (e.code === 'GYM_SUSPENDED' || e.code === 'ACCOUNT_SUSPENDED') { setStep('suspended'); return; }
      o.setErr(e.message);
    }
  };
  const reset = () => { setStep('phone'); o.setPhone(''); o.setOtp(''); o.setErr(null); };

  let body;
  if (step === 'suspended') body = <AuthShell label="Gym Login / Suspended">
    <span style={iconTile}><Icon name="ban" size={24} /></span>
    <div><h1 style={authTitle}>This gym account is suspended.</h1><p style={authSub}>Access for +91 {fmt} has been paused. Your member data is safe and nothing has been deleted.</p></div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><Button size="xl" shape="pill" fullWidth onClick={() => { window.location.href = `tel:${support}`; }}>Contact DUMBBEL.fit support</Button><Button size="xl" shape="pill" variant="ghost" fullWidth onClick={reset}>Use a different number</Button></div>
  </AuthShell>;
  else if (step === 'notfound') body = <AuthShell label="Gym Login / Not registered">
    <span style={iconTile}><Icon name="user-search" size={24} /></span>
    <div><h1 style={authTitle}>No gym is linked to this number.</h1><p style={authSub}>+91 {fmt} isn’t registered as a gym owner or staff member. If you’re staff, ask your owner to add this number in Staff & Roles, then log in again.</p></div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><Button size="xl" shape="pill" fullWidth onClick={() => go('register')}>Register a new gym</Button><Button size="xl" shape="pill" variant="ghost" fullWidth onClick={reset}>Try another number</Button></div>
  </AuthShell>;
  else if (step === 'branch') {
    const gyms = staffGyms(null, res);
    const who = res?.user?.name || res?.name;
    body = <AuthShell label="Gym Login / Choose gym">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--green-700)', font: '500 14px/1 var(--font-sans)' }}><Icon name="circle-check" size={18} />Verified{who ? ` as ${who}` : ''}</div>
      <div><h1 style={authTitle}>Choose a gym</h1><p style={authSub}>You have access to {gyms.length} gyms. Pick where to start — you can switch any time from the top bar.</p></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {gyms.map((b) => <button key={b.id} type="button" onClick={() => setGym(b.id)} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', borderRadius: 16, border: '1px solid ' + (gym === b.id ? 'var(--grey-900)' : 'var(--grey-200)'), boxShadow: gym === b.id ? '0 0 0 1px var(--grey-900)' : 'none', background: '#fff', cursor: 'pointer', textAlign: 'left' }}>
          <Icon name="map-pin" size={18} color="var(--grey-500)" />
          <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}><span style={{ font: '600 15px/1.2 var(--font-sans)' }}>{b.name}</span><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>{b.role === 'owner' ? 'Owner' : 'Staff'}{b.status && b.status !== 'active' ? ` · ${b.status}` : ''}</span></span>
          {gym === b.id ? <Icon name="check" size={18} /> : null}
        </button>)}
      </div>
      <Button size="xl" shape="pill" fullWidth onClick={() => { try { localStorage.setItem('dumbbel.admin.gym', gym); } catch { /* */ } completeLogin(res); }}>Open dashboard</Button>
    </AuthShell>;
  } else if (step === 'otp') body = <AuthShell label="Gym Login / OTP">
    <button type="button" onClick={() => { setStep('phone'); o.setOtp(''); o.setErr(null); }} style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', padding: 0, cursor: 'pointer', font: '500 14px/1 var(--font-sans)', color: 'var(--grey-600)' }}><Icon name="chevron-left" size={16} />Change number</button>
    <div><h1 style={authTitle}>Enter the code.</h1><p style={authSub}>We sent a 6-digit code by SMS to <span style={{ color: 'var(--grey-900)', fontWeight: 500 }}>+91 {fmt}</span>.</p></div>
    <OtpBlock o={o} onComplete={verify} />
  </AuthShell>;
  else body = <AuthShell label="Gym Login / Phone">
    <div><Wordmark size={16} /><h1 style={{ ...authTitle, marginTop: 28 }}>Sign in to your gym.</h1><p style={authSub}>Use the mobile number registered with your gym. Owners and staff sign in here.</p></div>
    <form onSubmit={(e) => { e.preventDefault(); send(); }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <PhoneInput value={o.phone} onChange={(v) => { o.setPhone(v); o.setErr(null); }} error={typeof o.err === 'string' ? o.err : undefined} autoFocus size="xl" />
      {o.recaptcha}
      <Button type="submit" size="xl" shape="pill" fullWidth loading={o.busy} disabled={o.phone.length < 10}>Send OTP</Button>
    </form>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>New to DUMBBEL.fit?<a href="/register" onClick={(e) => { e.preventDefault(); go('register'); }} style={{ fontWeight: 500 }}>Register your gym</a></div>
  </AuthShell>;

  return <SiteLayout>{body}</SiteLayout>;
}

// ------------------------------------------------------------------ Register
function Steps({ i, labels }) {
  return <div style={{ display: 'flex', gap: 6 }}>{labels.map((l, k) => <div key={l} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ height: 3, borderRadius: 2, background: k <= i ? 'var(--grey-900)' : 'var(--grey-200)', transition: 'background var(--dur-base)' }}></span><span style={{ font: '500 12px/1 var(--font-sans)', color: k <= i ? 'var(--grey-900)' : 'var(--grey-400)' }}>{l}</span></div>)}</div>;
}

const CITIES = { Hyderabad: 'Telangana', Secunderabad: 'Telangana', Warangal: 'Telangana', Vijayawada: 'Andhra Pradesh', Visakhapatnam: 'Andhra Pradesh', Bengaluru: 'Karnataka', Chennai: 'Tamil Nadu', Mumbai: 'Maharashtra', Pune: 'Maharashtra', Delhi: 'Delhi', Gurugram: 'Haryana', Noida: 'Uttar Pradesh', Kolkata: 'West Bengal', Ahmedabad: 'Gujarat', Jaipur: 'Rajasthan', Kochi: 'Kerala', Other: null };
const REG_GYM = 'dumbbel.register.gym';
const saveRegGym = (id) => { try { if (id) localStorage.setItem(REG_GYM, id); else localStorage.removeItem(REG_GYM); } catch { /* */ } };
// Gyms this person owns, from /me. A gym id remembered in the browser is only used if it is one of these
// (it can be left over from another number, an earlier attempt, or a gym that was deleted).
const ownedIds = (me, session) => staffGyms(me, session).filter((g) => g.role === 'owner').map((g) => g.id);
const isLive = (g) => g.status === 'active' || g.status === 'approved';

/** Owner/staff already signed in with an approved gym → straight to the dashboard (hands the session to the admin app). */
export function openDashboard(webSession) {
  if (webSession && !loadSession('admin')) saveSession('admin', webSession);
  window.location.assign('/admin');
}
function liveDashboardSession(me, session, isAuthed) {
  if (isAuthed && staffGyms(me, session).some(isLive)) return session;
  const admin = loadSession('admin');
  if (admin && staffGyms(null, admin).some(isLive)) return admin;
  return null;
}

export function Register() {
  const { api, isAuthed, completeLogin, me, session, reloadMe } = useAuth();
  const nav = useNavigate();
  const o = useOtp('web');
  const [created, setCreated] = useState(null);  // made in this visit: trusted before /me catches up
  const [gymId, setGymId] = useState(() => { try { return localStorage.getItem(REG_GYM); } catch { return null; } });
  const [i, setI] = useState(() => (isAuthed ? 1 : 0));
  const [f, setF] = useState({ gym: '', owner: '', email: '', city: 'Hyderabad', pincode: '', address: '', area: '' });
  const [docType, setDocType] = useState('gst_certificate');
  const [docs, setDocs] = useState({ biz: null, id: null });
  const [agree, setAgree] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [photoCount, setPhotoCount] = useState(0);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));

  // Bug fix: an already signed-in owner whose gym is approved should never see registration again.
  const live = liveDashboardSession(me, session, isAuthed);
  useEffect(() => { if (live) openDashboard(isAuthed ? session : null); }, [live]); // eslint-disable-line react-hooks/exhaustive-deps

  const owned = me ? ownedIds(me, session) : [];
  const gymOk = !!(isAuthed && me && gymId && (gymId === created || owned.includes(gymId)));
  useEffect(() => {
    if (!isAuthed || !me) return;
    if (gymId && gymId !== created && !owned.includes(gymId)) {   // stale: not this person's gym
      const next = owned[0] || null;
      setGymId(next); saveRegGym(next);
      if (!next && i >= 2) setI(1);
    } else if (!gymId && owned[0]) { setGymId(owned[0]); saveRegGym(owned[0]); }
    if (!f.owner) setF((s) => ({ ...s, owner: me.name || me.user?.name || '', email: me.email || me.user?.email || '' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthed, me]);
  useEffect(() => { if (gymOk && i < 2) setI(2); }, [gymOk, i]);

  const verify = async (v) => {
    try { const r = await o.verify(v); if (r) { completeLogin(r); setI(1); } } catch (e) { o.setErr(e.message); }
  };
  const createGym = async () => {
    setBusy(true); setErr(null);
    try {
      const body = { name: f.gym.trim(), owner_name: f.owner || null, email: f.email || null, phone: o.phone ? phoneIn(o.phone) : null, address_line: f.address || null, area: f.area || null, city: f.city === 'Other' ? null : f.city, state: CITIES[f.city] || null, pincode: f.pincode || null };
      const g = await api.post('/v1/gyms', body);
      const id = g.id || g.gym?.id || g.gym_id;
      setCreated(id); setGymId(id); saveRegGym(id);
      setI(2);
      reloadMe?.();
    } catch (e) {
      if (e.code === 'ALREADY_OWNER') { const id = e.details?.gym_id || staffGyms(me, session).find((g) => g.role === 'owner')?.id; if (id) { setCreated(id); setGymId(id); saveRegGym(id); setI(2); return; } }
      setErr(e);
    } finally { setBusy(false); }
  };
  const upload = async (slot, type, file) => {
    if (!file) return;
    // Photos are shrunk before upload, so only PDFs (sent as they are) must already be under 5 MB.
    const isPdf = /pdf/.test(file.type || '') || /\.pdf$/i.test(file.name || '');
    if (isPdf ? file.size > 5 * 1024 * 1024 : file.size > 40 * 1024 * 1024) { setDocs((d) => ({ ...d, [slot]: { state: 'error', name: file.name, error: isPdf ? 'PDFs must be 5 MB or smaller. Take a photo of the document instead.' : 'This photo is too large (max 40 MB).' } })); return; }
    setDocs((d) => ({ ...d, [slot]: { state: 'uploading', name: file.name, size: file.size, progress: 40 } }));
    try {
      const key = await api.upload(file, 'gym_document');
      await api.post(`/v1/gyms/${gymId}/documents`, { type, file_key: key });
      setDocs((d) => ({ ...d, [slot]: { state: 'done', name: file.name, size: file.size } }));
    } catch (e) { setDocs((d) => ({ ...d, [slot]: { state: 'error', name: file.name, error: e.message } })); }
  };
  const fu = (slot, type, title, hint) => {
    const d = docs[slot];
    if (d?.state === 'done') return <FileUpload state="done" fileName={d.name} fileSize={`${Math.round(d.size / 1024)} KB`} onRemove={() => setDocs({ ...docs, [slot]: null })} />;
    if (d?.state === 'uploading') return <FileUpload state="uploading" fileName={d.name} progress={d.progress} />;
    if (d?.state === 'error') return <FileUpload state="error" fileName={d.name} error={d.error} onRemove={() => setDocs({ ...docs, [slot]: null })} />;
    return <FileUpload compact title={title} hint={hint} accept="application/pdf,image/jpeg,image/png" onFile={(file) => upload(slot, type, file)} />;
  };
  const L = ['Verify', 'Gym details', 'Photos & documents'];
  const docsDone = docs.biz?.state === 'done' || docs.id?.state === 'done';
  const canSubmit = photoCount >= MIN_PHOTOS && docsDone && agree;
  if (live) return <SiteLayout><AuthShell label="Register / Redirecting"><div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '40px 0' }}><Spinner /><span style={{ font: 'var(--type-body)', color: 'var(--grey-600)' }}>Your gym is already live — opening your dashboard…</span></div></AuthShell></SiteLayout>;

  return <SiteLayout>
    <AuthShell label={'Register / ' + L[i]}>
      <Steps i={i} labels={L} />
      {i === 0 ? <>
        <div><h1 style={authTitle}>Register your gym.</h1><p style={authSub}>Start with the owner’s mobile number. You’ll use it to sign in.</p></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <PhoneInput value={o.phone} onChange={(v) => { o.setPhone(v); o.setErr(null); if (o.sent) o.setSent(false); }} size="xl" autoFocus error={!o.sent && typeof o.err === 'string' ? o.err : undefined} />
          {o.sent ? <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>OTP</span><OtpBlock o={o} onComplete={verify} /></div> : null}
          {o.sent
            ? <Button size="xl" shape="pill" fullWidth loading={o.busy} disabled={o.otp.length < 6} onClick={() => verify(o.otp)}>Verify and continue</Button>
            : <>{o.recaptcha}<Button size="xl" shape="pill" fullWidth loading={o.busy} disabled={o.phone.length < 10} onClick={o.send}>Send OTP</Button></>}
        </div>
      </> : null}
      {i === 1 ? <>
        <div><h1 style={authTitle}>Tell us about your gym.</h1><p style={authSub}>This appears on member passes and receipts. You can change it later.</p></div>
        <form onSubmit={(e) => { e.preventDefault(); createGym(); }} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {err ? <Alert tone="danger">{err.message}</Alert> : null}
          <Input label="Gym name" size="lg" value={f.gym} onChange={set('gym')} placeholder="Iron Republic Fitness" />
          <Input label="Owner name" size="lg" value={f.owner} onChange={set('owner')} />
          <Input label="Business email" size="lg" type="email" value={f.email} onChange={set('email')} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}><Select label="City" size="lg" value={f.city} onChange={set('city')} options={Object.keys(CITIES)} /><Input label="Pincode" size="lg" inputMode="numeric" maxLength={6} value={f.pincode} onChange={(v) => set('pincode')(v.replace(/\D/g, ''))} /></div>
          <Input label="Area / locality" size="lg" value={f.area} onChange={set('area')} placeholder="Kondapur" />
          <Input label="Main branch address" size="lg" value={f.address} onChange={set('address')} />
          <div style={{ display: 'flex', gap: 10 }}><Button size="xl" shape="pill" variant="secondary" onClick={() => setI(0)} disabled={isAuthed}>Back</Button><Button type="submit" size="xl" shape="pill" fullWidth loading={busy} disabled={f.gym.trim().length < 2}>Continue</Button></div>
        </form>
      </> : null}
      {i === 2 ? <>
        <div><h1 style={authTitle}>Show us your gym.</h1><p style={authSub}>Add at least {MIN_PHOTOS} photos and one document. We check every gym before members can see it — usually under 24 hours.</p></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {gymOk ? <GymPhotos api={api} gymId={gymId} onChange={setPhotoCount} /> : null}
          <span style={{ height: 1, background: 'var(--grey-200)', margin: '8px 0' }}></span>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>GST certificate or trade licence</span>
            <DS.SegmentedControl size="sm" value={docType} onChange={setDocType} options={[{ value: 'gst_certificate', label: 'GST' }, { value: 'trade_licence', label: 'Trade licence' }]} /></div>
          {fu('biz', docType, 'Upload document', 'Photo (any size) or PDF up to 5 MB')}
          <span style={{ font: '500 13px/1 var(--font-sans)', marginTop: 6 }}>Owner ID (Aadhaar or PAN)</span>
          {fu('id', 'owner_id', 'Upload ID', 'We only use this to verify ownership')}
          <Checkbox checked={agree} onChange={setAgree} label={<span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>I agree to the Terms of Use and Gym Partner Agreement.</span>} style={{ marginTop: 8 }} />
          {!canSubmit ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>To submit: {[photoCount < MIN_PHOTOS ? `${MIN_PHOTOS - photoCount} more photo${MIN_PHOTOS - photoCount === 1 ? '' : 's'}` : null, !docsDone ? 'one document' : null, !agree ? 'accept the terms' : null].filter(Boolean).join(' · ')}</span> : null}
          <div style={{ display: 'flex', gap: 10, marginTop: 6 }}><Button size="xl" shape="pill" variant="secondary" onClick={() => nav('/register/pending')}>Finish later</Button><Button size="xl" shape="pill" fullWidth disabled={!canSubmit} onClick={() => nav('/register/pending')}>Submit for review</Button></div>
        </div>
      </> : null}
    </AuthShell>
  </SiteLayout>;
}

// ------------------------------------------------------------------ Pending
export function Pending() {
  const { api, isAuthed, session, me } = useAuth();
  const go = useSiteGo();
  const nav = useNavigate();
  const saved = (() => { try { return localStorage.getItem(REG_GYM); } catch { return null; } })();
  const owned = me ? ownedIds(me, session) : null;
  const gymId = owned ? (owned.includes(saved) ? saved : owned[0] || null) : saved;
  const [v, setV] = useState(null);
  const [gym, setGym] = useState(null);
  useEffect(() => {
    if (!isAuthed || !gymId || !owned) return;
    if (gymId !== saved) saveRegGym(gymId);
    api.get(`/v1/gyms/${gymId}/verification`).then(setV).catch(() => {});
    api.get(`/v1/gyms/${gymId}`).then((g) => setGym(g.gym || g)).catch(() => {});
  }, [api, isAuthed, gymId, !!owned]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!isAuthed || (owned && !gymId)) return <Navigate to="/register" replace />;
  const docs = v?.documents || [];
  const nPhotos = v?.photos?.length ?? gym?.photos?.length ?? 0;
  const needPhotos = v?.photos_required || MIN_PHOTOS;
  const status = v?.status || gym?.status || 'pending';
  const approved = status === 'active' || status === 'approved';
  const rejected = status === 'rejected';
  const T = [
    ['Account created', gym?.created_at ? new Date(gym.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Done', 'done'],
    ['Gym photos', nPhotos >= needPhotos ? `${nPhotos} photos` : `${nPhotos} / ${needPhotos} — add ${needPhotos - nPhotos} more to be approved`, nPhotos >= needPhotos ? 'done' : 'now'],
    ['Documents received', docs.length ? `${docs.length} document${docs.length > 1 ? 's' : ''}` : 'Upload from Gym Profile → Verification', docs.length ? 'done' : 'now'],
    ['Verification in progress', rejected ? (v?.rejection_reason || v?.reason || 'Rejected — see SMS for details') : approved ? 'Approved' : 'Usually under 24 hours', approved ? 'done' : docs.length && nPhotos >= needPhotos ? 'now' : 'next'],
    ['Dashboard unlocked', approved ? 'QR check-ins are live' : 'We’ll notify you in the app when it’s done', approved ? 'done' : 'next'],
  ];
  return <SiteLayout>
    <AuthShell label="Register / Pending approval">
      <Badge tone={approved ? 'success' : rejected ? 'danger' : 'warning'} dot style={{ alignSelf: 'flex-start' }}>{approved ? 'Approved' : rejected ? 'Rejected' : 'Pending approval'}</Badge>
      <div><h1 style={authTitle}>{approved ? `${gym?.name || 'Your gym'} is live.` : `We’re reviewing ${gym?.name || 'your gym'}.`}</h1><p style={authSub}>{approved ? 'Everything is unlocked. Sign in to your dashboard to get started.' : 'You can set up plans and import members now. They’ll go live once you’re verified.'}</p></div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {T.map(([t, s, st], k) => <div key={t} style={{ display: 'flex', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ width: 22, height: 22, borderRadius: '50%', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', background: st === 'done' ? 'var(--grey-900)' : '#fff', border: st === 'done' ? 'none' : '1.5px solid ' + (st === 'now' ? 'var(--grey-900)' : 'var(--grey-300)'), color: '#fff' }}>{st === 'done' ? <Icon name="check" size={12} /> : st === 'now' ? <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--grey-900)' }}></span> : null}</span>
            {k < T.length - 1 ? <span style={{ width: 1.5, flex: 1, minHeight: 28, background: st === 'done' ? 'var(--grey-900)' : 'var(--grey-200)' }}></span> : null}
          </div>
          <div style={{ paddingBottom: 22, display: 'flex', flexDirection: 'column', gap: 3 }}><span style={{ font: '500 15px/1.3 var(--font-sans)', color: st === 'next' ? 'var(--grey-400)' : 'var(--grey-900)' }}>{t}</span><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>{s}</span></div>
        </div>)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{!approved && nPhotos < needPhotos ? <Button size="xl" shape="pill" fullWidth icon="image-plus" onClick={() => nav('/register')}>Add gym photos</Button> : null}
        <Button size="xl" shape="pill" fullWidth variant={!approved && nPhotos < needPhotos ? 'secondary' : 'primary'} onClick={() => openDashboard(session)}>{approved ? 'Open dashboard' : 'Set up while you wait'}</Button><Button size="xl" shape="pill" variant="ghost" fullWidth onClick={() => go('home')}>Back to website</Button></div>
    </AuthShell>
  </SiteLayout>;
}

// ------------------------------------------------------------------ Help
export function Help() {
  const go = useSiteGo();
  const [support, setSupport] = useState('+914048552210');
  useEffect(() => { getConfig().then((c) => c?.support_phone && setSupport(c.support_phone)); }, []);
  const pretty = support.replace(/^\+91(\d{2})(\d{4})(\d{4})$/, '+91 $1 $2 $3');
  return <SiteLayout>
    <AuthShell label="Gym Login / Help">
      <div><h1 style={authTitle}>Trouble signing in?</h1><p style={authSub}>Pick what’s going on and we’ll point you to the fastest fix.</p></div>
      <div style={{ display: 'flex', flexDirection: 'column', border: '1px solid var(--border-default)', borderRadius: 18, overflow: 'hidden' }}>
        {[['smartphone', 'I changed my mobile number', 'Verify your old number’s owner ID and we’ll move the account.'], ['message-square-off', 'I’m not receiving the OTP', 'Check DND settings, then wait 60 seconds and resend.'], ['user-plus', 'I’m staff and can’t sign in', 'Your owner needs to add your number in Staff & Roles. Then log in again with that number.'], ['lock', 'My number is locked', 'Locks lift after 15 minutes. Contact us if it persists.']].map(([ic, t, d], k) => <div key={t} style={{ display: 'flex', gap: 14, padding: 18, borderTop: k ? '1px solid var(--border-subtle)' : 'none' }}><Icon name={ic} size={18} style={{ marginTop: 2 }} /><span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ font: '500 15px/1.3 var(--font-sans)' }}>{t}</span><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{d}</span></span></div>)}
      </div>
      <Button size="xl" shape="pill" variant="outline" fullWidth icon="phone" onClick={() => { window.location.href = `tel:${support}`; }}>Call support · {pretty}</Button>
      <Button size="lg" variant="link" onClick={() => go('login')}>Back to sign in</Button>
    </AuthShell>
  </SiteLayout>;
}

// ------------------------------------------------------------------ Member sign-in (same flow, member app)
export function MemberLogin({ heading = 'Your gym, in your pocket.', sub = 'Log in with the mobile number your gym has on file. Your membership is already waiting.' }) {
  const { completeLogin } = useAuth();
  const go = useSiteGo();
  const o = useOtp('member');
  const [step, setStep] = useState('phone');
  const fmt = fmtPhone(o.phone);
  const send = async () => { if (await o.send()) setStep('otp'); };
  const verify = async (v) => { try { const r = await o.verify(v); if (r) completeLogin(r); } catch (e) { o.setErr(e.message); } };
  return <SiteLayout>
    {step === 'otp' ? <AuthShell label="Member Login / OTP">
      <button type="button" onClick={() => { setStep('phone'); o.setOtp(''); o.setErr(null); }} style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', padding: 0, cursor: 'pointer', font: '500 14px/1 var(--font-sans)', color: 'var(--grey-600)' }}><Icon name="chevron-left" size={16} />Change number</button>
      <div><h1 style={authTitle}>Enter the code.</h1><p style={authSub}>We sent a 6-digit code by SMS to <span style={{ color: 'var(--grey-900)', fontWeight: 500 }}>+91 {fmt}</span>.</p></div>
      <OtpBlock o={o} onComplete={verify} />
    </AuthShell> : <AuthShell label="Member Login / Phone">
      <div><Wordmark size={16} /><h1 style={{ ...authTitle, marginTop: 28 }}>{heading}</h1><p style={authSub}>{sub}</p></div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <PhoneInput value={o.phone} onChange={(v) => { o.setPhone(v); o.setErr(null); }} error={typeof o.err === 'string' ? o.err : undefined} autoFocus size="xl" />
        {o.recaptcha}
        <Button type="submit" size="xl" shape="pill" fullWidth loading={o.busy} disabled={o.phone.length < 10}>Send OTP</Button>
      </form>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Own a gym?<a href="/admin" onClick={(e) => { e.preventDefault(); go('login'); }} style={{ fontWeight: 500 }}>Gym login</a></div>
    </AuthShell>}
  </SiteLayout>;
}
