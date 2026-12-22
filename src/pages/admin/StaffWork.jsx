// Staff at work: staff start / end their shift only by scanning the gym QR with location on (saved at those two moments only),
// and the owner sees who is in, where they checked in from, hours, and the work each person did.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DS from '../../ds';
import { useAuth } from '../../lib/auth';
import { items, uuid } from '../../lib/api';
import { useApi, useInterval } from '../../lib/hooks';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { useDash } from './AdminApp';
import { scanState, visitDays } from './model';
import { ScanViewfinder, StaffScanResult, camMessage, staffScan, startScanner, stopScanner } from '../member/SelfCheckin';
import { Boxed, ErrorAlert, inr, Loading, Panel, useIsMobile } from './kit';

const { Button, Badge, Avatar, SegmentedControl, DataTable, Modal, EmptyState, Alert, Icon, StatCard, Spinner, AttendanceCalendar, ScanResult } = DS;

const hm = (mins) => { if (!mins) return '0m'; const h = Math.floor(mins / 60); const m = mins % 60; return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`; };
const time = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—');
const PLACE = {
  at_gym: ['success', 'At the gym'], away: ['warning', 'Away from gym'], not_shared: ['neutral', 'Location not shared'], unknown: ['neutral', 'Gym location not set'],
};
export const PlaceBadge = ({ place, distance }) => (place ? <Badge size="sm" dot tone={PLACE[place]?.[0] || 'neutral'}>{place === 'away' && distance != null ? `${distance >= 1000 ? (distance / 1000).toFixed(1) + ' km' : distance + ' m'} away` : PLACE[place]?.[1] || place}</Badge> : null);

function ScanShift({ onClose, onDone }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const [st, setSt] = useState({ phase: 'scan' });
  const [camErr, setCamErr] = useState(null);
  const [retry, setRetry] = useState(0);
  const scanner = useRef(null);
  const busy = useRef(false);
  const handle = useRef(null);
  handle.current = async (text) => {
    if (busy.current) return;
    busy.current = true;
    const sc = scanner.current; scanner.current = null;
    await stopScanner(sc);
    setSt({ phase: 'working' });
    const res = await staffScan(api, gymId, text);
    setSt({ phase: 'done', res, code: text });
    if (res.r) onDone();
  };
  useEffect(() => {
    if (st.phase !== 'scan') return undefined;
    let stopped = false;
    busy.current = false; setCamErr(null);
    (async () => {
      try { const sc = await startScanner('dbf-staff-reader', (t) => handle.current(t)); if (stopped) { stopScanner(sc); return; } scanner.current = sc; }
      catch (e) { if (!stopped) setCamErr(camMessage(e)); }
    })();
    return () => { stopped = true; const sc = scanner.current; scanner.current = null; stopScanner(sc); };
  }, [st.phase, retry]);
  return <Modal open onClose={onClose} title="Scan the gym QR" description="Scan the check-in QR at the entrance. First scan starts your shift, the next one ends it.">
    {st.phase === 'scan' ? <ScanViewfinder id="dbf-staff-reader" dark={false} camErr={camErr} onRetry={() => setRetry((n) => n + 1)} />
      : st.phase === 'working' ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 32 }}><Spinner size={28} /><b>Checking you’re at the gym…</b></div>
        : <StaffScanResult res={st.res} onAgain={() => setSt({ phase: 'scan' })} onClose={onClose}
          onRetry={async () => { setSt({ phase: 'working' }); const res = await staffScan(api, gymId, st.code); setSt({ phase: 'done', res, code: st.code }); if (res.r) onDone(); }}
          onEnd={async () => { setSt({ phase: 'working' }); const res = await staffScan(api, gymId, st.code, { end: true }); setSt({ phase: 'done', res, code: st.code }); if (res.r) onDone(); }} />}
  </Modal>;
}

/** For staff (not the owner): my shift, marked only by scanning the gym QR. */
export function ShiftCard() {
  const { api } = useAuth();
  const nav = useNavigate();
  const { gymId } = useDash();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/staff/me/shift`), [gymId]);
  const [scan, setScan] = useState(false);
  useInterval(() => q.reload(true), 60000, !!q.data?.on_shift);
  const d = q.data;
  if (!d) return null;
  const cur = d.current;
  return <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '14px 18px', borderRadius: 'var(--box-r, 18px)', border: '1px solid var(--border-default)', background: d.on_shift ? 'var(--green-50, #EAF7EF)' : '#fff' }}>
    <span style={{ width: 40, height: 40, borderRadius: 'var(--box-r, 12px)', display: 'grid', placeItems: 'center', background: d.on_shift ? 'var(--green-600, #1E8E52)' : 'var(--grey-100)', color: d.on_shift ? '#fff' : 'inherit', flex: 'none' }}><Icon name={d.on_shift ? 'clock' : 'qr-code'} size={19} /></span>
    <span style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <b style={{ font: '600 15px/1.3 var(--font-sans)' }}>{d.on_shift ? `On shift since ${time(cur.in_at)} · ${hm(cur.minutes)}` : d.minutes_today ? `Off shift · ${hm(d.minutes_today)} today` : 'You haven’t started your shift'}</b>
      <span style={{ font: 'var(--type-caption)', color: 'var(--grey-600)' }}>{d.on_shift ? 'Scan the gym QR again when you leave to end your shift.' : 'Scan the gym QR at the entrance to start your shift. Location must be on.'}</span>
    </span>
    <Button variant="ghost" icon="calendar-check" onClick={() => nav('/admin/my-attendance')}>My attendance</Button>
    {d.gym_location_set ? <Button icon="qr-code" variant={d.on_shift ? 'outline' : 'primary'} onClick={() => setScan(true)}>{d.on_shift ? 'Scan to end shift' : 'Scan to start shift'}</Button>
      : <span style={{ font: 'var(--type-caption)', color: 'var(--amber-700)', maxWidth: 260 }}>The owner needs to set the gym’s location before attendance can be marked.</span>}
    {scan ? <ScanShift onClose={() => { setScan(false); q.reload(true); }} onDone={() => q.reload(true)} /> : null}
  </div>;
}

function ShiftLog({ row, onClose }) {
  const { api } = useAuth();
  const { gymId } = useDash();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/staff/${row.staff_id}/shifts`, { range: '30d' }), [gymId, row.staff_id]);
  const list = items(q.data);
  const pin = (side) => (side?.point ? <a href={side.point.map_url} target="_blank" rel="noreferrer" style={{ font: 'var(--type-caption)', color: 'inherit' }}>map</a> : null);
  return <Modal open onClose={onClose} title={`${row.name || 'Staff'} · last 30 days`} description="Start and end of every shift, with where they were at that moment." width={720}>
    {q.loading && !q.data ? <Loading /> : !list.length ? <EmptyState compact icon="clock" title="No shifts yet" description="They start a shift by scanning the gym QR." /> :
      <div style={{ maxHeight: '60vh', overflow: 'auto' }}><DataTable dense rows={list} columns={[
        { key: 'd', label: 'Day', render: (s) => fmtDate(s.date) },
        { key: 'in', label: 'Started', render: (s) => <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>{time(s.in_at)}<PlaceBadge place={s.in.place} distance={s.in.distance_m} />{pin(s.in)}</span> },
        { key: 'out', label: 'Ended', render: (s) => (s.out ? <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>{time(s.out_at)}<PlaceBadge place={s.out.place} distance={s.out.distance_m} />{pin(s.out)}</span> : s.open ? <Badge size="sm" tone="success" dot>On shift</Badge> : <Badge size="sm" tone="warning">Forgot to end</Badge>) },
        { key: 'h', label: 'Hours', align: 'right', render: (s) => (s.minutes != null ? hm(s.minutes) : '—') },
      ]} /></div>}
  </Modal>;
}

/** For the owner: everyone at work. */
export function StaffAtWork() {
  const { api } = useAuth();
  const { gymId, refresh } = useDash();
  const mobile = useIsMobile();
  const [rng, setRng] = useState('today');
  const [open, setOpen] = useState(null);
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/staff/work`, { range: rng }), [gymId, rng, refresh]);
  useInterval(() => q.reload(true), 60000, rng === 'today');
  const d = q.data;
  const rows = d?.items || [];
  const sum = (f) => rows.reduce((a, r) => a + (f(r) || 0), 0);
  const days = { today: 'today', '7d': 'last 7 days', '30d': 'last 30 days' }[rng];
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <span style={{ font: 'var(--type-body-s)', color: 'var(--grey-600)' }}>Staff start and end their shift by scanning the gym QR at the entrance, with location on. Location is saved only at those two moments.</span>
      <SegmentedControl size="sm" value={rng} onChange={setRng} options={[{ value: 'today', label: 'Today' }, { value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }]} />
    </div>
    {d && !d.gym_location_set ? <Alert tone="warning" title="Set your gym’s location">Without it we can’t tell whether staff checked in at the gym. Set it under Check-in QR → Rules & location.</Alert> : null}
    <ErrorAlert error={q.error} onRetry={q.reload} />
    {q.loading && !d ? <Boxed><Loading /></Boxed> : <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,170px),1fr))', gap: 12 }}>
        <StatCard size="sm" label="On shift now" value={`${d.on_shift_now} / ${rows.length}`} trend="flat" icon="clock" />
        <StatCard size="sm" label={`Hours worked · ${days}`} value={hm(sum((r) => r.minutes))} trend="flat" icon="hourglass" />
        <StatCard size="sm" label={`Collected by staff · ${days}`} value={inr(sum((r) => r.work.collected_paise))} hint={`${sum((r) => r.work.payments)} payments`} trend="flat" icon="indian-rupee" />
        <StatCard size="sm" label={`Members added · ${days}`} value={String(sum((r) => r.work.members_added))} hint={`${sum((r) => r.work.renewals)} renewals`} trend="flat" icon="user-plus" />
        <StatCard size="sm" label="Shifts not ended" value={String(sum((r) => r.forgot_checkout))} hint="Forgot to scan when leaving" trend="flat" icon="map-pin" />
      </div>
      {!rows.length ? <Boxed><EmptyState compact icon="users" title="No staff yet" /></Boxed> : <Panel pad={0}><div style={{ overflowX: 'auto' }}><DataTable rows={rows} rowKey="staff_id" onRowClick={(r) => setOpen(r)} columns={[
        { key: 'n', label: 'Staff', render: (r) => <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 160 }}><span style={{ position: 'relative' }}><Avatar name={r.name || r.phone} size={30} />{r.on_shift ? <span title="On shift" style={{ position: 'absolute', right: -1, bottom: -1, width: 10, height: 10, borderRadius: '50%', background: 'var(--green-600, #1E8E52)', border: '2px solid #fff' }} /> : null}</span><span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontWeight: 500 }}>{r.name || '—'}</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{r.role}{r.phone ? ` · ${r.phone}` : ''}</span></span></span> },
        { key: 't', label: 'Today', render: (r) => (r.today.in_at ? <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span>{time(r.today.in_at)} – {r.on_shift ? 'now' : time(r.today.out_at)} · {hm(r.today.minutes)}</span><PlaceBadge place={r.today.place} /></span> : <span style={{ color: 'var(--grey-500)' }}>Not in</span>) },
        ...(rng !== 'today' ? [{ key: 'days', label: 'Days in', align: 'right', render: (r) => r.days_present }, { key: 'hrs', label: 'Hours', align: 'right', render: (r) => hm(r.minutes) }] : []),
        { key: 'away', label: 'Away / no location', align: 'right', render: (r) => (r.checkins_away || r.checkins_no_location ? <span style={{ color: 'var(--amber-700)' }}>{r.checkins_away} / {r.checkins_no_location}</span> : '—') },
        { key: 'mem', label: 'Members added', align: 'right', render: (r) => r.work.members_added || '—' },
        { key: 'ren', label: 'Renewals', align: 'right', render: (r) => r.work.renewals || '—' },
        { key: 'pay', label: 'Collected', align: 'right', render: (r) => (r.work.payments ? <span>{inr(r.work.collected_paise)}<span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}> · {r.work.payments}</span></span> : '—') },
        { key: 'ci', label: 'Check-ins done', align: 'right', render: (r) => r.work.checkins_handled || '—' },
        { key: 'last', label: 'Last active', muted: true, render: (r) => (r.last_active_at ? fmtDateTime(r.last_active_at) : 'Never') },
      ]} /></div></Panel>}
      {!mobile ? <span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>Click a person to see every shift with where they were. Scans are accepted only within your check-in radius ({d.radius_m} m) of the gym.</span> : null}
    </>}
    {open ? <ShiftLog row={open} onClose={() => setOpen(null)} /> : null}
  </div>;
}

/** For staff: my own attendance — days present, hours, when I usually arrive, and every shift, month by month. */
export function MyAttendance() {
  const { api } = useAuth();
  const { gymId, gym } = useDash();
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [month, setMonth] = useState(thisMonth);
  const [scan, setScan] = useState(false);
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/staff/me/attendance`, { month }), [gymId, month]);
  useInterval(() => q.reload(true), 60000, !!q.data?.on_shift);
  const d = q.data;
  const [Y, M] = month.split('-').map(Number);
  const shift = (k) => { const dt = new Date(Y, M - 1 + k, 1); setMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`); };
  const label = new Date(Y, M - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const s = d?.summary;
  const fmtStart = (hhmm) => { if (!hhmm) return '—'; const [h, m] = hhmm.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
  return <div data-screen-label="Dashboard / My attendance" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
      <div><h1 style={{ margin: 0, font: 'var(--type-h1)', fontSize: 'clamp(26px,3vw,34px)' }}>My attendance</h1><p style={{ margin: '4px 0 0', color: 'var(--grey-500)' }}>{gym?.name}{d?.staff?.role ? ` · ${d.staff.role}` : ''}</p></div>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Button size="sm" variant="secondary" icon="chevron-left" onClick={() => shift(-1)} aria-label="Previous month" /><b style={{ minWidth: 130, textAlign: 'center', font: '600 15px/1 var(--font-sans)' }}>{label}</b><Button size="sm" variant="secondary" icon="chevron-right" disabled={month >= thisMonth} onClick={() => shift(1)} aria-label="Next month" /></span>
    </div>
    <ErrorAlert error={q.error} onRetry={q.reload} />
    {!d ? <Boxed><Loading /></Boxed> : <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '14px 18px', borderRadius: 'var(--box-r, 18px)', border: '1px solid var(--border-default)', background: d.on_shift ? 'var(--green-50, #EAF7EF)' : '#fff' }}>
        <span style={{ width: 40, height: 40, borderRadius: 'var(--box-r, 12px)', display: 'grid', placeItems: 'center', background: d.on_shift ? 'var(--green-600, #1E8E52)' : 'var(--grey-100)', color: d.on_shift ? '#fff' : 'inherit' }}><Icon name={d.on_shift ? 'clock' : 'qr-code'} size={19} /></span>
        <b style={{ flex: 1, minWidth: 180, font: '600 15px/1.3 var(--font-sans)' }}>{d.on_shift ? `On shift since ${time(d.current.in_at)} · ${hm(d.current.minutes)}` : 'Not on shift now'}</b>
        {d.gym_location_set ? <Button icon="qr-code" variant={d.on_shift ? 'outline' : 'primary'} onClick={() => setScan(true)}>{d.on_shift ? 'Scan to end shift' : 'Scan to start shift'}</Button> : null}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,160px),1fr))', gap: 12 }}>
        <StatCard size="sm" label="Days present" value={`${s.days_present}${s.days_so_far ? ` / ${s.days_so_far}` : ''}`} hint={month === thisMonth ? 'days so far this month' : 'days in the month'} trend="flat" icon="calendar-check" variant="inverse" />
        <StatCard size="sm" label="Hours worked" value={hm(s.minutes)} hint={s.days_present ? `${hm(s.avg_minutes_per_day)} a day on average` : undefined} trend="flat" icon="clock" />
        <StatCard size="sm" label="Usually arrive" value={fmtStart(s.avg_start)} hint="average start time" trend="flat" icon="log-out" />
        <StatCard size="sm" label="Shifts not ended" value={String(s.not_ended)} hint="forgot to scan when leaving" trend="flat" icon="map-pin" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))', gap: 16, alignItems: 'start' }}>
        <Panel title="Days I came in"><AttendanceCalendar year={Y} month={M - 1} visits={visitDays(d, month)} today={month === thisMonth ? now.getDate() : undefined} accent={false} /></Panel>
        <Panel title={`Every shift · ${d.shifts.length}`} pad={0}>{!d.shifts.length ? <div style={{ padding: 20 }}><EmptyState compact icon="clock" title="No shifts this month" description="Scan the gym QR at the entrance to start a shift." /></div> :
          <div style={{ display: 'flex', flexDirection: 'column' }}>{d.shifts.map((x, i) => <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', borderTop: i ? '1px solid var(--border-subtle)' : 'none' }}>
            <span style={{ width: 46, textAlign: 'center', flex: 'none' }}><b style={{ display: 'block', font: '600 18px/1 var(--font-display)' }}>{Number(x.date.slice(8, 10))}</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{new Date(x.date + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short' })}</span></span>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ font: '500 14px/1.2 var(--font-sans)' }}>{time(x.in_at)} – {x.out_at ? time(x.out_at) : x.open ? 'now' : 'not ended'}</span><PlaceBadge place={x.in.place} distance={x.in.distance_m} /></span>
            {x.open ? <Badge size="sm" dot tone="success">On shift</Badge> : x.forgot_checkout ? <Badge size="sm" tone="warning">Not ended</Badge> : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><b style={{ font: '600 14px/1 var(--font-sans)' }}>{hm(x.minutes)}</b>{x.auto_out ? <Badge size="sm" tone="neutral" title="No check-out scan: ended by itself after 8 hours">Auto-ended</Badge> : null}</span>}
          </div>)}</div>}</Panel>
      </div>
    </>}
    {scan ? <ScanShift onClose={() => { setScan(false); q.reload(true); }} onDone={() => q.reload(true)} /> : null}
  </div>;
}

/** Owner's Overview: who is at work today, at a glance. */
export function StaffToday() {
  const { api } = useAuth();
  const { gymId, refresh } = useDash();
  const nav = useNavigate();
  const q = useApi(() => api.get(`/v1/gyms/${gymId}/staff/work`, { range: 'today' }), [gymId, refresh]);
  useInterval(() => q.reload(true), 60000);
  const rows = (q.data?.items || []).filter((r) => r.role !== 'owner');
  if (!q.data || !rows.length) return null;
  const inNow = rows.filter((r) => r.on_shift).length;
  return <Panel pad={0} title={`Staff today · ${inNow} of ${rows.length} on shift`} action={<Button size="sm" variant="ghost" onClick={() => nav('/admin/staff?tab=work')}>See all</Button>}>
    {rows.map((r, i) => <div key={r.staff_id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderTop: i ? '1px solid var(--border-subtle)' : 'none' }}>
      <span style={{ position: 'relative' }}><Avatar name={r.name || r.phone} size={32} />{r.on_shift ? <span style={{ position: 'absolute', right: -1, bottom: -1, width: 10, height: 10, borderRadius: '50%', background: 'var(--green-600, #1E8E52)', border: '2px solid #fff' }} /> : null}</span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name || r.phone}</b><span style={{ font: 'var(--type-caption)', color: 'var(--grey-500)' }}>{r.role}</span></span>
      <span style={{ flex: 'none', textAlign: 'right', font: 'var(--type-body-s)' }}>{r.on_shift ? <Badge size="sm" dot tone="success">In since {time(r.today.in_at)}</Badge> : r.today.in_at ? <span style={{ color: 'var(--grey-600)' }}>{time(r.today.in_at)} – {time(r.today.out_at)} · {hm(r.today.minutes)}</span> : <span style={{ color: 'var(--grey-400)' }}>Not in yet</span>}</span>
    </div>)}
  </Panel>;
}

/** The middle Scan button: one scan, one clear result. Member’s QR → checks the member in.
 *  The gym’s QR poster → starts / ends my own shift. No continuous loop, so nothing is ever done twice. */
const deskDevice = () => { try { let d = localStorage.getItem('dumbbel.device'); if (!d) { d = uuid(); localStorage.setItem('dumbbel.device', d); } return d; } catch { return null; } };
const tone = (ok) => { try { const c = new (window.AudioContext || window.webkitAudioContext)(); const o = c.createOscillator(); const g = c.createGain(); o.frequency.value = ok ? 880 : 220; g.gain.value = 0.08; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + (ok ? 0.12 : 0.3)); navigator.vibrate?.(ok ? 60 : [80, 60, 80]); } catch { /* */ } };
export const isGymQr = (t) => /[?&](g|k|t)=/.test(t) && /checkin/i.test(t);

export function ScanAnything({ onClose }) {
  const { api } = useAuth();
  const { gymId, gym, can, bump } = useDash();
  const nav = useNavigate();
  const [st, setSt] = useState({ phase: 'scan' });
  const [camErr, setCamErr] = useState(null);
  const [retry, setRetry] = useState(0);
  const scanner = useRef(null);
  const busy = useRef(false);
  const handle = useRef(null);
  handle.current = async (raw) => {
    if (busy.current) return;
    busy.current = true;
    const sc = scanner.current; scanner.current = null;
    await stopScanner(sc);
    const text = String(raw).trim();
    setSt({ phase: 'working', staff: isGymQr(text) });
    if (isGymQr(text)) {
      const res = await staffScan(api, gymId, text);
      tone(!!res.r);
      setSt({ phase: 'done', kind: 'staff', res, code: text });
      bump?.();
      return;
    }
    if (!can('checkins.manage')) { setSt({ phase: 'done', kind: 'error', message: 'That’s a member’s QR. Only front-desk staff can check members in. To mark your own attendance, scan the gym’s QR poster.' }); return; }
    let t = text;
    try { const u = new URL(t); t = u.searchParams.get('token') || u.searchParams.get('t') || u.pathname.split('/').pop() || t; } catch { /* plain token */ }
    try {
      const r = await api.post(`/v1/gyms/${gymId}/checkins/scan`, { token: t, device_id: deskDevice() }, { idempotent: uuid() });
      tone(['success', 'duplicate'].includes(r.result));
      setSt({ phase: 'done', kind: 'member', r });
      bump?.();
    } catch (e) { tone(false); setSt({ phase: 'done', kind: 'error', message: e.status === 0 ? 'No connection. Check your internet and scan again.' : e.message }); }
  };
  useEffect(() => {
    if (st.phase !== 'scan') return undefined;
    let stopped = false;
    busy.current = false; setCamErr(null);
    (async () => {
      try { const sc = await startScanner('dbf-any-reader', (t) => handle.current(t)); if (stopped) { stopScanner(sc); return; } scanner.current = sc; }
      catch (e) { if (!stopped) setCamErr(camMessage(e)); }
    })();
    return () => { stopped = true; const sc = scanner.current; scanner.current = null; stopScanner(sc); };
  }, [st.phase, retry]);
  const again = () => setSt({ phase: 'scan' });
  let body;
  if (st.phase === 'scan') body = <ScanViewfinder id="dbf-any-reader" dark={false} camErr={camErr} onRetry={() => setRetry((n) => n + 1)} />;
  else if (st.phase === 'working') body = <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 32 }}><Spinner size={28} /><b>{st.staff ? 'Checking you’re at the gym…' : 'Checking the member in…'}</b></div>;
  else if (st.kind === 'staff') body = <StaffScanResult res={st.res} onAgain={again} onClose={onClose} onRetry={async () => { setSt({ phase: 'working', staff: true }); setSt({ phase: 'done', kind: 'staff', code: st.code, res: await staffScan(api, gymId, st.code) }); }} onEnd={async () => { setSt({ phase: 'working', staff: true }); setSt({ phase: 'done', kind: 'staff', code: st.code, res: await staffScan(api, gymId, st.code, { end: true }) }); }} />;
  else if (st.kind === 'member') {
    const r = st.r; const m = r.member || {}; const ms = r.membership || {};
    body = <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <ScanResult state={scanState(r.result || 'success')} member={{ name: m.name || 'Member', plan: ms.plan_name || '', expiry: ms.end_date ? fmtDate(ms.end_date) : '', branch: gym?.area || gym?.name || '' }} message={r.message}
        time={new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })} />
      <div style={{ display: 'flex', gap: 8 }}><Button fullWidth icon="scan-line" onClick={again}>Scan next</Button>{m.id ? <Button fullWidth variant="secondary" onClick={() => { onClose(); nav(`/admin/members/${m.id}`); }}>Open profile</Button> : <Button fullWidth variant="secondary" onClick={onClose}>Done</Button>}</div>
    </div>;
  } else body = <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}><Alert tone="danger">{st.message}</Alert><div style={{ display: 'flex', gap: 8 }}><Button fullWidth onClick={again}>Scan again</Button><Button fullWidth variant="secondary" onClick={onClose}>Close</Button></div></div>;
  return <Modal open onClose={onClose} title="Scan a QR" description="A member’s QR checks them in. The gym’s QR poster starts or ends your shift.">
    {body}
  </Modal>;
}
