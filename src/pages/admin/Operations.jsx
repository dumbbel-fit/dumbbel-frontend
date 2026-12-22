// Attendance, QR check-ins, import and staff — ported from the design's Operations.jsx, wired to the real API.
import { useCallback, useEffect, useRef, useState } from 'react';
import { startScanner, staffScan, stopScanner } from '../member/SelfCheckin';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { API_BASE, items, uuid } from '../../lib/api';
import { useApi, useInterval } from '../../lib/hooks';
import { ago, fmtDate, fmtDateTime, phoneIn, todayISO, toPaise } from '../../lib/format';
import { useDash } from './AdminApp';
import { MemberSelect } from './Drawers';
import { StaffAtWork } from './StaffWork';
import { Boxed, ErrorAlert, inr, Loading, Muted, notifyError, PageHeader, Panel, useIsMobile, useNotify } from './kit';
import { checkin as normCheckin, dateLabel, dayLabel, hourLabel, member as normMember, phoneFmt, roleLabel, scanState, series, staffName, staffPhone } from './model';

const { StatCard, BarChart, SegmentedControl, DataTable, Badge, Avatar, Button, ProgressBar, MemberCard, LineChart, ScanResult, Alert, Input, Modal, FileUpload, Select, Icon, Tabs, Drawer, PhoneInput, Switch, Menu, IconButton, Checkbox, EmptyState, Spinner, DatePicker } = DS;

// ================================================================ Attendance
export function Attendance() {
  const { api } = useAuth();
  const { gymId, refresh } = useDash();
  const nav = useNavigate();
  const [r, setR] = useState(() => ({ week: 'Week', month: 'Month' }[new URLSearchParams(window.location.search).get('view')] || 'Today'));
  const range = r.toLowerCase();
  const st = useApi(() => api.get(`/v1/gyms/${gymId}/checkins/stats`, { range }), [gymId, range, refresh]);
  const feed = useApi(() => api.get(`/v1/gyms/${gymId}/checkins`, { date: todayISO(), limit: 50 }), [gymId, refresh]);
  const away = useApi(() => api.get(`/v1/gyms/${gymId}/members`, { status: 'away', sort: 'last_visit', limit: 6 }), [gymId, refresh]);
  const links = useApi(() => api.get(`/v1/gyms/${gymId}/reminders`, { type: 'away' }), [gymId]);
  useInterval(() => { feed.reload(true); }, 10000, r === 'Today');
  const s = st.data || {};
  const tot = s.totals || {};
  const total = s.total ?? tot.total ?? tot.success;
  const denied = s.denied ?? tot.denied;
  const uniq = s.unique_members ?? tot.unique;
  const peak = s.peak_hour ?? s.peak?.hour;
  const hours = series(s.by_hour, hourLabel);
  const days = series(s.by_day, range === 'week' ? dayLabel : dateLabel);
  const busiest = days.reduce((b, x) => (x.value > (b?.value || 0) ? x : b), null);
  const rows = items(feed.data).map(normCheckin);
  const byRes = s.by_result || s.results || null;
  const resRows = byRes ? (Array.isArray(byRes) ? byRes.map((x) => [x.result || x.key, x.count]) : Object.entries(byRes)) : Object.entries(rows.reduce((a, c) => ({ ...a, [c.result]: (a[c.result] || 0) + 1 }), {}));
  const resMax = Math.max(1, ...resRows.map(([, v]) => Number(v) || 0));
  const linkFor = (id) => items(links.data).concat(links.data?.reminders || []).find((x) => (x.member_id || x.member?.id) === id);
  const avg = days.length ? Math.round(days.reduce((a, x) => a + x.value, 0) / days.length) : null;
  const cards = r === 'Today'
    ? [['Check-ins', total ?? rows.filter((x) => x.ok).length, 'successful today'], ['Unique members', uniq ?? '—', ''], ['Denied', denied ?? rows.filter((x) => !x.ok).length, 'expired, frozen or invalid'], ['Peak hour', peak !== undefined && peak !== null ? `${hourLabel(peak)}–${hourLabel(Number(peak) + 1)}` : '—', '']]
    : r === 'Week' ? [['Check-ins', total ?? '—', 'last 7 days'], ['Unique members', uniq ?? '—', ''], ['Avg. per day', avg ?? '—', ''], ['Busiest day', busiest?.label || '—', busiest ? busiest.value + ' check-ins' : '']]
      : [['Check-ins', total ?? '—', 'this month'], ['Unique members', uniq ?? '—', ''], ['Avg. per day', avg ?? '—', ''], ['Denied', denied ?? '—', '']];

  return <div data-screen-label="Dashboard / Attendance">
    <PageHeader title="Attendance" subtitle="Every QR scan and manual check-in" actions={<SegmentedControl value={r} onChange={setR} options={['Today', 'Week', 'Month']} />} />
    <ErrorAlert error={st.error} onRetry={st.reload} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,150px),1fr))', gap: 12, marginBottom: 16 }}>
      {cards.map(([l, v, h]) => <StatCard key={l} label={l} value={typeof v === 'number' ? v.toLocaleString('en-IN') : v} hint={h || undefined} trend="flat" />)}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16, marginBottom: 16 }}>
      <Panel title={r === 'Today' ? 'Peak hours' : r === 'Week' ? 'Daily check-ins' : 'Daily check-ins · ' + new Date().toLocaleDateString('en-IN', { month: 'long', timeZone: 'Asia/Kolkata' })}>
        {st.loading && !st.data ? <Loading /> : r === 'Today' ? (hours.length ? <BarChart height={200} data={hours} highlightIndex={hours.findIndex((x) => x.label === hourLabel(peak))} format={(v) => v + ' check-ins'} /> : <EmptyState compact icon="clock" title="No check-ins yet today" />)
          : r === 'Week' ? (days.length ? <BarChart height={200} data={days} highlightIndex={days.length - 1} format={(v) => v + ' check-ins'} /> : <EmptyState compact icon="calendar" title="No check-ins this week" />)
            : (days.length ? <LineChart height={200} labels={days.map((x) => x.label)} series={[{ name: 'Check-ins', data: days.map((x) => x.value) }]} /> : <EmptyState compact icon="calendar" title="No check-ins this month" />)}
      </Panel>
      <Panel title={`Scan results · ${r.toLowerCase()}`}><div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingTop: 6 }}>
        {resRows.length ? resRows.map(([k, v]) => <ProgressBar key={k} label={k === 'success' ? 'Checked in' : 'Denied · ' + String(k).replace(/_/g, ' ')} valueLabel={v + ' scans'} value={Number(v) || 0} max={resMax} height={8} tone={k === 'success' ? 'default' : 'warning'} />) : <EmptyState compact icon="scan-line" title="No scans yet" />}
      </div></Panel>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,420px),1fr))', gap: 16 }}>
      <TurnedAway range={range} />
      <ArrivalLog maxHeight={520} />
      <Panel title="Inactive members" pad={0} action={<Button size="sm" variant="ghost" icon="send" onClick={() => nav('/admin/notifications?type=away')}>Nudge all</Button>}>
        <p style={{ margin: '6px 20px 4px', font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>Active plan, no visit in 14+ days.</p>
        <div style={{ padding: '4px 0 8px' }}>{items(away.data).length ? items(away.data).map(normMember).map((m) => { const l = linkFor(m.id); return <MemberCard key={m.id} name={m.name} photo={m.photo} plan={m.plan} lastVisit={m.lastVisitAt ? 'last seen ' + ago(m.lastVisitAt) : 'no visits yet'} onClick={() => nav(`/admin/members/${m.id}`)} trailing={<Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); window.open(l?.whatsapp_url || l?.url || l?.link || `https://wa.me/91${m.phoneRaw}`, '_blank'); }}>Message</Button>} />; }) : <EmptyState compact icon="party-popper" title="Everyone’s showing up" description="No active members have been away 14+ days." />}</div>
      </Panel>
    </div>
  </div>;
}

// ================================================================ QR check-ins
const deviceId = () => { try { let d = localStorage.getItem('dumbbel.device'); if (!d) { d = uuid(); localStorage.setItem('dumbbel.device', d); } return d; } catch { return null; } };
function beep(ok) { try { const c = new (window.AudioContext || window.webkitAudioContext)(); const o = c.createOscillator(); const g = c.createGain(); o.frequency.value = ok ? 880 : 220; g.gain.value = 0.08; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + (ok ? 0.12 : 0.3)); navigator.vibrate?.(ok ? 60 : [80, 60, 80]); } catch { /* */ } }

export function CheckIns() {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const { me } = useAuth();
  const notify = useNotify();
  const nav = useNavigate();
  const [mode, setMode] = useState('camera');
  const [last, setLast] = useState(null);
  const [token, setToken] = useState('');
  const [camErr, setCamErr] = useState(null);
  const [manual, setManual] = useState(false);
  const [paused, setPaused] = useState(false);
  const lock = useRef(false);
  const scanner = useRef(null);
  const [feedRows, setFeedRows] = useState([]);
  const since = useRef(null);
  const feed = useApi(async () => { const d = await api.get(`/v1/gyms/${gymId}/checkins`, { date: todayISO(), limit: 30 }); const l = items(d); setFeedRows(l); since.current = l[0]?.created_at || l[0]?.checked_in_at || new Date().toISOString(); return d; }, [gymId]);
  useInterval(async () => {
    try {
      const d = await api.get(`/v1/gyms/${gymId}/checkins`, { since: since.current, limit: 50 });
      const fresh = items(d);
      if (fresh.length) { setFeedRows((r) => { const ids = new Set(r.map((x) => x.id)); return [...fresh.filter((x) => !ids.has(x.id)), ...r].slice(0, 60); }); since.current = fresh[0].created_at || fresh[0].checked_in_at || since.current; }
    } catch { /* silent */ }
  }, 10000);

  const show = (r, fallbackMember) => {
    const m = r.member || fallbackMember || {};
    const ms = r.membership || {};
    const state = scanState(r.result || 'success');
    setLast({ state, member: { name: m.name || r.member_name || 'Member', plan: ms.plan_name || m.plan_name || '', expiry: fmtDate(ms.end_date || m.end_date), branch: gym?.area || gym?.name || '' }, message: r.message, time: new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }), memberId: m.id || r.member_id });
    beep(state === 'success' || state === 'duplicate');
    setFeedRows((rows) => [{ ...r, id: r.checkin_id || r.id || uuid(), member: m, created_at: new Date().toISOString() }, ...rows]);
  };
  const resumeT = useRef(null);
  const resumeSoon = () => { clearTimeout(resumeT.current); resumeT.current = setTimeout(() => { setPaused(false); lock.current = false; }, 2500); };
  useEffect(() => () => clearTimeout(resumeT.current), []);
  const lastScan = useRef({ text: '', at: 0 });
  const submit = useCallback(async (raw) => {
    if (lock.current) return;
    const text = String(raw).trim();
    // the camera keeps seeing the same code after a scan: ignore it for 30 s so nothing is done twice
    if (mode === 'camera' && text === lastScan.current.text && Date.now() - lastScan.current.at < 30000) return;
    lastScan.current = { text, at: Date.now() };
    lock.current = true;
    let t = text;
    // The gym's own check-in QR (the poster): that's a staff member marking their shift, not a member check-in.
    if (/[?&](g|k|t)=/.test(t) && /checkin/i.test(t)) {
      setPaused(true);
      const res = await staffScan(api, gymId, t);
      const ok = !!res.r;
      const sh = res.r?.shift;
      const mins = sh?.minutes || 0;
      setLast({ staff: true, ok, state: ok ? 'success' : 'invalid', member: { name: me?.name || me?.user?.name || 'You', plan: 'Staff attendance', expiry: '', branch: gym?.area || gym?.name || '' },
        message: ok ? (res.r.action === 'in' ? 'Shift started' : `Shift ended · ${Math.floor(mins / 60)}h ${mins % 60}m`) : res.error?.message || 'Couldn’t mark attendance.',
        time: new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }), memberId: null });
      beep(ok);
      resumeSoon();
      setToken('');
      return;
    }
    try { const u = new URL(t); t = u.searchParams.get('token') || u.searchParams.get('t') || u.pathname.split('/').pop() || t; } catch { /* plain token */ }
    try { const r = await api.post(`/v1/gyms/${gymId}/checkins/scan`, { token: t, device_id: deviceId() }, { idempotent: uuid() }); show(r); setPaused(true); resumeSoon(); }
    catch (e) { if (e.status === 0) { setLast({ state: 'network', member: { name: '—' }, message: 'No connection. Check your internet and scan again.', time: '' }); } else notifyError(notify, e); setTimeout(() => { lock.current = false; }, 1500); }
    setToken('');
  }, [api, gymId, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { clearTimeout(resumeT.current); setPaused(false); lock.current = false; };

  const submitRef = useRef(submit); submitRef.current = submit;
  useEffect(() => {
    if (mode !== 'camera' || paused) return undefined;
    let stopped = false;
    (async () => {
      try {
        const s = await startScanner('dbf-qr-reader', (text) => submitRef.current(text));
        if (stopped) { stopScanner(s); return; }
        scanner.current = s;
        setCamErr(null);
      } catch (e) { if (!stopped) setCamErr(String(e?.message) === 'INSECURE' ? 'The camera only works on the secure site (https://dumbbel.fit).' : /Permission|NotAllowed/i.test(String(e?.name || '') + String(e?.message || e)) ? 'Camera access was blocked. Allow it in your browser (tap the lock icon by the address), or use a USB scanner.' : 'Couldn’t start the camera on this device. Use a USB scanner or manual check-in.'); }
    })();
    return () => { stopped = true; const s = scanner.current; scanner.current = null; stopScanner(s); };
  }, [mode, paused]);

  const rows = feedRows.map(normCheckin);
  return <div data-screen-label="Dashboard / QR Check-ins">
    <PageHeader title="QR check-ins" subtitle="Scan a member’s QR to check them in, or the gym’s QR poster to start / end your own shift." actions={<Button icon="user-check" variant="outline" onClick={() => setManual(true)}>Manual check-in</Button>} />
    {gym?.status === 'pending' ? <Alert tone="warning" title="QR scanning unlocks after verification" style={{ marginBottom: 16 }}>Use manual check-in until your gym is approved.</Alert> : null}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,360px),1fr))', gap: 16 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Panel title="Scanner" action={<SegmentedControl size="sm" value={mode} onChange={(v) => { setMode(v); next(); }} options={[{ value: 'camera', label: 'Camera' }, { value: 'usb', label: 'USB scanner' }]} />}>
          {mode === 'camera' ? <div style={{ position: 'relative', aspectRatio: '4/3', background: 'var(--grey-950)', borderRadius: 'var(--box-r, 14px)', overflow: 'hidden', display: 'grid', placeItems: 'center', color: '#fff' }}>
            {paused ? <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}><span style={{ font: 'var(--type-body-s)', opacity: 0.7 }}>Scanning again in a moment…</span><Button variant="inverse" size="sm" icon="scan-line" onClick={next}>Scan now</Button></div> : <div id="dbf-qr-reader" className="dbf-scan-video" style={{ position: 'absolute', inset: 0 }} />}
            {!paused ? <span style={{ position: 'absolute', inset: '17%', border: '2px solid rgba(255,255,255,.85)', borderRadius: 'var(--box-r, 20px)', pointerEvents: 'none' }} /> : null}
            {camErr && !paused ? <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', background: 'var(--grey-950)', font: 'var(--type-body-s)' }}>{camErr}</div> : null}
          </div> : <form onSubmit={(e) => { e.preventDefault(); lock.current = false; submit(token); }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Input label="Scan or paste code" value={token} onChange={setToken} autoFocus placeholder="Waiting for scanner…" hint="USB / Bluetooth scanners type the code and press Enter." icon="scan-line" />
            <Button type="submit" disabled={!token.trim()} style={{ alignSelf: 'flex-start' }}>Check in</Button>
          </form>}
        </Panel>
        <Panel title="Last scan">
          {last?.staff ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center', padding: '12px 0' }}>
              <span style={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', background: last.ok ? 'var(--green-600, #1E8E52)' : 'var(--red-600, #DC2626)', color: '#fff' }}><Icon name={last.ok ? 'clock' : 'x'} size={30} /></span>
              <b style={{ font: 'var(--type-h2)' }}>{last.ok ? last.message : 'Shift not marked'}</b>
              <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>{last.ok ? `${last.member.name} · staff attendance · ${last.time}` : last.message}</span>
              <Button size="sm" variant="secondary" icon="calendar-check" onClick={() => nav('/admin/my-attendance')}>My attendance</Button>
            </div>
            : last ? <ScanResult state={last.state} member={last.member} message={last.message} time={last.time} onPrimary={mode === 'camera' ? next : undefined} primaryLabel="Scan next" onSecondary={last.memberId ? () => nav(`/admin/members/${last.memberId}`) : undefined} secondaryLabel="Open profile" />
            : <EmptyState compact icon="scan-line" title="Ready to scan" description="Results show here instantly, with a short tone." />}
        </Panel>
      </div>
      <Panel title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green-600)' }} />Live feed</span>} pad={0}>
        <div style={{ padding: '8px 0' }}>{feed.loading && !feed.data ? <Loading /> : rows.length ? rows.map((c, i) => <div key={c.id || i} onClick={() => c.memberId && nav(`/admin/members/${c.memberId}`)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', cursor: c.memberId ? 'pointer' : 'default' }}><Avatar name={c.name} size={36} /><span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 14px/1.2 var(--font-sans)' }}>{c.name}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{[c.plan, c.by].filter(Boolean).join(' · ')}</span></span><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>{c.time}</span>{!c.ok ? <Badge size="sm" tone="danger">Denied</Badge> : null}</div>) : <EmptyState compact icon="clock" title="No check-ins yet today" />}</div>
      </Panel>
    </div>
    <p style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', marginTop: 12 }}>QR codes carry a short-lived signed token — never a phone number or name. Screenshots stop working within 30 seconds.</p>
    {manual ? <ManualCheckin onClose={() => setManual(false)} onResult={(r, m) => { setManual(false); show(r, m); }} /> : null}
  </div>;
}

function ManualCheckin({ onClose, onResult }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const [mem, setMem] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  return <Modal title="Manual check-in" description="For members who can’t show their QR. Logged as a manual check-in with your name." onClose={onClose}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon="user-check" loading={busy} disabled={!mem} onClick={async () => { setBusy(true); try { const r = await api.post(`/v1/gyms/${gymId}/checkins/manual`, { member_id: mem.id, note: note || null }, { idempotent: uuid() }); onResult(r, mem); } catch (e) { notifyError(notify, e); } finally { setBusy(false); } }}>Check in</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}><MemberSelect value={mem} onChange={setMem} /><Input label="Note" placeholder="Forgot phone" value={note} onChange={setNote} /></div>
  </Modal>;
}

// ================================================================ Import members
const IMPORT_FIELDS = [['name', 'Full name'], ['phone', 'Mobile number'], ['email', 'Email'], ['plan', 'Plan'], ['start_date', 'Start date'], ['end_date', 'End date'], ['paid', 'Amount paid'], ['paid_on', 'Paid on (payment date)'], ['dob', 'Date of birth'], ['gender', 'Gender'], ['code', 'Member ID'], ['emergency_contact', 'Emergency contact'], ['notes', 'Notes'], ['pt', 'Personal training (Yes / No)'], ['pt_fee', 'PT fee (₹)'], ['pt_trainer', 'Trainer name']];
const WORKING = ['uploaded', 'queued', 'parsing', 'classifying', 'processing', 'pending'];
const COMMITTING = ['committing', 'importing'];
const DONE = ['committed', 'completed', 'done'];

function FixRow({ row, importId, plans, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const notify = useNotify();
  const v = row.normalized || row.values || row.data || row.raw || row;
  const [f, setF] = useState({ name: v.name || '', phone: String(v.phone?.number || v.phone || '').replace(/\D/g, '').slice(-10), plan_id: v.plan_id || '', start: (v.start_date || '').slice(0, 10), end: (v.end_date || '').slice(0, 10), paid: v.paid_paise != null ? String(v.paid_paise / 100) : '', email: v.email || '' });
  const [busy, setBusy] = useState(false);
  const save = async (skip) => {
    setBusy(true);
    try { await api.patch(`/v1/gyms/${gymId}/imports/${importId}/rows/${row.id}`, skip ? { skip: true } : { name: f.name || null, phone: f.phone ? phoneIn(f.phone) : null, email: f.email || null, plan_id: f.plan_id || null, custom_plan: !f.plan_id && !!(f.start && f.end), start_date: f.start || null, end_date: f.end || null, paid_paise: f.paid === '' ? null : toPaise(f.paid), skip: false }); notify({ title: skip ? 'Row skipped' : 'Row updated', message: `Row ${row.row_number ?? ''}` }); onDone(); } catch (e) { notifyError(notify, e); } finally { setBusy(false); }
  };
  const issues = row.issues || row.errors || row.reasons || (row.reason ? [row.reason] : []);
  return <Modal title={`Fix row ${row.row_number ?? ''}`} description={issues.map((i) => (typeof i === 'string' ? i : i.message || i.code)).join(' · ')} width={560} onClose={onClose}
    footer={<><Button variant="ghost" loading={busy} onClick={() => save(true)}>Skip row</Button><span style={{ flex: 1 }} /><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => save(false)}>Save & re-check</Button></>}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
      <Input label="Full name" value={f.name} onChange={(x) => setF({ ...f, name: x })} />
      <PhoneInput value={f.phone} onChange={(x) => setF({ ...f, phone: x })} size="md" />
      <Input label="Email" value={f.email} onChange={(x) => setF({ ...f, email: x })} />
      <Select label="Plan" value={f.plan_id} onChange={(x) => setF({ ...f, plan_id: x })} placeholder={v.plan_name || v.plan ? `“${v.plan_name || v.plan}” — choose` : 'Custom (use dates)'} options={[{ value: '', label: 'Custom (use dates)' }, ...plans.map((p) => ({ value: p.id, label: p.name }))]} />
      <DatePicker label="Start date" value={f.start} onChange={(x) => setF({ ...f, start: x })} />
      <DatePicker label="End date" value={f.end} onChange={(x) => setF({ ...f, end: x })} />
      <Input label="Amount paid" icon="indian-rupee" value={f.paid} onChange={(x) => setF({ ...f, paid: x.replace(/[^\d.]/g, '') })} />
    </div>
  </Modal>;
}

/** Step 2 of import: match each column in the file to a DUMBBEL.fit field.
 *  A plain list (not a table) so the field pickers never get clipped, full width on desktop, stacked on phones. */
const REQUIRED_FIELDS = ['name', 'phone'];
function MapColumns({ cols, colName, sampleOf, fieldOf, setField, total, busy, onBack, onValidate }) {
  const mobile = useIsMobile();
  const names = cols.map(colName);
  const used = names.map(fieldOf).filter((f) => f !== 'skip');
  const missing = REQUIRED_FIELDS.filter((f) => !used.includes(f));
  const fieldOpts = [...IMPORT_FIELDS.map(([value, label]) => ({ value, label: label + (REQUIRED_FIELDS.includes(value) ? ' · required' : ''), description: used.includes(value) ? 'Already matched to another column' : undefined })), { value: 'skip', label: 'Don’t import this column' }];
  if (!cols.length) return <Alert tone="info">No columns were detected. Check the file has a header row.</Alert>;
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1100 }}>
    <div style={{ display: 'flex', alignItems: mobile ? 'flex-start' : 'center', justifyContent: 'space-between', gap: 12, flexDirection: mobile ? 'column' : 'row' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ font: 'var(--type-h4)', letterSpacing: 'var(--tracking-h4)' }}>Match your columns</span>
        <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>We matched what we could. Check each one, then validate. Columns set to “Don’t import” are ignored.</span>
      </div>
      <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 99, background: missing.length ? 'var(--amber-50)' : 'var(--green-50)', color: missing.length ? 'var(--amber-700)' : 'var(--green-700)', font: '500 13px/1 var(--font-sans)' }}><Icon name={missing.length ? 'circle-alert' : 'circle-check'} size={15} />{used.length} of {names.length} columns matched</span>
    </div>
    {missing.length ? <Alert tone="warning" title={'Match ' + missing.map((f) => IMPORT_FIELDS.find(([k]) => k === f)[1].toLowerCase()).join(' and ')}>Every member needs a name and a 10-digit mobile number — it’s how they claim their membership later.</Alert> : null}
    <div style={{ background: '#fff', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-lg)' }}>
      {mobile ? null : <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1.4fr) 28px minmax(260px, 1.2fr)', gap: 16, padding: '12px 20px', borderBottom: '1px solid var(--border-subtle)', font: '500 12px/1 var(--font-sans)', color: 'var(--grey-500)', textTransform: 'uppercase', letterSpacing: '0.04em' }}><span>Column in your file</span><span>Example values</span><span /><span>Import as</span></div>}
      {names.map((n, i) => { const f = fieldOf(n); const skip = f === 'skip'; const ex = sampleOf(cols[i]);
        return <div key={n + i} style={mobile ? { display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderTop: i ? '1px solid var(--border-subtle)' : 'none' } : { display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1.4fr) 28px minmax(260px, 1.2fr)', gap: 16, alignItems: 'center', padding: '12px 20px', borderTop: i ? '1px solid var(--border-subtle)' : 'none', background: skip ? 'var(--grey-25)' : '#fff' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <span style={{ width: 22, height: 22, flex: 'none', borderRadius: '50%', display: 'grid', placeItems: 'center', background: skip ? 'var(--grey-100)' : 'var(--grey-900)', color: skip ? 'var(--grey-400)' : '#fff' }}><Icon name={skip ? 'minus' : 'check'} size={12} /></span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
              <span style={{ font: '500 14px/1.25 var(--font-sans)', color: skip ? 'var(--grey-500)' : 'var(--grey-900)', overflowWrap: 'anywhere' }}>{n}</span>
              {mobile && ex ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>e.g. {ex}</span> : null}
            </span>
          </span>
          {mobile ? null : <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={ex || ''}>{ex || <Muted />}</span>}
          {mobile ? null : <Icon name="arrow-right" size={16} color="var(--grey-400)" />}
          <Select value={f} onChange={(v) => setField(n, v)} options={fieldOpts} menuWidth={mobile ? undefined : 300} />
        </div>; })}
    </div>
    <div style={mobile ? { position: 'sticky', bottom: 'calc(72px + env(safe-area-inset-bottom))', zIndex: 15, margin: '0 -16px', padding: '12px 16px', background: 'rgba(250,250,250,.95)', backdropFilter: 'blur(12px)', borderTop: '1px solid var(--border-subtle)', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,2fr)', gap: 8 } : { display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
      <Button variant="secondary" onClick={onBack}>Back</Button>
      <Button loading={busy} onClick={onValidate}>Validate {Number(total || 0).toLocaleString('en-IN')} rows</Button>
    </div>
  </div>;
}

export function ImportMembers() {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const notify = useNotify();
  const nav = useNavigate();
  const { importId } = useParams();
  const [upErr, setUpErr] = useState(null);
  const [uploading, setUploading] = useState(null);
  const [step, setStep] = useState(1);
  const [map, setMap] = useState(null);
  const [fix, setFix] = useState(null);
  const [busy, setBusy] = useState(null);
  const [outcome, setOutcome] = useState('fix');
  const im = useApi(() => api.get(`/v1/gyms/${gymId}/imports/${importId}`), [gymId, importId], { skip: !importId });
  const I = im.data?.import || im.data || {};
  const status = I.status;
  useInterval(() => im.reload(true), 1500, !!importId && (WORKING.includes(status) || COMMITTING.includes(status)));
  const hist = useApi(() => api.get(`/v1/gyms/${gymId}/imports`, { limit: 8 }), [gymId], { skip: !!importId });
  const plansQ = useApi(() => api.get(`/v1/gyms/${gymId}/plans`), [gymId]);
  const rows = useApi(() => api.get(`/v1/gyms/${gymId}/imports/${importId}/rows`, { outcome, limit: 100 }), [gymId, importId, outcome, status, I.updated_at, I.counts?.fix, I.counts?.ready], { skip: !importId || !(status === 'previewed' || DONE.includes(status)) });
  const counts = I.counts || {};
  const cols = I.columns || I.detected_columns || I.headers || [];
  useEffect(() => { if (I.mapping && !map) setMap({ ...I.mapping }); }, [I.mapping, map]);
  const done = DONE.includes(status);
  const stage = !importId ? 0 : WORKING.includes(status) ? 0 : status === 'previewed' ? step : COMMITTING.includes(status) || done ? 3 : 0;
  const STEPS = ['Upload', 'Map columns', 'Review', 'Import'];

  const upload = async (file) => {
    if (!file) return;
    if (!/\.(csv|xlsx?)$/i.test(file.name)) { setUpErr(`${file.name.split('.').pop().toUpperCase()} isn’t supported. Upload a .csv, .xls or .xlsx file.`); setUploading({ name: file.name, error: true }); return; }
    if (file.size > 10 * 1024 * 1024) { setUpErr('That file is larger than 10 MB.'); setUploading({ name: file.name, error: true }); return; }
    setUpErr(null); setUploading({ name: file.name, size: file.size });
    try { const form = new FormData(); form.append('file', file); const r = await api.raw('POST', `/v1/gyms/${gymId}/imports`, { form }); const id = r.import_id || r.id || r.import?.id; setStep(1); setMap(null); nav(`/admin/import/${id}`); } catch (e) { setUpErr(e.message); setUploading({ name: file.name, error: true }); }
  };
  const byField = map && (Object.keys(map).some((k) => IMPORT_FIELDS.some(([f]) => f === k)) || !Object.keys(map).length);
  const colName = (c) => (typeof c === 'string' ? c : c.name || c.header || c.column);
  const fieldOf = (col) => (byField ? Object.keys(map || {}).find((f) => map[f] === col) || 'skip' : (map || {})[col] || 'skip');
  const setField = (col, field) => setMap((m) => {
    const n = { ...(m || {}) };
    if (byField) { Object.keys(n).forEach((f) => { if (n[f] === col || f === field) delete n[f]; }); if (field !== 'skip') n[field] = col; }
    else { Object.keys(n).forEach((c) => { if (n[c] === field) delete n[c]; }); if (field === 'skip') delete n[col]; else n[col] = field; }
    return n;
  });
  const validate = async () => { setBusy('map'); try { await api.patch(`/v1/gyms/${gymId}/imports/${importId}/mapping`, { mapping: map || {} }); await im.reload(true); setStep(2); setOutcome('fix'); } catch (e) { notifyError(notify, e); } finally { setBusy(null); } };
  const commit = async () => { setBusy('commit'); try { await api.post(`/v1/gyms/${gymId}/imports/${importId}/commit`); im.reload(true); } catch (e) { notifyError(notify, e); } finally { setBusy(null); } };
  const cancel = async () => { setBusy('cancel'); try { await api.post(`/v1/gyms/${gymId}/imports/${importId}/cancel`); notify({ title: 'Import cancelled', message: 'Nothing was imported.' }); nav('/admin/import'); } catch (e) { notifyError(notify, e); } finally { setBusy(null); } };
  const retry = async () => { setBusy('retry'); try { const r = await api.post(`/v1/gyms/${gymId}/imports/${importId}/retry-failed`); notify({ title: 'Retried failed rows', message: `${r.counts?.failed ?? 0} still failing` }); im.reload(true); } catch (e) { notifyError(notify, e); } finally { setBusy(null); } };
  const report = (only) => api.download(`/v1/gyms/${gymId}/imports/${importId}/report.csv`, { only }, `import-${only === 'failed' ? 'rows-to-fix' : 'report'}.csv`).catch((e) => notifyError(notify, e));
  const total = I.total_rows ?? counts.total ?? Object.values(counts).reduce((a, b) => a + (Number(b) || 0), 0);
  const pct = I.progress != null ? Math.round(I.progress * (I.progress <= 1 ? 100 : 1)) : I.total ? Math.round(((I.processed || 0) / I.total) * 100) : 5;
  const sampleOf = (c) => (typeof c === 'object' ? (c.examples || c.samples)?.filter(Boolean).slice(0, 3).join(' · ') || c.sample || c.example : (I.samples || I.preview?.[0] || {})[c]);

  return <div data-screen-label="Dashboard / Import members">
    <PageHeader back={{ label: 'Members', onClick: () => nav('/admin/members') }} title="Import members" subtitle={importId && I.file_name ? I.file_name : 'Bring members from a spreadsheet or your old software.'}
      actions={importId && status === 'previewed' ? <Button variant="ghost" loading={busy === 'cancel'} onClick={cancel}>Cancel import</Button> : null} />
    <div style={{ display: 'flex', gap: 6, marginBottom: 28, maxWidth: 720 }}>{STEPS.map((l, k) => <div key={l} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}><span style={{ height: 3, borderRadius: 2, background: k <= stage ? 'var(--grey-900)' : 'var(--grey-200)' }}></span><span style={{ font: '500 12px/1 var(--font-sans)', color: k <= stage ? 'var(--grey-900)' : 'var(--grey-400)' }}>{k + 1}. {l}</span></div>)}</div>
    <ErrorAlert error={im.error} onRetry={im.reload} />
    {status === 'failed' ? <Alert tone="danger" title="We couldn’t read this file" style={{ marginBottom: 16 }} action={<Button size="sm" variant="secondary" onClick={() => nav('/admin/import')}>Upload another</Button>}>{I.error || I.message || 'Check that the first row has column names and try again.'}</Alert> : null}
    {status === 'cancelled' ? <Alert tone="info" title="Import cancelled" style={{ marginBottom: 16 }} action={<Button size="sm" variant="secondary" onClick={() => nav('/admin/import')}>Start again</Button>}>Nothing was imported.</Alert> : null}

    {stage === 0 ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,380px),1fr))', gap: 16, maxWidth: 1000 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {importId && WORKING.includes(status) ? <FileUpload state="uploading" fileName={I.file_name || 'Your file'} progress={60} hint="Reading rows and matching columns…" />
          : uploading?.error ? <FileUpload state="error" fileName={uploading.name} error={upErr} onRemove={() => { setUploading(null); setUpErr(null); }} />
            : uploading ? <FileUpload state="uploading" fileName={uploading.name} progress={35} />
              : <FileUpload title="Drop your spreadsheet here, or browse" hint="CSV, XLS or XLSX · up to 5,000 rows" accept=".csv,.xls,.xlsx" onFile={upload} />}
        {!importId && items(hist.data).length ? <Panel title="Recent imports" pad={0}><div style={{ padding: '6px 0' }}>{items(hist.data).map((h, k) => <div key={h.id} onClick={() => { setStep(1); setMap(null); nav(`/admin/import/${h.id}`); }} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderTop: k ? '1px solid var(--border-subtle)' : 'none', cursor: 'pointer' }}><Icon name="file-spreadsheet" size={18} color="var(--grey-500)" /><span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: '500 14px/1.2 var(--font-sans)' }}>{h.file_name || 'Import'}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{fmtDateTime(h.created_at)}{h.counts?.imported ? ` · ${h.counts.imported} imported` : ''}</span></span><Badge size="sm" tone={DONE.includes(h.status) ? 'success' : h.status === 'failed' ? 'danger' : 'neutral'}>{String(h.status || '').replace(/_/g, ' ')}</Badge></div>)}</div></Panel> : null}
      </div>
      <Panel title="Before you start"><div style={{ display: 'flex', flexDirection: 'column', gap: 14, font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>
        {['One row per member. Mobile number is required — it’s how members later claim their membership.', 'Dates as DD/MM/YYYY. Amounts in rupees, no symbols.', 'Imported members get QR access through staff scans straight away, even without the app.'].map((t) => <div key={t} style={{ display: 'flex', gap: 10 }}><Icon name="check" size={15} style={{ marginTop: 2 }} />{t}</div>)}
        <Button variant="outline" icon="download" size="sm" style={{ alignSelf: 'flex-start' }} onClick={() => window.open(`${API_BASE}/v1/imports/template.csv`, '_blank')}>Download sample template</Button>
      </div></Panel>
    </div> : null}

    {stage === 1 ? <MapColumns cols={cols} colName={colName} sampleOf={sampleOf} fieldOf={fieldOf} setField={setField} total={total} busy={busy === 'map'} onBack={() => nav('/admin/import')} onValidate={validate} /> : null}

    {stage === 2 ? <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,150px),1fr))', gap: 12 }}><StatCard label="Ready to import" value={counts.ready ?? 0} trend="flat" /><StatCard label="Duplicates" value={counts.existing ?? 0} hint="Same mobile as an existing member" trend="flat" /><StatCard label="Need fixing" value={counts.fix ?? 0} hint="Skipped unless fixed" trend="flat" />{counts.skipped ? <StatCard label="Skipped" value={counts.skipped} trend="flat" /> : null}</div>
      <Tabs value={outcome} onChange={setOutcome} items={[{ id: 'fix', label: 'Need fixing', count: counts.fix }, { id: 'existing', label: 'Duplicates', count: counts.existing }, { id: 'ready', label: 'Ready', count: counts.ready }, { id: 'skipped', label: 'Skipped', count: counts.skipped }]} />
      {rows.loading && !rows.data ? <Boxed><Loading /></Boxed> : items(rows.data).length ? <DataTable rows={items(rows.data).map((r) => { const v = r.normalized || r.values || r.data || r.raw || r; const iss = r.issues || r.errors || r.reasons || (r.reason ? [r.reason] : []); return { ...r, rowN: r.row_number ?? r.index, nm: v.name || '—', ph: v.phone ? phoneFmt(v.phone) : '—', iss: iss.map((i) => (typeof i === 'string' ? i : i.message || i.code)).join(' · ') }; })} columns={[{ key: 'rowN', label: 'Row', muted: true, width: 60 }, { key: 'nm', label: 'Name' }, { key: 'ph', label: 'Mobile', muted: true }, { key: 'issue', label: 'Issue', render: (r) => (outcome === 'ready' ? <Badge size="sm" tone="success">Ready</Badge> : <Badge size="sm" tone={outcome === 'existing' ? 'warning' : outcome === 'fix' ? 'danger' : 'neutral'}>{outcome === 'existing' ? 'Duplicate mobile' : outcome === 'fix' ? 'Needs fixing' : 'Skipped'}</Badge>) }, { key: 'iss', label: 'Detail', muted: true, wrap: true }, { key: 'fx', label: '', align: 'right', render: (r) => (outcome === 'fix' || outcome === 'skipped' ? <Button size="sm" variant="ghost" onClick={() => setFix(r)}>Fix</Button> : null) }]} /> : <Boxed><EmptyState compact icon="check" title="Nothing in this list" /></Boxed>}
      <Alert tone="info" title="How duplicates are handled">Rows are matched to existing members by mobile number only. Same name with a different number is treated as a different person.</Alert>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Button variant="secondary" onClick={() => setStep(1)}>Back</Button><Button loading={busy === 'commit'} disabled={!counts.ready} onClick={commit}>Import {Number(counts.ready || 0).toLocaleString('en-IN')} members</Button>{counts.fix ? <Button variant="ghost" icon="download" onClick={() => report('failed')}>Download rows to fix</Button> : null}</div>
    </div> : null}

    {stage === 3 ? <div style={{ maxWidth: 620, display: 'flex', flexDirection: 'column', gap: 20 }}>
      {!done ? <Panel><div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}><span style={{ font: 'var(--type-h3)' }}>Importing members…</span><ProgressBar value={pct} max={100} label={I.total ? `${(I.processed || 0).toLocaleString('en-IN')} of ${I.total.toLocaleString('en-IN')}` : `${counts.imported ?? 0} imported`} valueLabel={pct + '%'} height={8} /><span style={{ font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>You can leave this page. The import keeps running.</span></div></Panel>
        : <Panel><div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}><span style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--green-600)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={24} /></span><span style={{ font: 'var(--type-h2)', letterSpacing: 'var(--tracking-h2)' }}>{Number(counts.imported || 0).toLocaleString('en-IN')} members imported</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, font: 'var(--type-body-s)' }}>{[['Imported', counts.imported ?? 0], ['Skipped duplicates', (counts.existing ?? 0) + (counts.skipped ?? 0)], ['Failed', (counts.failed ?? 0) + (counts.fix ?? 0)]].map(([k, v]) => <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ color: 'var(--grey-500)' }}>{k}</span><span style={{ font: '600 20px/1 var(--font-display)' }}>{v}</span></div>)}</div>
          <Alert tone="info" title="No invites needed">Imported members just install the DUMBBEL app and log in with their mobile number — their membership and QR appear automatically.</Alert>
          {(counts.failed || counts.fix) ? <Alert tone="danger" title={`${(counts.failed ?? 0) + (counts.fix ?? 0)} rows weren’t imported`} action={<Button size="sm" variant="secondary" icon="download" onClick={() => report('failed')}>Failed rows</Button>}>Download them, correct the file and upload it again.</Alert> : null}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{counts.failed ? <Button variant="outline" icon="rotate-cw" loading={busy === 'retry'} onClick={retry}>Retry failed rows</Button> : null}<Button variant="outline" icon="download" onClick={() => report('all')}>Full report</Button><Button onClick={() => nav('/admin/members')}>View members</Button></div>
        </div></Panel>}
    </div> : null}
    {fix ? <FixRow row={fix} importId={importId} plans={items(plansQ.data)} onClose={() => setFix(null)} onDone={() => { setFix(null); im.reload(true); rows.reload(true); }} /> : null}
  </div>;
}

// ================================================================ Staff & roles (API v1.1: staff_role + permissions[] + branches)
const ROLE_DESC = { manager: 'Members, memberships, payments and operations', receptionist: 'Register members, scan QR, record payments if allowed', trainer: 'View members and attendance', staff: 'Custom permissions' };
const cap = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : x);

function StaffDrawer({ staff, roles, onClose, onDone }) {
  const { api } = useAuth();
  const { gymId, gyms, gym } = useDash();
  const notify = useNotify();
  const editing = !!staff;
  const presets = roles?.roles || {};
  const labels = roles?.permissions || {};
  const origName = staff ? (staff.user?.name || staff.name || '') : '';
  const [name, setName] = useState(origName);
  const [ph, setPh] = useState(staff ? String(staffPhone(staff) || '').replace(/\D/g, '').slice(-10) : '');
  const [role, setRole] = useState(staff?.staff_role || 'receptionist');
  const [perms, setPerms] = useState(staff?.permissions || presets.receptionist || []);
  const [branchIds, setBranchIds] = useState(staff?.branches?.map((b) => b.id || b.gym_id) || [gymId]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const touched = useRef(false);
  // The role list can arrive after this drawer opens. Without this, a new person was saved with no permissions at all.
  useEffect(() => { if (!editing && !touched.current && presets[role]) setPerms(presets[role]); }, [roles]); // eslint-disable-line react-hooks/exhaustive-deps
  const pickRole = (r) => { touched.current = true; setRole(r); if (presets[r]) setPerms(presets[r]); };
  const toggle = (k) => { touched.current = true; setPerms((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k])); };
  const orgGyms = gyms.filter((g) => !gym?.org_id || !g.org_id || g.org_id === gym.org_id);
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const body = { staff_role: role, permissions: perms, can_record_payments: perms.includes('payments.record') };
      if (editing) {
        const origPh = String(staffPhone(staff) || '').replace(/\D/g, '').slice(-10);
        if (name.trim() && name.trim() !== origName) body.name = name.trim();
        if (ph.length === 10 && ph !== origPh) body.phone = phoneIn(ph);
        await api.patch(`/v1/gyms/${gymId}/staff/${staff.id}`, body); notify({ title: 'Access updated', message: `${name} · ${cap(role)}` }); onDone(); }
      else {
        const r = await api.post(`/v1/gyms/${gymId}/staff`, { name: name.trim(), phone: phoneIn(ph), ...body, branch_ids: branchIds.length > 1 ? branchIds : undefined });
        notify({ title: 'Staff added', message: `Ask ${name.trim().split(' ')[0]} to log in to the Admin app with +91 ${ph.slice(0, 5)} ${ph.slice(5)}` }); onDone(r);
      }
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return <Drawer title={editing ? `Edit ${staffName(staff) || 'staff'}` : 'Add staff'} subtitle={editing ? 'Changes reach their phone and laptop within a minute, no sign-out needed' : 'No SMS needed — they log in to the Admin app with this mobile number'} onClose={onClose} width={500}
    footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={editing ? 'check' : 'user-plus'} loading={busy} disabled={!name.trim() || ph.length !== 10 || !Object.keys(labels).length} onClick={save}>{editing ? 'Save changes' : 'Add staff'}</Button></>}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {err ? <Alert tone="danger">{err.code === 'ALREADY_STAFF' ? 'This number is already on your team.' : err.message}</Alert> : null}
      <Input label="Full name" value={name} onChange={setName} placeholder="Swetha Kumari" autoFocus={!editing} />
      <PhoneInput label="Mobile number" value={ph} onChange={setPh} size="md" hint={editing ? 'Can only change before they first log in' : undefined} />
      <Select label="Role" value={role} onChange={pickRole} options={['manager', 'receptionist', 'trainer', 'staff'].map((r) => ({ value: r, label: cap(r), description: ROLE_DESC[r] }))} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Permissions</span>
        {Object.keys(labels).length ? Object.entries(labels).filter(([k]) => k !== 'staff.manage').map(([k, l]) => <Checkbox key={k} checked={perms.includes(k)} onChange={() => toggle(k)} label={<span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ font: 'var(--type-body-s)' }}>{l}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-400)', fontFamily: 'var(--font-mono)' }}>{k}</span></span>} />) : <Loading />}
      </div>
      {!editing && orgGyms.length > 1 ? <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><span style={{ font: '500 13px/1 var(--font-sans)' }}>Branch access</span>{orgGyms.map((b) => <Checkbox key={b.id} checked={branchIds.includes(b.id)} onChange={() => setBranchIds((x) => (x.includes(b.id) ? x.filter((y) => y !== b.id) : [...x, b.id]))} label={b.name} />)}</div> : null}
    </div>
  </Drawer>;
}

export function Staff() {
  const { api } = useAuth();
  const { gymId, can } = useDash();
  const notify = useNotify();
  const [sp, setSp] = useSearchParams();
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') || 'team');
  const [open, setOpen] = useState(sp.get('add') === '1' ? 'new' : null);
  const [rm, setRm] = useState(null);
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/staff`), [gymId]);
  const roles = useApi(() => api.get(`/v1/gyms/${gymId}/roles`), [gymId]);
  const act = useApi(() => api.get(`/v1/gyms/${gymId}/activity`, { limit: 50 }), [gymId], { skip: tab !== 'activity' || !can('activity.view') });
  const staff = items(q.data);
  const patch = async (s, body, msg) => { try { await api.patch(`/v1/gyms/${gymId}/staff/${s.id}`, body); notify(msg); q.reload(true); } catch (e) { notifyError(notify, e); } };
  const presets = roles.data?.roles || {};
  const labels = roles.data?.permissions || {};
  const roleKeys = ['owner', ...Object.keys(presets).filter((r) => r !== 'owner')];
  const mobile = useIsMobile();
  if (!can('staff.manage')) return null;
  const canPay = (r) => (r.permissions || []).includes('payments.record') || !!r.can_record_payments;
  const togglePay = (r, v) => patch(r, { can_record_payments: v, permissions: v ? [...new Set([...(r.permissions || []), 'payments.view', 'payments.record'])] : (r.permissions || []).filter((x) => !x.startsWith('payments.')) }, { title: v ? 'Payments access granted' : 'Payments access removed', message: staffName(r) });
  const statusBadge = (r) => <Badge size="sm" dot tone={r.status === 'active' ? 'success' : r.status === 'invited' ? 'warning' : 'neutral'}>{r.status === 'active' ? 'Active' : r.status === 'invited' ? 'Not logged in yet' : 'Deactivated'}</Badge>;
  const branchText = (r) => (r.role === 'owner' ? 'All branches' : r.branches?.length ? r.branches.map((b) => b.name).join(', ') : 'This branch');
  const lastText = (r) => (r.last_active_at ? ago(r.last_active_at) : r.status === 'invited' ? 'Hasn’t logged in yet' : '—');
  const actions = (r) => (r.role === 'owner' ? null : <span onClick={(e) => e.stopPropagation()}><Menu align="right" trigger={<IconButton icon="ellipsis" label="Staff actions" size="sm" />} items={[
    { label: 'Edit role & access', icon: 'pencil', onClick: () => setOpen(r) },
    { label: r.status === 'deactivated' ? 'Reactivate' : 'Deactivate', icon: r.status === 'deactivated' ? 'user-check' : 'user-x', onClick: () => patch(r, { status: r.status === 'deactivated' ? 'active' : 'deactivated' }, { title: r.status === 'deactivated' ? 'Staff reactivated' : 'Staff deactivated', message: staffName(r) }) },
    { divider: true },
    { label: 'Remove from gym', icon: 'trash-2', danger: true, onClick: () => setRm(r) },
  ]} /></span>);
  const staffCards = <Boxed>{staff.length ? staff.map((r, i) => <div key={r.id || i} onClick={() => r.role !== 'owner' && setOpen(r)} style={{ padding: '14px 16px', borderTop: i ? '1px solid var(--border-subtle)' : 'none', cursor: r.role !== 'owner' ? 'pointer' : 'default' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <Avatar name={staffName(r)} src={r.user?.photo_url} size={40} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ font: '500 15px/1.3 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{staffName(r)}</span>
          <Badge size="sm" tone={r.role === 'owner' ? 'inverse' : 'neutral'}>{roleLabel(r.role, r.staff_role)}</Badge>
        </div>
        <div style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', marginTop: 2 }}>+91 {phoneFmt(staffPhone(r))}</div>
      </div>
      {actions(r)}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '10px 12px', alignItems: 'center', marginTop: 12, paddingLeft: 52 }}>
      <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{statusBadge(r)}<span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{lastText(r)}</span></span>
      <span />
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-600)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{branchText(r)}</span>
      {r.role === 'owner' ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Payments · Always</span> : <span onClick={(e) => e.stopPropagation()} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, font: 'var(--type-caption)', color: 'var(--grey-600)' }}>Payments<Switch checked={canPay(r)} onChange={(v) => togglePay(r, v)} /></span>}
    </div>
  </div>) : <EmptyState compact icon="users" title="No staff yet" />}</Boxed>;
  return <div data-screen-label="Dashboard / Staff & Roles">
    <PageHeader title="Staff & roles" subtitle="Everyone signs in to the same system with their own mobile number." actions={<Button icon="user-plus" onClick={() => setOpen('new')}>Add staff</Button>} />
    <Tabs value={tab} onChange={setTab} items={[{ id: 'team', label: 'Team', count: staff.length || undefined }, { id: 'roles', label: 'Roles & permissions' }, { id: 'work', label: 'At work' }, ...(can('activity.view') ? [{ id: 'activity', label: 'Activity' }] : [])]} style={{ marginBottom: 20 }} />
    <ErrorAlert error={q.error} onRetry={q.reload} />
    {tab === 'team' ? (q.loading && !q.data ? <Boxed><Loading /></Boxed> : mobile ? staffCards : <DataTable rows={staff} onRowClick={(r) => r.role !== 'owner' && setOpen(r)} columns={[
      { key: 'name', label: 'Name', render: (r) => <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar name={staffName(r)} src={r.user?.photo_url} size={30} />{staffName(r)}</span> },
      { key: 'role', label: 'Role', render: (r) => <Badge size="sm" tone={r.role === 'owner' ? 'inverse' : 'neutral'}>{roleLabel(r.role, r.staff_role)}</Badge> },
      { key: 'phone', label: 'Mobile', muted: true, render: (r) => '+91 ' + phoneFmt(staffPhone(r)) },
      { key: 'br', label: 'Branch access', muted: true, render: branchText },
      { key: 'pay', label: 'Payments', render: (r) => (r.role === 'owner' ? <span style={{ color: 'var(--grey-500)', font: 'var(--type-body-s)' }}>Always</span> : <span onClick={(e) => e.stopPropagation()}><Switch checked={canPay(r)} onChange={(v) => togglePay(r, v)} /></span>) },
      { key: 'status', label: 'Status', render: statusBadge },
      { key: 'last', label: 'Last activity', muted: true, render: (r) => <span title={r.last_action?.summary || ''}>{lastText(r)}</span> },
      { key: 'x', label: '', render: actions },
    ]} />) : null}
    {tab === 'roles' ? <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {roles.loading && !roles.data ? <Boxed><Loading /></Boxed> : <DataTable rows={Object.entries(labels).map(([k, l]) => ({ id: k, k, l }))} columns={[{ key: 'l', label: 'Permission', render: (r) => <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span>{r.l}</span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-400)', fontFamily: 'var(--font-mono)' }}>{r.k}</span></span> },
        ...roleKeys.map((ro) => ({ key: ro, label: cap(ro), align: 'center', render: (r) => <span style={{ display: 'inline-flex' }}><Checkbox checked={ro === 'owner' || (presets[ro] || []).includes(r.k)} disabled /></span> }))]} />}
      <p style={{ margin: 0, font: 'var(--type-caption)', color: 'var(--grey-500)' }}>These are the role presets. Each person’s permissions can be adjusted individually — open them in the Team tab.</p>
    </div> : null}
    {tab === 'work' ? <StaffAtWork /> : null}
    {tab === 'activity' ? <Panel pad={0}><div style={{ padding: '6px 0' }}>{act.loading && !act.data ? <Loading /> : items(act.data).length ? items(act.data).map((a, i) => { const n = a.actor?.name || a.actor_name || 'System'; return <div key={a.id || i} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 20px', borderTop: i ? '1px solid var(--border-subtle)' : 'none' }}><Avatar name={n} size={30} /><span style={{ flex: 1, font: 'var(--type-body-s)' }}><b style={{ fontWeight: 500 }}>{n}</b> <span style={{ color: 'var(--grey-600)' }}>{a.summary || a.description || a.message || `${String(a.action || '').replace(/[._]/g, ' ')} ${a.entity_type || ''}`}</span></span><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{ago(a.created_at || a.at)}</span></div>; }) : <EmptyState compact icon="history" title="No activity yet" />}</div></Panel> : null}
    {open ? <StaffDrawer staff={open === 'new' ? null : open} roles={roles.data} onClose={() => { setOpen(null); setSp({}, { replace: true }); }} onDone={() => { setOpen(null); setSp({}, { replace: true }); q.reload(true); }} /> : null}
    {rm ? <DS.ConfirmDialog tone="danger" title={`Remove ${staffName(rm)}?`} message="They’re signed out immediately and lose access to this gym." confirmLabel="Remove" onCancel={() => setRm(null)} onConfirm={async () => { try { await api.del(`/v1/gyms/${gymId}/staff/${rm.id}`); notify({ title: 'Staff removed', message: staffName(rm) }); setRm(null); q.reload(true); } catch (e) { notifyError(notify, e); } }} /> : null}
  </div>;
}

// ================================================================ Turned away / arrival log (shared with Overview)
const REASON = { expired: 'Plan expired', cancelled: 'Plan cancelled', frozen: 'Plan frozen', suspended: 'Suspended', not_started: 'Plan not started', not_member: 'Not a member', invalid_token: 'Old / invalid QR', too_far: 'Not at the gym', location_required: 'Location off', gym_inactive: 'Gym not approved', duplicate: 'Already checked in' };
export const reasonLabel = (r) => REASON[r] || String(r || '').replace(/_/g, ' ');
const RANGE_WORD = { today: 'today', week: 'in the last 7 days', month: 'this month', '30d': 'in the last 30 days' };
const tAt = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const dAt = (iso) => { const d = new Date(iso); const today = new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }); const day = d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }); return day === today ? 'today ' + tAt(iso) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) + ', ' + tAt(iso); };

/** People who tried to check in but their plan had run out (or was frozen / cancelled). */
export function TurnedAway({ range = 'week', limit, title, compact }) {
  const { api } = useAuth();
  const { gymId, gym, refresh, canPay } = useDash();
  const nav = useNavigate();
  const [showRenewed, setShowRenewed] = useState(false);
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/checkins/denied`, { range }), [gymId, range, refresh]);
  const all = items(q.data);
  const open = all.filter((x) => !x.renewed);
  const list = (showRenewed ? all : open).slice(0, limit || 999);
  const t = q.data?.totals || {};
  const wa = (x) => { const ph = String(x.member.phone || '').replace(/\D/g, '').slice(-10); const msg = `Hi ${(x.member.name || '').split(' ')[0]}, your ${x.plan_name || 'membership'} at ${gym?.name || 'the gym'} ended${x.plan_end_date ? ' on ' + fmtDate(x.plan_end_date) : ''}. Please renew at the front desk to keep checking in.${canPay && x.due_paise ? ` ${inr(x.due_paise)} is also pending.` : ''}`; return ph ? `https://wa.me/91${ph}?text=${encodeURIComponent(msg)}` : null; };
  return <Panel pad={0} title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="user-x" size={18} />{title || 'Came in on an expired plan'}{open.length ? <Badge size="sm" tone="danger">{open.length}</Badge> : null}</span>}
    action={all.length > open.length ? <Button size="sm" variant="ghost" onClick={() => setShowRenewed(!showRenewed)}>{showRenewed ? 'Hide renewed' : `Show renewed (${all.length - open.length})`}</Button> : null}>
    <p style={{ margin: '0 20px 8px', font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>Tried to check in {RANGE_WORD[range]} but the app said no because their plan had ended, was frozen or cancelled. If they still trained, collect the renewal.{t.attempts ? ` ${t.attempts} refused check-in${t.attempts === 1 ? '' : 's'} from ${t.members} ${t.members === 1 ? 'person' : 'people'}.` : ''}</p>
    <ErrorAlert error={q.error} onRetry={q.reload} style={{ margin: '0 20px 8px' }} />
    {q.loading && !q.data ? <Loading /> : q.error && !q.data ? null : list.length ? <div style={{ padding: '0 0 8px' }}>{list.map((x) => {
      const link = wa(x);
      return <div key={x.member.id} onClick={() => nav(`/admin/members/${x.member.id}`)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderTop: '1px solid var(--border-subtle)', cursor: 'pointer', flexWrap: compact ? 'nowrap' : 'wrap' }}>
        <Avatar name={x.member.name} src={x.member.photo_url} size={36} />
        <span style={{ flex: '1 1 180px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}><b style={{ font: '500 14px/1.2 var(--font-sans)' }}>{x.member.name}</b>{x.renewed ? <Badge size="sm" tone="success">Renewed since</Badge> : <Badge size="sm" tone="danger">{reasonLabel(x.last_result)}</Badge>}</span>
          {x.member.phone ? <a href={`tel:${x.member.phone}`} onClick={(e) => e.stopPropagation()} style={{ font: '500 13px/1.2 var(--font-sans)', color: 'var(--grey-800)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5, alignSelf: 'flex-start' }}><Icon name="phone" size={13} />{phoneFmt(x.member.phone)}</a> : null}
          <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{[x.plan_name ? `${x.plan_name}${x.plan_end_date ? ' ended ' + fmtDate(x.plan_end_date, { short: true }) : ''}${x.days_since_expiry ? ` (${x.days_since_expiry} day${x.days_since_expiry === 1 ? '' : 's'} ago)` : ''}` : null, `${x.attempts} tr${x.attempts === 1 ? 'y' : 'ies'}${x.days > 1 ? ` on ${x.days} days` : ''}`, 'last ' + dAt(x.last_at), canPay && x.due_paise ? `${inr(x.due_paise)} due` : null].filter(Boolean).join(' · ')}</span>
        </span>
        {link && !x.renewed ? <Button size="sm" variant="secondary" icon="message-circle" onClick={(e) => { e.stopPropagation(); window.open(link, '_blank'); }}>Remind</Button> : null}
        <Button size="sm" variant={x.renewed ? 'ghost' : 'primary'} onClick={(e) => { e.stopPropagation(); nav(`/admin/members/${x.member.id}`); }}>{x.renewed ? 'Open' : 'Renew'}</Button>
      </div>;
    })}</div> : <div style={{ padding: '0 20px 16px' }}><EmptyState compact icon="shield-check" title={all.length ? 'Everyone has renewed' : 'Nobody turned away'} description={all.length ? 'All of them have a live plan now.' : `No one tried to check in on an expired plan ${RANGE_WORD[range]}.`} /></div>}
    {limit && open.length > limit ? <div style={{ padding: '4px 20px 14px' }}><Button size="sm" variant="ghost" onClick={() => nav(`/admin/attendance?view=${range}`)}>See all {open.length}</Button></div> : null}
  </Panel>;
}

/** Today in arrival order: who came first, who was refused and why. */
export function ArrivalLog({ limit = 200, maxHeight }) {
  const { api } = useAuth();
  const { gymId, refresh } = useDash();
  const nav = useNavigate();
  const mobile = useIsMobile();
  const [only, setOnly] = useState('all');
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/checkins`, { date: todayISO(), order: 'earliest', limit, ...(only === 'all' ? {} : { result: only }) }), [gymId, only, refresh]);
  useInterval(() => q.reload(true), 15000);
  const rows = items(q.data);
  const c = q.data?.counts || {};
  const filter = <SegmentedControl size="sm" fullWidth={mobile} value={only} onChange={setOnly} options={[{ value: 'all', label: 'All' }, { value: 'success', label: `In ${c.success ?? 0}` }, { value: 'plan', label: `Expired ${c.plan_denied ?? 0}` }, { value: 'denied', label: `Refused ${c.denied ?? 0}` }]} />;
  return <Panel pad={0} title="Today’s check-ins, in order" action={mobile ? null : filter}>
    {mobile ? <div style={{ padding: '0 16px 10px' }}>{filter}</div> : null}
    {q.data?.first_in ? <p style={{ margin: `0 ${mobile ? 16 : 20}px 8px`, font: 'var(--type-body-s)', color: 'var(--grey-500)' }}>First in today at {tAt(q.data.first_in)}.</p> : null}
    <div style={{ maxHeight, overflow: maxHeight ? 'auto' : undefined }}>
      {q.loading && !q.data ? <Loading /> : rows.length ? rows.map((r, i) => {
        const ok = r.result === 'success';
        const staffScan = !ok && r.is_staff; // a staff member's scan from before staff attendance existed: not a refused member
        const m = r.member || {};
        const sub = [!ok && m.phone ? phoneFmt(m.phone) : null, r.plan_name, r.method === 'self' ? 'Scanned gym QR' : r.method === 'manual' ? `Manual${r.staff_name ? ' · ' + r.staff_name : ''}` : `Desk scan${r.staff_name ? ' · ' + r.staff_name : ''}`, r.result === 'expired' && r.days_since_expiry !== undefined ? `plan ended ${r.days_since_expiry} day${r.days_since_expiry === 1 ? '' : 's'} ago` : null].filter(Boolean).join(' · ');
        const badge = ok ? <Badge size="sm" tone="success">Checked in</Badge> : staffScan ? <Badge size="sm" tone="neutral">Staff</Badge> : <Badge size="sm" tone={r.result === 'duplicate' ? 'neutral' : 'danger'}>{r.member_flag || reasonLabel(r.result)}</Badge>;
        return <div key={r.id} onClick={() => m.id && nav(`/admin/members/${m.id}`)} style={{ display: 'flex', alignItems: 'center', gap: mobile ? 10 : 12, padding: mobile ? '10px 16px' : '9px 20px', borderTop: '1px solid var(--border-subtle)', cursor: m.id ? 'pointer' : 'default', background: ok || staffScan ? undefined : 'var(--red-50, #fef2f2)' }}>
          {mobile ? null : <span style={{ width: 22, textAlign: 'right', font: 'var(--type-caption)', color: 'var(--grey-400)' }}>{only === 'all' ? i + 1 : ''}</span>}
          {mobile ? null : <span style={{ width: 64, flex: 'none', font: '500 13px/1 var(--font-sans)', color: 'var(--grey-700)' }}>{tAt(r.at)}</span>}
          <Avatar name={m.name || '?'} src={m.photo_url} size={mobile ? 34 : 30} />
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
            {mobile ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{only === 'all' ? `#${i + 1} · ` : ''}{tAt(r.at)}</span> : null}
            <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><span style={{ font: '500 14px/1.25 var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{m.name || 'Unknown person'}</span>{r.first_in_today ? <Badge size="sm" tone="info">First in</Badge> : null}{r.first_visit ? <Badge size="sm" tone="success">First ever visit</Badge> : null}</span>
            <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: mobile ? 'normal' : 'nowrap' }}>{staffScan ? 'Staff member · their attendance is under My attendance / At work' : sub}</span>
          </span>
          <span style={{ flex: 'none' }}>{badge}</span>
        </div>;
      }) : <div style={{ padding: '0 20px 16px' }}><EmptyState compact icon="clock" title={only === 'all' ? 'No check-ins yet today' : 'Nothing here today'} /></div>}
    </div>
  </Panel>;
}
